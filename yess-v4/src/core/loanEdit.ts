import {checkSurplus} from './loanActions'
import {enabled,find,own,today,validate,type Entry,type Book} from './ledger'
import {progress,type Due} from './loans'

export type LoanChanges={
  title:string,person:string,account:string,date:string,cents:number,final:number,
  plan:Due[],deadline?:string,note:string,tagIds:string[],weight?:number
}
export type PaymentChanges={date:string,account:string,cents:number,fee:number}

function account(b:Book,id:string,old:string){
  const a=find(b,id)
  if(a.type!=='account'||!own(a)||id!==old&&!enabled(b,a))throw Error('Elige una cuenta propia activa sin crédito.')
}
function checkDate(date:string){
  if(!date||date>today())throw Error('Revisa la fecha. No puede ser futura.')
}
function finish(b:Book,entries:Entry[],start:Entry,preferred?:string){
  const next={...b,entries,revision:b.revision+1}
  const s=progress(next,start)
  checkSurplus(next,start,preferred)
  if(s.remaining<0)throw Error('El total es menor que lo ya cubierto. Revisa los abonos antes de guardar.')
  if(s.capital<0||s.fees<0)throw Error('El desglose de capital e intereses entra en conflicto con los abonos. Revisa los intereses de cada pago.')
  return validate(next)
}
export function reviseLoan(b:Book,id:string,c:LoanChanges){
  const e=b.entries.find(x=>x.id===id),old=e?.loan?.opening
  if(!e||!old)throw Error('No se encontró el préstamo.')
  checkDate(c.date)
  const p=find(b,c.person)
  if(p.type!=='person'||c.person!==e.person&&!enabled(b,p))throw Error('Selecciona una persona activa.')
  if(e.account)account(b,c.account,e.account)
  else if(c.account)throw Error('Este origen no mueve efectivo.')
  if(old.purchase&&(e.cents!==c.cents||c.final!==old.final||e.date!==c.date||c.person!==e.person))
    throw Error('El importe, la persona y la fecha dependen de la compra original.')
  if(c.weight!==undefined&&(!old.purchase||!find(b,b.entries.find(x=>x.id===old.purchase)!.account).card))throw Error('La ponderación requiere una compra con tarjeta.')
  const opening={...old,final:c.final,plan:c.plan}
  if(c.deadline)opening.deadline=c.deadline
  else delete opening.deadline
  const start:Entry={...e,title:c.title.trim()||old.type,date:c.date,account:c.account,person:c.person,
    cents:c.cents,note:c.note.trim(),tagIds:c.tagIds,loan:{...e.loan!,opening}}
  const entries=b.entries.map(x=>{
    if(x.id===id)return start
    if(x.id===old.purchase&&c.weight!==undefined){
      if(x.claim?.id===id)return {...x,claim:{...x.claim,weight:c.weight}}
      return {...x,parts:x.parts?.map(part=>part.claim?.id===id?{...part,claim:{...part.claim,weight:c.weight!}}:part)}
    }
    if(x.loan?.shares?.some(part=>part.id===id)){
      if(c.person!==x.person||c.date>x.date)throw Error('Revisa el movimiento múltiple antes de cambiar la persona o la fecha.')
      return x
    }
    if(x.loan?.id!==id)return x
    if(x.date<c.date)throw Error('La fecha de origen no puede ser posterior a un abono.')
    if(x.loan.pair&&c.person!==e.person)throw Error('Deshaz la compensación antes de cambiar de persona.')
    return {...x,person:c.person,title:x.title===e.title?start.title:x.title}
  })
  return finish(b,entries,start)
}
export function revisePayment(b:Book,id:string,c?:PaymentChanges){
  const e=b.entries.find(x=>x.id===id),link=e?.loan
  if(!e||!link||link.shares||link.opening||link.increase||link.pair||link.waived||!e.account)throw Error('Solo se pueden corregir abonos y cobros individuales.')
  const start=b.entries.find(x=>x.id===link.id)!
  if(!c)return finish(b,b.entries.filter(x=>x!==e),start)
  checkDate(c.date)
  if(c.date<start.date)throw Error('El pago no puede ser anterior al préstamo.')
  account(b,c.account,e.account)
  if(c.cents<=(link.extra??0))throw Error('El pago debe cubrir el excedente ya registrado.')
  const row={...e,account:c.account,date:c.date,cents:c.cents,loan:{...link,fee:c.fee}}
  return finish(b,b.entries.map(x=>x===e?row:x),start,id)
}
