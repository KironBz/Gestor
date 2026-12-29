import {balances,find,update,validate,type Book,type Entry} from './ledger'
import {progress} from './loans'

export const rules={
  math:'Diferencia entre cálculos',integrity:'Integridad del libro',plan:'Cuotas y saldo incompatibles',
  duplicate:'Posible movimiento duplicado',pending:'Movimiento por revisar',
  cash:'Saldo negativo en efectivo o transporte',limit:'Límite de crédito excedido',difference:'Diferencia en la última conciliación'
}
export type Rule=keyof typeof rules
export type Finding={rule:Rule,ids:string[],protectedIds?:string[]}
export const critical=(rule:Rule)=>rule==='math'||rule==='integrity'||rule==='plan'
export const keyOf=(f:Finding)=>JSON.stringify([f.rule,...f.ids.slice().sort()])
export type Filter={rule:Rule,key?:string,until?:number}
export function hidden(f:Finding,filters:Filter[],now=Date.now()){
  return !critical(f.rule)&&filters.some(x=>x.rule===f.rule&&(!x.key||x.key===keyOf(f))&&(!x.until||x.until>now))
}

// Only consider ordinary entries. Removing a linked charge can affect other modules.
function fingerprint(e:Entry){
  if(e.adjustment||e.review||e.loan||e.terms||e.renewal||e.parts||e.claim)return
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
      if((a.nature==='Efectivo'||a.nature==='Monedero'||a.nature==='Transporte')&&balance[a.id]!<0)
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
// Remember the exact entries, independently of the order of the ledger.
// Only identifiers and a digest of the comparison fields are stored locally.
export type Approval=[string,string]
async function signature(e:Entry){
  const data=fingerprint(e)
  if(!data)return ''
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data))
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
}
export async function approve(b:Book,f:Finding,prior:Approval[]){
  const ids=new Set(f.ids)
  const entries=b.entries.filter(e=>ids.has(e.id))
  const key=entries[0]&&fingerprint(entries[0])
  if(f.rule!=='duplicate'||!key||entries.length<2||entries.length!==ids.size||
    entries.some(e=>fingerprint(e)!==key))throw Error('Revisa el libro de nuevo.')
  const digest=await signature(entries[0]!)
  return [...prior.filter(([id])=>!ids.has(id)),...f.ids.map((id):Approval=>[id,digest])]
}
export function unchanged(before:Book,after:Book,prior:Approval[]){
  if(!prior.length||before.entries===after.entries)return prior
  const old=new Map(before.entries.map(e=>[e.id,e]))
  const next=new Map(after.entries.map(e=>[e.id,e]))
  return prior.filter(([id])=>old.has(id)&&next.has(id)&&fingerprint(old.get(id)!)===fingerprint(next.get(id)!))
}
export async function review(b:Book,prior:Approval[]){
  const items=diagnose(b)
  if(!prior.length||items.some(f=>critical(f.rule)))return {items,approved:prior}
  const entries=new Map(b.entries.map(e=>[e.id,e]))
  const valid=new Set<string>()
  await Promise.all(prior.map(async([id,digest])=>{
    const e=entries.get(id)
    if(e&&digest&&await signature(e)===digest)valid.add(id)
  }))
  const pending:Finding[]=[]
  for(const f of items){
    if(f.rule!=='duplicate'){pending.push(f);continue}
    const protectedIds=f.ids.filter(id=>valid.has(id))
    if(protectedIds.length<f.ids.length)pending.push({...f,protectedIds})
  }
  return {items:pending,approved:prior.filter(([id])=>valid.has(id))}
}
export function previewRemoval(b:Book,f:Finding){
  const entries=b.entries.filter(e=>f.ids.includes(e.id))
  const target=entries.find(e=>!f.protectedIds?.includes(e.id)),key=target&&fingerprint(target)
  if(f.rule!=='duplicate'||!target||!key||entries.length<2||entries.some(e=>fingerprint(e)!==key)||
    [target.account,target.to].some(id=>id&&find(b,id).nature==='Crédito'))
    throw Error('Revisa los movimientos desde su módulo de origen.')
  const next=update(b,target.id)
  return {target,next,before:balances(b),after:balances(next)}
}
