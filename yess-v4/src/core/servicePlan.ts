import {balances,today,type Book} from './ledger'
import {cycle,saveCycle,type Cycle} from './rounds'
import {pockets} from './budgets'
import {chain,income,month,moveMonth,periods,receipt,suggested} from './subscriptions'
import {contribution} from './serviceShares'

export type Reservation={series:string,date:string,pocket:string,cents:number}
export type PlanLink={destination:string,all:boolean,ids:string[],unit:number,reserves:Reservation[]}
export const includes=(link:PlanLink,id:string)=>link.all||link.ids.includes(id)
const key=(s:string)=>s.trim().toLowerCase()
export function checkLinks(links:PlanLink[]){
  const used=new Set<string>(),names=new Set<string>()
  for(const l of links){
    if(!key(l.destination)||names.has(key(l.destination))||![1,100,500,1000].includes(l.unit)||
      (l.all?links.length>1:!l.ids.length))throw Error('Elige un destino y una selección diferente para cada grupo.')
    names.add(key(l.destination))
    for(const id of l.ids){
      if(!id||used.has(id))throw Error('La misma suscripción no puede financiarse dos veces.')
      used.add(id)
    }
    const seen=new Set<string>()
    for(const r of l.reserves){
      if(!includes(l,r.series)||seen.has(r.series)||!r.pocket||!Number.isSafeInteger(r.cents)||r.cents<=0||
        !/^\d{4}-\d\d-\d\d$/.test(r.date))throw Error('Revisa la cantidad asignada a cada anualidad.')
      seen.add(r.series)
    }
  }
}
export function needs(b:Book,m:string){
  const result:{id:string,name:string,date:string,months:number,cents:number,annual:boolean}[]=[]
  const annual=new Set<string>()
  for(let offset=0;offset<=12;offset++)for(const s of b.subscriptions||[]){
    const id=chain(s),year=s.every===12&&!s.days
    if(income(s)||offset&&!year||annual.has(id))continue
    for(const {date,period} of periods(s,moveMonth(m,offset))){
      if(s.skips.includes(period)||receipt(b,s,period))continue
      if(year)annual.add(id)
      result.push({id,name:s.name,date,months:Math.max(1,offset),annual:year,cents:contribution(b,s,suggested(b,s,date))})
    }
  }
  return result
}
export function proposal(b:Book,m:string,l:PlanLink,others:PlanLink[]=[]){
  checkLinks([...others,l])
  const accounts=pockets(b),funds=balances(b).balance
  const items=needs(b,m)
  const allocated=new Map<string,number>()
  for(const link of [...others,l])for(const r of link.reserves){
    const item=items.find(x=>x.id===r.series&&x.date===r.date&&x.annual)
    if(!item)continue
    const sum=(allocated.get(r.pocket)||0)+r.cents
    if(!accounts.some(a=>a.id===r.pocket)||sum>(funds[r.pocket]||0))throw Error('Las asignaciones superan el saldo del apartado. Revisa las reservas.')
    if(r.cents>item.cents)throw Error('La reserva supera el importe de '+item.name+'.')
    allocated.set(r.pocket,sum)
  }
  const lines=items.filter(x=>includes(l,x.id)).map(x=>{
    const reserved=x.annual?l.reserves.find(r=>r.series===x.id&&r.date===x.date)?.cents||0:0
    return {...x,reserved,monthly:Math.ceil((x.cents-reserved)/x.months)}
  })
  const monthly=lines.reduce((sum,x)=>sum+x.monthly,0)
  const target=Math.ceil(monthly/(4*l.unit))*l.unit
  return {monthly,target,lines}
}
export function planFor(b:Book,m:string){
  return b.cycles?.filter(x=>x.month<=m).sort((a,b)=>b.month.localeCompare(a.month))[0]?.links||[]
}
export function applyPlan(b:Book,m:string,l:PlanLink){
  if(m<=month(today()))throw Error('Prepara un mes futuro para proteger tus rondas.')
  const c=cycle(b,m)
  if(c?.rounds.some(r=>r.some(x=>x.saved)))throw Error('Este mes ya tiene avances. Se conservan todas las rondas.')
  const others=planFor(b,m).filter(x=>key(x.destination)!==key(l.destination))
  const {target}=proposal(b,m,l,others)
  const links=[...others,l]
  const edit=(rows:Cycle['rounds'][number])=>{
    const idx=rows.findIndex(x=>key(x.name)===key(l.destination))
    if(!target)return rows.filter((_,i)=>i!==idx)
    const updated={name:l.destination,target,saved:0}
    if(idx<0)return [...rows,updated]
    return rows.map((x,i)=>i===idx?updated:x)
  }
  const rounds=(c?.rounds??[[],[],[],[]]).map(edit)
  if(rounds.some(r=>!r.length))throw Error('No hay importe por reservar. Conserva al menos otro destino en la plantilla.')
  return saveCycle(b,{month:m,rounds,links})
}
export function unlink(b:Book,m:string,destination:string){
  const c=cycle(b,m)
  if(!c||m<=month(today()))throw Error('Elige un reparto futuro.')
  return saveCycle(b,{...c,links:planFor(b,m).filter(l=>l.destination!==destination)})
}
