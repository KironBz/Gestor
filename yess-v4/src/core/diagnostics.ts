import {balances,find,update,validate,type Book,type Entry} from './ledger'
import {progress} from './loans'

export const rules={
  integrity:'Integridad del libro',plan:'Cuotas y saldo incompatibles',
  duplicate:'Posible movimiento duplicado',pending:'Movimiento por revisar',
  cash:'Saldo negativo en efectivo o monedero',limit:'Límite de crédito excedido',difference:'Diferencia en la última conciliación'
}
export type Rule=keyof typeof rules
export type Finding={rule:Rule,ids:string[]}
export const critical=(rule:Rule)=>rule==='integrity'||rule==='plan'
export const keyOf=(f:Finding)=>JSON.stringify([f.rule,...f.ids.slice().sort()])
export type Filter={rule:Rule,key?:string,until?:number}
export function hidden(f:Finding,filters:Filter[],now=Date.now()){
  return !critical(f.rule)&&filters.some(x=>x.rule===f.rule&&(!x.key||x.key===keyOf(f))&&(!x.until||x.until>now))
}

// Only consider ordinary entries. Removing a linked charge can affect other modules.
function fingerprint(e:Entry){
  if(e.review||e.loan||e.terms||e.renewal||e.parts||e.claim)return
  return JSON.stringify([e.kind,e.date,e.cents,e.account,e.to,e.category,e.person,
    e.title,e.note,[...e.tagIds??[]].sort()])
}
export function diagnose(b:Book):Finding[]{
  const out:Finding[]=[]
  try{
    validate(b)
    const {balance}=balances(b)
    const groups=new Map<string,string[]>()
    for(const e of b.entries){
      if(e.review)out.push({rule:'pending',ids:[e.id]})
      if(e.loan?.opening?.plan.length){
        const p=progress(b,e)
        if(p.dues.reduce((n,d)=>n+d.remaining,0)!==p.remaining)
          out.push({rule:'plan',ids:[e.id]})
      }
      const key=fingerprint(e)
      if(!key)continue
      if(!groups.has(key))groups.set(key,[])
      groups.get(key)!.push(e.id)
    }
    for(const ids of groups.values())if(ids.length>1)out.push({rule:'duplicate',ids})
    for(const a of b.items){
      if(a.card&&-balance[a.id]!>a.card.limit)out.push({rule:'limit',ids:[a.id]})
      if((a.nature==='Efectivo'||a.nature==='Monedero')&&balance[a.id]!<0)
        out.push({rule:'cash',ids:[a.id]})
    }
    const seen=new Set<string>()
    for(const [i,c] of (b.checks??[]).entries()){
      const k=JSON.stringify([c.account,c.group])
      if(seen.has(k))continue
      seen.add(k)
      if(c.expected!==c.observed)out.push({rule:'difference',ids:[c.account,String(b.checks!.length-i)]})
    }
    return out.sort((a,b)=>Number(critical(b.rule))-Number(critical(a.rule)))
  }catch{return [{rule:'integrity',ids:[]}]}
}
export function previewRemoval(b:Book,f:Finding){
  const entries=b.entries.filter(e=>f.ids.includes(e.id))
  const target=entries[0],key=target&&fingerprint(target)
  if(f.rule!=='duplicate'||!target||!key||entries.length<2||entries.some(e=>fingerprint(e)!==key)||
    [target.account,target.to].some(id=>id&&find(b,id).nature==='Crédito'))
    throw Error('Revisa los movimientos desde su módulo de origen.')
  const next=update(b,target.id)
  return {target,next,before:balances(b),after:balances(next)}
}
