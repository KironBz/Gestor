import {schedule,accounts} from './periods'
import {balances,cashDelta,find,path,type Book,type Entry} from './ledger'
import {calendar,type Reminder} from './calendar'
import {cards,statement,onDay} from './cards'
import {progress,owed} from './loans'
import {notices} from './serviceInsights'
import {month,moveMonth,periods,receipt} from './subscriptions'
import {shift} from './budgets'
import {project,type Plan} from './projection'
import type {CalendarPlan} from './calendarPlans'

export type View='week'|'month'|'half'|'year'
export function range(day:string,view:View,monday:boolean){
  if(view==='week'){
    const start=shift(day,-((new Date(day+'T12:00Z').getUTCDay()+(monday?6:0))%7))
    return {start,end:shift(start,6)}
  }
  const m=view==='month'?month(day):day.slice(0,4)+(view==='half'&&day.slice(5,7)>'06'?'-07':'-01')
  return {start:m+'-01',end:onDay(m,31,view==='month'?0:view==='half'?5:11)}
}
export type Row={date:string,title:string,info:string,cents:number,kind:string,state:'real'|'plan'|'done'|'late',tone:string,
  term?:string,entry?:Entry,reminder?:Reminder,plan?:CalendarPlan,account?:string,person?:string,category?:string}
export const visible=(b:Book,e:Entry)=>!e.adjustment&&!e.review&&e.cardAction!=='adjustment'&&
  ![e.account,e.to].some(id=>id&&find(b,id).owner)&&!e.loan?.opening?.purchase
const place=(b:Book,id:string)=>id?path(b,find(b,id)):''
export function timeline(b:Book,start:string,end:string,now:string){
  const rows:Row[]=[]
  const inside=(d:string)=>d>=start&&d<=end
  for(const e of b.entries){
    if(!inside(e.date)||!visible(b,e))continue
    const cat=b.items.find(a=>a.id===e.category)
    const kind=e.loan?e.loan.opening||e.loan.increase?'loan':'payment':e.kind==='Ingreso'?'in':e.kind==='Gasto'?'out':'transfer'
    const title=e.title||cat?.name||(e.loan?'Préstamo':e.kind)
    rows.push({entry:e,date:e.date,kind,title:(cat?.emoji?cat.emoji+' ':'')+title,info:[e.time,place(b,e.account),e.to?'→ '+place(b,e.to):'',e.note].filter(Boolean).join(' · '),
      state:e.date>now?'plan':'real',tone:!e.account?'other':e.kind==='Ingreso'?'collect':e.kind==='Gasto'?'pay':'other',cents:e.cents,account:e.account,person:e.person,category:e.category})
  }
  function push(r:Reminder,done=false){
    const service=b.subscriptions?.find(s=>r.source==='service'&&s.id===r.id)
    const loan=r.source==='loan'?b.entries.find(e=>e.id===r.id):undefined
    if(loan&&!visible(b,loan)&&!loan.loan?.opening?.purchase)return
    const late=r.date<now&&['pay','collect','renew'].includes(r.kind)
    rows.push({...r,reminder:r,account:r.source==='card'?r.id:service?.account??loan?.account,
      person:loan?.person,category:service?.category,state:done?'done':late?'late':'plan',
      tone:done?'done':r.kind==='goal'?'goal':['cut','notice'].includes(r.kind)?'notice':'pending'})
  }
  for(const r of calendar(b,start,end,now))push(r)
  for(const n of notices(b,start,end))push({source:'service',id:n.service.id,date:n.date,kind:'notice',title:n.service.name,cents:0,info:n.label,due:n.due})
  for(const e of b.entries)if(e.loan?.opening&&e.date<=now){
    const s=progress(b,e,now)
    const dates=s.loan.deadline?[{date:s.loan.deadline,remaining:s.remaining,cents:s.loan.final}]:s.dues
    let threshold=0,paid=0
    const payments=[...s.payments].reverse()
    let lastPaid=''
    for(const d of dates){
      threshold+=d.cents
      while(payments.length&&paid<threshold){
        const p=payments.shift()!
        paid+=p.cents-(p.loan?.extra??0)
        lastPaid=p.date
      }
      if(!d.remaining&&inside(d.date))push({source:'loan',kind:owed(s.loan)?'pay':'collect',id:e.id,title:e.title||find(b,e.person!).name,
        cents:d.cents,date:d.date,info:s.waived?'Liquidado o condonado':lastPaid<d.date?'Anticipado · '+lastPaid:'Cubierto · '+lastPaid},true)
    }
  }
  for(const a of cards(b)){
    const s=statement(b,a,now)
    const closed=new Set(s.slices.filter(x=>inside(x.due)&&!x.left).map(x=>x.due))
    for(const date of closed){
      const slices=s.slices.filter(x=>x.due===date)
      if(slices.some(x=>x.left))continue
      const paid=[...s.history.values()].filter(x=>[...x.parts,...x.applied].some(p=>p.slice.due===date)).map(x=>x.entry.date).sort().at(-1)
      push({source:'card',id:a.id,kind:'pay',title:a.name,date,cents:slices.reduce((n,x)=>n+x.amount,0),info:paid?(paid<date?'Anticipado · ':'Pago · ')+paid:'Saldo a favor'},true)
    }
  }
  for(const s of b.subscriptions??[])for(let m=month(start);m<=month(end);m=moveMonth(m,1)){
    for(const p of periods(s,m)){
      if(!inside(p.date))continue
      const e=receipt(b,s,p.period)
      if(e&&e.date!==p.date&&e.date<=now)push({source:'service',id:s.id,kind:'renew',title:s.name,date:p.date,cents:e.cents,info:'Registrado · '+e.date},true)
      else if(s.skips.includes(p.period))push({source:'service',id:s.id,kind:'renew',title:s.name,date:p.date,cents:0,info:'Omitido'},true)
    }
  }
  for(const p of b.calendarPlans??[]){
    for(let d=p.date<start?start:p.date;d<=p.end&&d<=end;d=shift(d,1)){
      rows.push({plan:p,date:d,title:p.title,info:p.noSchool?'Sin clases':p.kind+' previsto',kind:p.kind==='Ingreso'?'expectedIn':p.kind==='Gasto'?'expectedOut':'event',
        state:p.entry?'done':d<now&&d===p.date&&p.cents?'late':'plan',tone:p.entry?'done':'pending',cents:d===p.date?p.cents:0})
    }
  }
  for(const t of b.periods??[])if(!t.closed&&t.start<=end&&t.end>=start){
    for(const s of schedule(b,t))if(inside(s.d)){
      const base={term:t.id,date:s.d,title:t.name,info:s.reason||'Periodo recurrente',tone:'pending',state:s.d<now?'late' as const:'plan' as const}
      if(s.dueIn)rows.push({...base,kind:'expectedIn',cents:s.dueIn,account:t.account,category:t.category})
      if(s.dueOut)rows.push({...base,kind:'expectedOut',cents:s.dueOut,account:accounts(t).length===1?accounts(t)[0]:undefined,category:t.costCategory})
      if(!s.dueIn&&!s.dueOut&&s.reason)rows.push({...base,kind:'event',state:'plan',tone:'notice',cents:0})
    }
  }
  return rows.sort((a,z)=>a.date.localeCompare(z.date)||(a.entry?.time??'').localeCompare(z.entry?.time??''))
}

