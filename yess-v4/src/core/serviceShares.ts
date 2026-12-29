import {find,type Book} from './ledger'
import {weightFor} from './thirdParty'
import type {Service} from './subscriptions'

export type Sharing={
  mode:'fixed'|'percent'|'owed'|'direct'
  basis:'total'|'mine'|'weighted'
  people:{person:string,value:number}[]
}
export function portions(b:Book,s:Service,n:number){
  const cfg=s.sharing
  if(!cfg||cfg.mode==='owed'||cfg.mode==='direct')return {mine:n,weighted:n,others:[]}
  let mine=n,weighted=n
  const others=cfg.people.map(({person,value})=>{
    const cents=cfg.mode==='percent'?Number((BigInt(n)*BigInt(value)+5000n)/10000n):value
    if(cents<=0)throw Error('Cada participante necesita al menos un centavo.')
    mine-=cents
    weighted-=cents-Math.round(cents*weightFor(b,person)/100)
    return {person,cents,category:s.category,title:s.name+' · '+find(b,person).name}
  })
  if(mine<=0)throw Error('Deja una parte para ti. Si todo corresponde a otra persona, usa el campo de responsable.')
  return {mine,weighted,others}
}
export function validateSharing(b:Book,s:Service){
  const c=s.sharing
  if(!c)return
  if(s.person||s.type==='Ingreso recurrente'||!['fixed','percent','owed','direct'].includes(c.mode)||
    !['total','mine','weighted'].includes(c.basis)||!c.people.length||
    new Set(c.people.map(x=>x.person)).size!==c.people.length||
    c.people.some(x=>find(b,x.person).type!=='person'||!Number.isSafeInteger(x.value)||x.value<1||x.value>999999999999))
    throw Error('Revisa las personas e importes de la suscripción compartida.')
  if(c.mode==='owed'||c.mode==='direct'){
    if(c.people.length!==1)throw Error('Elige quién paga por ti.')
    return
  }
  if(c.mode==='percent'&&c.people.reduce((a,p)=>a+p.value,0)>=10000)throw Error('El porcentaje ajeno debe sumar menos del 100%.')
  for(const n of [s.cents,...s.prices?.map(p=>p.cents)??[]])portions(b,s,n)
}
export function contribution(b:Book,s:Service,n:number){
  const p=portions(b,s,n)
  return s.sharing?.basis==='mine'?p.mine:s.sharing?.basis==='weighted'?p.weighted:n
}
