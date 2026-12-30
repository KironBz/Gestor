import {cards,onDay,statement} from './cards'
import {active} from './goals'
import {find,path,type Book} from './ledger'
import {owed,progress} from './loans'
import {month,moveMonth,periods,income,suggested} from './subscriptions'

export type EventKind='notice'|'pay'|'collect'|'renew'|'cut'|'goal'
export type Reminder={due?:string,date:string,kind:EventKind,title:string,info:string,cents:number,source:'loan'|'card'|'service'|'goal',id:string}
const order={notice:5,pay:0,collect:1,renew:2,cut:3,goal:4}

// Las cuotas se muestran por saldo pendiente. Consultar otro mes no simula pagos.
export function calendar(b:Book,from:string,to:string,asOf:string,backlog=false){
  const result:Reminder[]=[]
  const push=(r:Reminder)=>{
    if(r.date>to)return
    if(r.date<from&&(!backlog||r.kind==='cut'||r.kind==='goal'))return
    result.push(r)
  }
  for(const e of b.entries){
    if(!e.loan?.opening||e.date>asOf)continue
    const s=progress(b,e,asOf)
    if(!s.remaining)continue
    const base={source:'loan' as const,id:e.id,title:find(b,e.person!).name,kind:owed(s.loan)?'pay' as const:'collect' as const}
    const name=e.title||s.loan.type
    if(s.loan.deadline)push({...base,date:s.loan.deadline,cents:s.remaining,info:name})
    s.dues.forEach((due,i)=>{
      if(due.remaining)push({...base,date:due.date,cents:due.remaining,info:name+' · '+(i+1)+' de '+s.dues.length})
    })
  }
  for(const a of cards(b)){
    const c=a.card!
    // A later cancellation cannot erase obligations at a historical close.
    const base={source:'card' as const,id:a.id,title:a.name}
    for(let m=month(from);m<=month(to);m=moveMonth(m,1)){
      const date=onDay(m,c.cut)
      if(c.status!=='Cancelada'&&date>=c.since)push({...base,date,kind:'cut',cents:0,info:'Cierre del periodo'})
      if(m===month(to))break
    }
    const pending=new Map<string,number>()
    for(const s of statement(b,a,asOf).slices)if(s.left)pending.set(s.due,(pending.get(s.due)??0)+s.left)
    for(const [date,cents] of pending)push({...base,date,kind:'pay',cents,info:'Pago de tarjeta'})
  }
  const registered=new Set(b.entries.flatMap(e=>e.renewal?[JSON.stringify([e.renewal.service,e.renewal.period])]:[]))
  for(const s of b.subscriptions??[]){
    const start=month(s.start),last=s.end&&s.end<month(to)?s.end:month(to)
    for(let m=backlog||start>month(from)?start:month(from);m<=last;m=moveMonth(m,1)){
      for(const {date,period} of periods(s,m))
      if(date&&!s.skips.includes(period)&&!registered.has(JSON.stringify([s.id,period])))
        push({source:'service',id:s.id,title:s.name,date,cents:suggested(b,s,date),kind:income(s)?'collect':'renew',info:s.sharing?.mode==='owed'?'Deuda con '+find(b,s.sharing.people[0]!.person).name:path(b,find(b,s.account))})
      if(m===last)break
    }
  }
  for(const g of b.goals??[])if(active(g)&&g.due)push({source:'goal',id:g.id,date:g.due,title:g.name,info:'Fecha deseada',kind:'goal',cents:0})
  return result.sort((a,b)=>a.date.localeCompare(b.date)||order[a.kind]-order[b.kind]||a.title.localeCompare(b.title))
}
export function totals(events:Reminder[]){
  const sum=(kind:EventKind)=>events.reduce((n,e)=>n+(e.kind===kind?e.cents:0),0)
  return {pay:sum('pay'),collect:sum('collect'),renew:sum('renew')}
}
