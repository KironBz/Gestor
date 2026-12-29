import {enabled,find,own,today,validate,type Book,type Entry} from './ledger'
import {progress,feeFor} from './loans'
import type {Allocation} from './loanActions'

export function portion(x:Entry,id:string){
  const l=x.loan
  if(!l||l.opening)return
  if(!l.shares)return l.id===id?x:undefined
  const part=l.shares.find(a=>a.id===id)
  if(part)return {...x,cents:part.cents,loan:{...l,id,fee:part.fee}}
}
export function distribute(entries:Entry[],b:Book,total:number,small:boolean){
  const rows=entries.map(e=>({e,s:progress(b,e)}))
  rows.sort((a,c)=>(small?a.s.remaining-c.s.remaining:0)||a.e.date.localeCompare(c.e.date))
  return rows.map(({e,s})=>{
    const cents=Math.min(total,s.remaining)
    total-=cents
    return {id:e.id,cents}
  })
}
function compatible(b:Book,ids:string[]){
  const rows=ids.map(id=>b.entries.find(e=>e.id===id&&e.loan?.opening)!)
  if(ids.length<2||new Set(ids).size!==ids.length||rows.some(x=>!x||x.person!==rows[0]!.person||x.kind!==rows[0]!.kind||!progress(b,x).remaining))
    throw Error('Elige al menos dos préstamos activos de la misma persona y sentido.')
  return rows
}
export function multi(b:Book,account:string,date:string,total:number,parts:Allocation[]){
  const a=find(b,account)
  if(a.type!=='account'||!enabled(b,a)||!own(a)||date>today())throw Error('Revisa la cuenta y la fecha.')
  if(parts.some(p=>!Number.isSafeInteger(p.cents)||p.cents<0)||parts.reduce((n,p)=>n+p.cents,0)!==total)throw Error('El reparto debe coincidir con el importe.')
  const selected=parts.filter(p=>p.cents)
  const rows=compatible(b,selected.map(p=>p.id)),first=rows[0]!
  const shares=rows.map((e,i)=>{
    const s=progress(b,e),cents=selected[i]!.cents
    if(e.date>date||cents>s.remaining)throw Error('Revisa el saldo y la fecha de '+e.title)
    return {id:e.id,cents,fee:feeFor(s,cents)}
  })
  const incoming=first.kind==='Gasto'
  const entry:Entry={id:crypto.randomUUID(),kind:incoming?'Ingreso':'Gasto',date,person:first.person,account,cents:total,
    category:'Financiamiento',title:(incoming?'Cobro':'Pago')+' múltiple · '+rows.length+' préstamos',note:'',
    loan:{id:first.id,fee:shares.reduce((n,p)=>n+p.fee,0),shares}}
  return validate({...b,revision:b.revision+1,entries:[entry,...b.entries]})
}
export function combine(b:Book,ids:string[],label:string){
  const rows=compatible(b,ids)
  if(!label.trim()||label.trim().length>60||rows.some(x=>x.loan!.bundle))throw Error('Escribe un nombre y elige préstamos sin consolidar.')
  const bundle={id:crypto.randomUUID(),label:label.trim()}
  return validate({...b,revision:b.revision+1,entries:b.entries.map(x=>rows.includes(x)?{...x,loan:{...x.loan!,bundle}}:x)})
}
export function separate(b:Book,id:string){
  return validate({...b,revision:b.revision+1,entries:b.entries.map(x=>{
    if(x.loan?.bundle?.id!==id)return x
    const loan={...x.loan}
    delete loan.bundle
    return {...x,loan}
  })})
}
