import {validate,type Book,type Entry} from './ledger'

export const capacity=50
export const sections={
  reports:'Informes y cierres',investigations:'Investigación de diferencias',antRules:'Reglas de gastos hormiga',periods:'Periodos recurrentes',calendarPlans:'Calendario',items:'Cuentas, categorías y personas',primary:'Cuenta principal',templates:'Plantillas',bundles:'Plantillas múltiples',
  tags:'Etiquetas',catalogOrder:'Orden del catálogo',checks:'Conciliaciones',cycles:'Reparto',
  envelopeTargets:'Objetivos de sobres',budget:'Sobres y presupuesto',subscriptions:'Suscripciones',goals:'Metas y deseos',policy:'Compromisos'
} satisfies Record<Exclude<keyof Book,'revision'|'version'|'entries'>,string>
type Section=keyof typeof sections
type Row={id:string,before?:Entry,after?:Entry,previous?:string,following?:string}
export type Journal={time:number,seq:number,source:'local'|'gist'|'undo',reverses?:number,rows:Row[],
  fields:Section[],before:Partial<Book>,after:Partial<Book>,order?:[string[],string[]]}
const same=(a:unknown,b:unknown)=>a===b||JSON.stringify(a)===JSON.stringify(b)
export function changes(b:Book,n:Book,seq:number,source:Journal['source']='local',reverses?:number):Journal{
  const j:Journal={seq,time:Date.now(),source,reverses,rows:[],fields:[],before:{},after:{}}
  for(const k of Object.keys(sections) as Section[]){
    if(same(b[k],n[k]))continue
    j.fields.push(k)
    Object.assign(j.before,{[k]:b[k]})
    Object.assign(j.after,{[k]:n[k]})
  }
  if(b.entries!==n.entries){
    const old=new Map(b.entries.map(e=>[e.id,e])),now=new Map(n.entries.map(e=>[e.id,e]))
    b.entries.forEach((before,i)=>{
      const id=before.id,after=now.get(id)
      if(!same(before,after))j.rows.push({id,before,after,previous:b.entries[i-1]?.id,following:b.entries[i+1]?.id})
    })
    for(const after of n.entries)if(!old.has(after.id))j.rows.push({id:after.id,after})
    const a=[...old.keys()],z=[...now.keys()]
    if(!same(a.filter(id=>now.has(id)),z.filter(id=>old.has(id))))j.order=[a,z]
  }
  return j
}
const blocked='Hay cambios posteriores en los mismos datos. Revisa primero los más recientes.'
export function reverse(book:Book,j:Journal):Book{
  const next={...book,revision:book.revision+1}
  for(const k of j.fields){
    if(!same(book[k],j.after[k]))throw Error(blocked)
    if(j.before[k]===undefined)delete next[k]
    else Object.assign(next,{[k]:j.before[k]})
  }
  const current=new Map(book.entries.map(e=>[e.id,e]))
  for(const r of j.rows){
    if(!same(current.get(r.id),r.after))throw Error(blocked)
    if(r.before)current.set(r.id,r.before)
    else current.delete(r.id)
  }
  if(j.order){
    if(!same(book.entries.map(e=>e.id),j.order[1]))throw Error(blocked)
    next.entries=j.order[0].map(id=>current.get(id)!)
  }else if(j.rows.length){
    const ids=book.entries.map(e=>e.id).filter(id=>current.has(id))
    // Restore consecutive removals from the end, next to their original neighbour.
    for(const r of [...j.rows].reverse()){
      if(r.after)continue
      const right=r.following?ids.indexOf(r.following):-1
      const left=r.previous?ids.indexOf(r.previous):-1
      ids.splice(right>=0?right:left>=0?left+1:ids.length,0,r.id)
    }
    next.entries=ids.map(id=>current.get(id)!)
  }
  if(!j.rows.length&&!j.fields.length&&!j.order)throw Error('El contenido del libro no cambió.')
  try{return validate(next)}catch{throw Error('Hay saldos o registros vinculados que impiden deshacer este cambio. Revisa primero las operaciones relacionadas.')}
}