export function dayBalance(b:Book,d:string){
  const close=balances({...b,entries:b.entries.filter(e=>e.date<=d)})
  const entries=b.entries.filter(e=>e.date===d&&visible(b,e))
  const ids=new Set(entries.flatMap(e=>[e.account,e.to]).filter((x):x is string=>!!x))
  const opening=balances({...b,entries:b.entries.filter(e=>e.date<d)}).total
  return {opening,close:close.total,accounts:[...ids].map(id=>({name:place(b,id),cents:close.balance[id]!}))}
}
export function totalsFor(rows:Row[]){
  let income=0,expense=0,transfer=0,pay=0,collect=0,renew=0
  for(const r of rows){
    if(r.state==='done')continue
    if(r.state==='real'){
      if(!r.entry?.account)continue
      if(r.entry?.kind==='Ingreso')income+=r.cents
      if(r.entry?.kind==='Gasto')expense+=r.cents
      if(r.entry?.kind==='Transferencia')transfer+=r.cents
    }else if(r.kind==='renew')renew+=r.cents
    else if(r.kind==='pay'||r.kind==='expectedOut'||r.kind==='event')pay+=r.cents
    else if(r.kind==='collect'||r.kind==='expectedIn')collect+=r.cents
  }
  return {income,expense,transfer,pay,collect,renew}
}
export function outlook(b:Book,start:string,end:string,now:string){
  const negative:string[]=[]
  let actual=balances({...b,entries:b.entries.filter(e=>e.date<start)}).total
  for(let d=start;d<=end&&d<=now;d=shift(d,1)){
    for(const e of b.entries)if(e.date===d)actual+=cashDelta(b,e)
    if(actual<0)negative.push(d)
  }
  if(end<=now)return {close:actual,negative}
  const result=calendarCash(b,end,now,0)
  if(!result)return
  for(const day of result.days)if(day.date>=start&&day.date>now&&day.close<0)negative.push(day.date)
  return {close:result.days.at(-1)!.close,negative}
}

// Shared by calendar and live comparisons. Preserve dated entries only once.
export function calendarCash(b:Book,end:string,now:string,rate:number,collection=''){
  const m=month(now),months=12*(+end.slice(0,4)- +m.slice(0,4))+(+end.slice(5,7)- +m.slice(5,7))+1
  if(months>120||end<now)return
  const p:Plan={name:'Calendario',start:m,months,daily:0,travel:0,begin:now,end,weekdays:[],changes:[],collection,rate,small:0,useHistory:false,limit:0}
  const result=project(b,p,now,rate,true)
  const days=result.days.filter(d=>d.date>=now&&d.date<=end)
  let offset=0
  const future=b.entries.filter(e=>e.date>now&&e.date<=end&&visible(b,e))
  for(const day of days){
    for(const e of future)if(e.date===day.date){
      const cents=cashDelta(b,e)
      offset+=cents
      if(cents)day.flows.push({kind:cents>0?'income':'expense',label:e.title||e.kind,cents})
    }
    day.close+=offset
  }
  return {...result,days}
}
