import {active,report,type SavingGoal} from './goals'
import {balances,own,today,type Book} from './ledger'
import {project,last,type Plan} from './projection'
import {calendar} from './calendar'
import {month,moveMonth} from './subscriptions'
import {onDay} from './cards'
import {acquisitionReport} from './acquisitions'
import {pool} from './funding'

const elapsed=(a:string,b:string)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)
const norm=(s:string)=>s.trim().toLowerCase()

// Scheduled rounds are estimates, never deposits. Fall back to R4 only for unsaved months.
export function timing(b:Book,g:SavingGoal,day=today(),r=report(b,g,day)){
  const days=g.due?elapsed(day,g.due):undefined
  const weekly=days!==undefined&&days>0?Math.ceil(r.missing/Math.ceil(days/7)):undefined
  let planDate:string|undefined
  if(g.destination&&r.missing){
    const cycles=new Map(b.cycles?.map(c=>[c.month,c]))
    let base=[...cycles.values()].filter(x=>x.month<month(day)).sort((a,z)=>z.month.localeCompare(a.month))[0]
    let left=r.missing
    for(let i=0;i<120&&left>0;i++){
      const m=moveMonth(month(day),i),c=cycles.get(m)
      if(c)base=c
      if(!base||c?.closedOn||m<g.since!)continue
      for(let k=0;k<4;k++){
        const date=m+'-'+['01','08','15','22'][k]
        const row=(c?.rounds[k]??base.rounds[3]!).find(x=>norm(x.name)===norm(g.destination!))
        if(!row||date<=day)continue
        const amount=Math.max(0,row.target-(c?row.saved:0))
        left-=amount
        if(left<=0){planDate=date;break}
      }
    }
  }
  const estimate=r.estimate??planDate
  return {weekly,days,estimate,planDate,late:!!(estimate&&g.due&&estimate>g.due)}
}

export function goalStats(b:Book,day=today()){
  const years=new Map<string,{count:number,cash:number,credit:number,gifts:number,savings:number,durations:number[]}>()
  const idle:string[]=[],discarded:string[]=[]
  let cash=0,manual=0,missing=0,undated=0
  for(const g of b.goals??[]){
    if(g.discarded)discarded.push(g.name)
    if(active(g)){
      const r=report(b,g,day)
      if(g.account)cash+=Math.max(0,r.saved)
      else manual+=r.saved
      missing+=r.missing
      const dates=[g.startedOn,...r.events.map(x=>x.date)].filter((d):d is string=>!!d&&d<=day).sort()
      if(r.missing&&dates.length&&elapsed(dates.at(-1)!,day)>=60)idle.push(g.name)
    }
    if(!g.acquisition&&!g.completed)continue
    const purchase=g.acquisition&&acquisitionReport(b,g.acquisition,day)
    const end=purchase?.date??g.finishedOn
    if(!end){undated++;continue}
    const year=end.slice(0,4)
    const row=years.get(year)??{count:0,cash:0,credit:0,gifts:0,savings:0,durations:[]}
    row.count++
    if(g.acquisition?.gift)row.gifts++
    else if(purchase){
      if(purchase.source)row.credit++
      else row.cash++
      row.savings+=Math.max(0,g.target-(purchase.cost-purchase.others))
    }
    if(g.startedOn&&g.startedOn<=end)row.durations.push(elapsed(g.startedOn,end))
    years.set(year,row)
  }
  return {years,manual,cash,missing,idle,discarded,undated}
}

// Keep every reserved account and every active allocation outside the shopping margin.
export function shopping(b:Book,day=today(),scenario?:Plan){
  const start=month(day),end=onDay(start,31,1)
  const base:Plan={name:'Compromisos',start,months:2,daily:0,travel:0,weekdays:[],begin:day,end,rate:0,collection:'',small:0,useHistory:false,limit:0,changes:[]}
  if(scenario&&(scenario.start>start||last(scenario)<end))throw Error('El escenario debe cubrir el mes actual y el siguiente.')
  const plan=scenario?{...scenario,start,months:2}:base
  const asOf={...b,entries:b.entries.filter(e=>e.date<=day)}
  const {balance}=balances(asOf)
  const accounts=b.items.filter(x=>x.type==='account'&&own(x)&&!x.reserved)
  const startCash=accounts.reduce((n,a)=>n+Math.min(0,balance[a.id]!)+pool(b,a.id,balance[a.id]!).free,0)
  // project() starts tomorrow. Include current-month renewals not recorded yet.
  const pending=calendar(b,start+'-01',day,day).filter(x=>x.kind==='renew').reduce((n,e)=>n+e.cents,0)
  let margin=startCash-pending,running=margin,commitments=pending
  const daily=[{date:day,margin}]
  for(const d of project(b,plan,day).days)if(d.date>day){
    for(const f of d.flows){
      if(f.kind==='commit')commitments-=f.cents
      if(scenario||f.cents<0)running+=f.cents
    }
    margin=Math.min(margin,running)
    daily.push({date:d.date,margin:running})
  }
  const wishes=(b.goals??[]).filter(g=>!active(g)&&!g.completed&&!g.acquisition&&!g.archived&&(!g.type||g.type==='Compra')&&g.target>0)
    .sort((a,z)=>a.target-z.target)
  // A goal can only use a surplus that survives all later payments in this window.
  for(let i=daily.length-2;i>=0;i--)daily[i]!.margin=Math.min(daily[i]!.margin,daily[i+1]!.margin)
  const opportunities=(b.goals??[]).filter(active).flatMap(g=>{
    const {missing}=report(b,g,day)
    if(!missing)return []
    const required=g.account?missing:g.target
    const date=daily.find(d=>d.margin>=required)?.date
    return [{name:g.name,date,required}]
  })
  return {startCash,margin,commitments,pending,end,opportunities,wishes:wishes.filter(g=>g.target<=margin)}
}
