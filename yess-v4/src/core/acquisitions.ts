import {find,own,today,type Book,type Entry} from './ledger'
import {owed,progress,financed} from './loans'
import {statement} from './cards'

// Only link ledger IDs. A draw or cash loan funds an expense, while
// a card purchase or financed purchase already represents the purchase itself.
export type Acquisition={expense?:string,source?:string}
export function role(b:Book,e:Entry){
  if(e.claim||e.parts||e.review||e.adjustment||e.renewal)return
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
  const principal=source?.cents??0
  const price=(expense?.cents??0)+(via?0:principal)
  if(price<principal)throw Error('El financiamiento supera la compra. Elige solo operaciones dedicadas a esta meta.')
  const date=expense&&(!source||via||expense.date>source.date)?expense.date:source!.date
  return {source,expense,principal,price,own:price-principal,date}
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
    for(const x of s.slices)if(x.id===e.id){
      total+=x.amount
      left+=x.left
      if(!x.left)covered++
      count++
    }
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
