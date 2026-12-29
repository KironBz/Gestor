import {find,enabled,own,today,validate,type Book,type Entry} from './ledger'
import {progress,owed,feeFor,settle,createLoan} from './loans'

function active(b:Book,id:string){
  const a=find(b,id)
  if(a.type!=='account'||!enabled(b,a)||!own(a))throw Error('Elige una cuenta propia activa.')
}
export function increaseLoan(b:Book,e:Entry,cents:number,date:string,account:string){
  const s=progress(b,e)
  if(!e.loan?.opening||!['Yo presté','Me prestaron'].includes(s.loan.type)||!s.remaining)throw Error('Solo se amplían préstamos de dinero activos.')
  if(!date||date<e.date||date>today())throw Error('Revisa la fecha de la ampliación.')
  const end=s.loan.deadline||s.dues.at(-1)?.date
  if(end&&date>end)throw Error('Actualiza primero el vencimiento del préstamo.')
  active(b,account)
  const x:Entry={id:crypto.randomUUID(),date,kind:e.kind,cents,person:e.person,account,category:e.category,
    title:e.title,note:'',loan:{id:e.id,increase:true,fee:0}}
  return validate({...b,revision:b.revision+1,entries:[x,...b.entries]})
}

export function targets(b:Book,origin:Entry,date:string){
  return b.entries.filter(e=>e.id!==origin.id&&e.loan?.opening&&e.person===origin.person&&e.date<=date&&
    e.kind===origin.kind).map(e=>({e,s:progress(b,e)})).filter(r=>r.s.remaining>0)
    .sort((a,c)=>a.e.date.localeCompare(c.e.date))
}
export function movePayment(b:Book,x:Entry,to:string){
  const link=x.loan
  if(!link||link.shares||link.opening||link.pair||link.increase||link.waived||link.extra||link.refund||!x.account)throw Error('Elige un abono individual sin excedente.')
  const origin=b.entries.find(e=>e.id===link.id)!
  const dest=targets(b,origin,x.date).find(r=>r.e.id===to)
  if(!dest||dest.s.remaining<x.cents)throw Error('El destino debe ser de la misma persona y sentido, con saldo suficiente en la fecha del abono.')
  const row={...x,title:dest.e.title,loan:{...link,id:to,fee:feeFor(dest.s,x.cents)}}
  return validate({...b,revision:b.revision+1,entries:b.entries.map(e=>e.id===x.id?row:e)})
}
export type Allocation={id:string,cents:number}
export type Disposal='income'|'refund'|'debt'|'held'|'none'
export function suggest(b:Book,start:Entry,date:string,extra:number,small=false){
  const list=targets(b,start,date)
  if(small)list.sort((a,c)=>a.s.remaining-c.s.remaining)
  return list.map(({e,s})=>{
    const cents=Math.min(extra,s.remaining)
    extra-=cents
    return {id:e.id,cents}
  })
}
// The base already contains the amount covering the selected loan.
export function dispose(b:Book,payment:Entry,extra:number,allocations:Allocation[],mode:Disposal,held?:string){
  const link=payment.loan
  if(!link||payment.kind!=='Ingreso'||!payment.account||link.extra||link.opening||link.increase||link.refund||
    !Number.isSafeInteger(extra)||extra<=0||!b.entries.includes(payment))throw Error('Revisa el excedente y el cobro de origen.')
  const origin=b.entries.find(e=>e.id===link.id)!
  const {account,date,person}=payment
  const options=targets(b,origin,date)
  let next=b,left=extra
  const used=new Set<string>()
  for(const {id,cents} of allocations){
    const dest=options.find(r=>r.e.id===id)
    if(!dest||used.has(id)||!Number.isSafeInteger(cents)||cents<0||cents>left||cents>dest.s.remaining)
      throw Error('El reparto supera el excedente o el saldo de un préstamo.')
    used.add(id)
    if(!cents)continue
    next=settle(next,dest.e,date,cents,account,feeFor(dest.s,cents))
    left-=cents
  }
  let row=payment
  if(left){
    if(mode==='income')row={...payment,cents:payment.cents+left,loan:{...link,fee:link.fee+left,extra:left}}
    else if(mode==='refund')row={...payment,loan:{...link,refund:left}}
    else if(mode==='debt')next=createLoan(next,{type:'Me prestaron',final:left,plan:[]},person!,date,left,account,'Excedente por devolver · '+origin.title)
    else if(mode==='held'){
      const a=held&&find(next,held)
      if(!a||a.type!=='account'||!person||a.owner!==person||!enabled(next,a))throw Error('Elige un resguardo activo de esta persona.')
      const cat=next.items.find(x=>x.type==='category'&&x.scope!=='Gasto'&&enabled(next,x))
      if(!cat)throw Error('Crea una categoría de ingreso para el resguardo.')
      const deposit:Entry={id:crypto.randomUUID(),date,cents:left,kind:'Ingreso',account:a.id,category:cat.id,title:'Excedente en resguardo · '+origin.title,note:''}
      next={...next,entries:[deposit,...next.entries]}
    }else throw Error('Indica cómo registrar el excedente restante.')
  }
  const ids=new Set(b.entries.map(e=>e.id)),batch=payment.batch??crypto.randomUUID()
  const entries=next.entries.map(e=>{
    if(e!==payment&&ids.has(e.id))return e
    const r=e===payment?row:e
    return next.entries.length===b.entries.length?r:{...r,batch,batchName:payment.batchName||'Cobro · '+origin.title}
  })
  return validate({...next,entries})
}

// A correction can free part of the last receipt, without touching earlier payments.
export class Surplus extends Error{
  constructor(readonly base:Book,readonly payment:Entry,readonly extra:number){
    super('El total es menor que lo ya cubierto. Distribuye el excedente de los abonos.')
  }
}
export function checkSurplus(b:Book,start:Entry,preferred?:string){
  const s=progress(b,start)
  if(s.remaining>=0||owed(s.loan))return
  const item=s.payments.find(x=>!preferred||x.id===preferred)
  const extra=-s.remaining
  if(!item?.account||item.loan?.shares||item.loan?.extra||item.loan?.refund||item.cents<=extra)return
  const paid={...item,cents:item.cents-extra,loan:{...item.loan!,fee:item.loan!.fee+s.fees}}
  if(paid.loan.fee<0||paid.loan.fee>paid.cents)return
  const base=validate({...b,entries:b.entries.map(x=>x===item?paid:x)})
  throw new Surplus(base,paid,extra)
}
