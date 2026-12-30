import {find,own,today,type Book,type Entry} from './ledger'
import {owed,progress,financed,spending} from './loans'
import {statement} from './cards'

// Only link ledger IDs. A draw or cash loan funds an expense, while
// a card purchase or financed purchase already represents the purchase itself.
export type Acquisition={expense?:string,source?:string,more?:string[],gift?:string,used?:boolean,product?:string}
export const linkedIds=(link?:Acquisition)=>[link?.expense,link?.source,...link?.more??[]].filter((x):x is string=>!!x)
export function role(b:Book,e:Entry){
  if(e.claim||e.parts&&!spending(e)||e.review||e.adjustment||e.renewal)return
  if(e.loan)return e.loan.opening&&owed(e.loan.opening)?'loan':undefined
  if(!e.account)return
  const a=find(b,e.account)
  if(a.card&&(e.kind==='Gasto'||e.to&&own(find(b,e.to))))return 'card'
  if(e.kind==='Gasto'&&own(a))return 'cash'
}
export function indirect(e:Entry){
  return !!e.to||!!e.loan?.opening&&!financed(e.loan.opening)
}
export function purchase(b:Book,link:Acquisition){
  if(link.product!==undefined&&(typeof link.product!=='string'||link.product.length>100)||link.used!==undefined&&typeof link.used!=='boolean')throw Error('Revisa los datos de la compra.')
  if(link.more!==undefined&&(!Array.isArray(link.more)||!link.expense||link.more.some(id=>typeof id!=='string'||!id)))throw Error('Revisa los gastos adicionales.')
  const ids=linkedIds(link)
  if(ids.length!==new Set(ids).size)throw Error('Cada movimiento solo se puede usar una vez.')
  if(link.gift!==undefined){
    const d=link.gift
    if(ids.length||typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d||d>today())throw Error('El regalo requiere una fecha válida hasta hoy y ningún movimiento.')
    return {source:undefined,expense:undefined,more:[],principal:0,price:0,own:0,date:d,others:0}
  }
  const resolve=(id:string)=>{
    const e=b.entries.find(x=>x.id===id)
    if(!e)throw Error('Movimiento vinculado a una meta. Desvincúlalo en Metas → Compras antes de eliminarlo.')
    return e
  }
  const expense=link.expense?resolve(link.expense):undefined
  const source=link.source?resolve(link.source):undefined
  if(expense&&role(b,expense)!=='cash')throw Error('Elige un gasto propio de contado.')
  if(source&&!['card','loan'].includes(role(b,source)??''))throw Error('Elige un cargo de tarjeta o un préstamo recibido.')
  if(!source&&!expense)throw Error('Vincula la compra.')
  const via=source&&indirect(source)
  if(via&&!expense)throw Error('Vincula también el gasto que pagaste con esos fondos.')
  const more=(link.more??[]).map(resolve)
  if(more.some(e=>role(b,e)!=='cash'))throw Error('Los gastos adicionales deben ser de contado.')
  const principal=source?.cents??0
  const price=more.reduce((n,e)=>n+e.cents,expense?.cents??0)+(via?0:principal)
  if(!Number.isSafeInteger(price))throw Error('Revisa el precio total.')
  const others=[expense,source,...more].reduce((n,e)=>n+(e?.parts?e.cents-spending(e):0),0)
  if(price<principal)throw Error('El financiamiento supera la compra. Elige solo operaciones dedicadas a esta meta.')
  const date=expense&&(!source||via||expense.date>source.date)?expense.date:source!.date
  return {source,expense,more,principal,price,own:price-principal,date:more.reduce((d,e)=>e.date>d?e.date:d,date),others}
}
export function acquisitionReport(b:Book,link:Acquisition,day=today()){
  const p=purchase(b,link),e=p.source
  let total=0,left=0,count=0,covered=0
  const events:{date:string,cents:number,label:string}[]=[]
  if(e?.loan?.opening){
    const s=progress(b,e,day)
    // Later increases on the same loan are not part of the original purchase.
    total=e.loan.opening.final
    let remaining=total
    for(const x of [...s.payments].reverse()){
      const cents=Math.min(remaining,x.cents-(x.loan!.extra??0))
      if(cents)events.push({date:x.date,cents,label:x.loan!.pair?'Compensación':'Abono'})
      remaining-=cents
    }
    left=remaining
    let due=0
    for(const d of e.loan.opening.plan){
      due+=d.cents
      if(due<=total-left)covered++
      count++
    }
  }else if(e){
    const s=statement(b,find(b,e.account),day)
    const periods=new Map<number,number>()
    for(const x of s.slices)if(x.id===e.id){
      total+=x.amount
      left+=x.left
      periods.set(x.index,(periods.get(x.index)??0)+x.left)
    }
    count=periods.size
    covered=[...periods.values()].filter(n=>!n).length
    if(!count)total=left=e.cents
    for(const r of s.history.values()){
      const cents=[...r.parts,...r.applied].reduce((n,x)=>n+(x.slice.id===e.id?x.cents:0),0)
      if(cents)events.push({date:r.entry.date,cents,label:'Abono aplicado'})
    }
  }
  const cost=p.own+total
  const percent=left?Math.min(99,Math.round(100*(cost-left)/cost)):100
  return {...p,cost,left,count,covered,percent,events:events.sort((a,b)=>b.date.localeCompare(a.date))}
}
