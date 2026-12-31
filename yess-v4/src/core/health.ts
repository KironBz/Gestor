import {find,own,type Book,type Entry} from './ledger'
import {policy,monthly,progress,owed} from './loans'
import {forecast,month,moveMonth,income,periods,suggested,receipt} from './subscriptions'
import {onDay,cards,annualFees} from './cards'
import {calendar} from './calendar'
import {scheduled} from './periods'
import {shift} from './budgets'
import {worth} from './netWorth'
import {facts} from './statistics'
import {active,report} from './goals'
import {days,group,inspect,defaults} from './insights'
import {weightFor} from './thirdParty'

export const baseSettings=()=>({levels:[50,75,90,100],source:0,season:0,reserve:10000,small:10000,flex:10000,
 bags:[] as string[],hidden:[] as number[],until:'',reference:0})
export type Settings=ReturnType<typeof baseSettings>
const sum=<T>(xs:T[],fn:(x:T)=>number)=>xs.reduce((n,x)=>n+fn(x),0)
export const fraction=(n:number,d:number)=>d>0?n/d:undefined
export const level=(n:number,max:number,cuts:number[])=>cuts.filter((x,i)=>i===3?n*100>x*max:n*100>=x*max).length
export function commitment(b:Book,m:string){
 const state=monthly(b,m),services=forecast(b,m).total
 const settled=sum(b.entries.filter(e=>e.renewal&&e.kind==='Gasto'&&month(e.date)===m&&!find(b,e.account).card),
 e=>e.parts?sum(e.parts.filter(x=>!x.person),x=>x.cents):e.cents)
 const annual=annualFees(b,m),full=state.paid+state.due+services+annual
 return {m,full,annual,services,weighted:full-state.discount,paid:state.paid+settled,pending:state.due+services+annual-settled,
  debt:state.paid+state.due,extra:state.recurring-services-annual,limit:policy(b).limit}
}
// Zero only the weight of still-outstanding third-party claims, preserving the bank schedule.
export function personal(b:Book,m:string){
 const zero=(claim:Entry['claim'])=>claim?{...claim,weight:0}:undefined
 return commitment({...b,policy:{...policy(b),weight:0},items:b.items.map(a=>a.type==='person'?{...a,weight:0}:a),
  entries:b.entries.map(e=>({...e,claim:zero(e.claim),parts:e.parts?.map(p=>({...p,claim:zero(p.claim)}))}))},m).weighted
}
export function expected(b:Book,m:string,now:string){
 let future=0,travel=0,remainingRide=0
 for(const t of b.periods??[]){
  if(t.closed)continue
  for(let d=t.start>m+'-01'?t.start:m+'-01';d<=t.end&&month(d)===m;d=shift(d,1)){
   const x=scheduled(b,t,d)
   if(!(x.attended??x.attend))continue
   travel+=x.travel
   if(d>=now){future+=x.dueIn;remainingRide+=x.dueOut}
  }
 }
 for(const p of b.calendarPlans??[])if(!p.entry&&p.kind==='Ingreso'&&p.date>=now&&month(p.date)===m)future+=p.cents
 for(const x of b.subscriptions??[])if(income(x)&&!find(b,x.account).owner)
  for(const d of periods(x,m))if(d.date>=now&&!x.skips.includes(d.period)&&!receipt(b,x,d.period))future+=suggested(b,x,d.date)
 return {future,travel,remainingRide}
}
export function projection(b:Book,now:string,count:number){
 const m=month(now)
 return Array.from({length:count},(_,i)=>commitment(b,moveMonth(m,i)))
}
type Period=ReturnType<typeof commitment>
export function simulate(series:Period[],price:number,term:number,offset=0){
 if(!Number.isSafeInteger(price)||price<=0||!Number.isInteger(term)||term<1||term>120||offset<0||!Number.isInteger(offset)||term+offset>series.length)throw Error('Revisa el precio, el inicio y los plazos (1 a 120).')
 const rows=series.slice(offset,offset+term).map((x,i)=>{
  const amount=Math.floor(price/term)+(i<price%term?1:0)
  return {...x,amount,left:x.limit-x.weighted-amount}
 })
 return {rows,max:Math.max(0,Math.min(...rows.map(x=>x.limit-x.weighted))),fits:rows.every(x=>x.left>=0)}
}
export function options(series:Period[],price:number,term:number,offset:number){
 const result=simulate(series,price,term,offset)
 const minimum=Array.from({length:Math.min(120,series.length-offset)},(_,i)=>i+1).find(n=>simulate(series,price,n,offset).fits)
 const start=series.find((_,i)=>i>=offset&&i+term<=series.length&&simulate(series,price,term,i).fits)?.m
 const bonus=result.rows.findIndex(x=>x.limit-x.weighted===result.max)
 return {...result,minimum,start,maxPrice:result.rows.some(x=>x.limit<x.weighted)?0:result.max*term+Math.max(0,bonus)}
}
export function portfolio(b:Book,now:string){
 const loans=b.entries.filter(e=>e.loan?.opening&&!owed(e.loan.opening)&&e.date<=now)
 const all=loans.map(e=>({e,s:progress(b,e,now)}))
 const total=sum(all,x=>x.s.remaining)
 return [...new Set(loans.map(e=>e.person!))].map(id=>{
  const rows=all.filter(x=>x.e.person===id),events=new Map<string,number>()
  const delta=(d:string,n:number)=>events.set(d,(events.get(d)??0)+n)
  const paidDays:number[]=[]
  for(const {e,s} of rows){
   delta(e.date,e.loan!.opening!.final)
   for(const a of s.events)delta(a.date,a.loan?.increase?a.cents:-(a.cents-(a.loan?.extra??0)))
   if(!s.remaining&&!s.waived&&s.payments.length)paidDays.push(days(e.date,s.payments[0]!.date))
  }
  let peak=0,running=0
  const curve=[...events.keys()].sort().map(date=>{
   running+=events.get(date)!;peak=Math.max(peak,running)
   return {date,running}
  })
  const outstanding=sum(rows,x=>x.s.remaining),recovered=sum(rows,x=>x.s.paid-x.s.waived),final=sum(rows,x=>x.s.loan.final)
  const linked=rows.filter(x=>x.s.loan.purchase&&b.items.find(a=>a.id===b.entries.find(e=>e.id===x.s.loan.purchase)?.account)?.card)
  const covered=sum(linked,x=>Math.max(0,sum(x.s.dues.filter(d=>d.date<=now),d=>d.cents)-x.s.paid))
  return {id,name:find(b,id).name,count:rows.length,active:rows.filter(x=>x.s.remaining).length,weight:weightFor(b,id),
   lent:sum(rows,x=>x.e.cents+x.s.added),largest:Math.max(...rows.map(x=>x.e.cents+x.s.added)),peak,curve,outstanding,recovered,
   share:fraction(outstanding,total),rate:fraction(recovered,final),waived:sum(rows,x=>x.s.waived),
   duration:paidDays.length?sum(paidDays,x=>x)/paidDays.length:undefined,linked,covered,
   frequency:rows.length/Math.max(1,days(curve[0]!.date,now)/30)}
 }).sort((a,z)=>z.outstanding-a.outstanding)
}
export function scheduleView(b:Book,now:string,advance=0){
 const due=calendar({...b,subscriptions:[],goals:[]},now,onDay(now,31,119),now,true).filter(x=>x.kind==='pay')
 const rows=due.map(x=>({...x,left:x.cents}))
 const total=sum(rows,x=>x.left)
 if(advance<0||advance>total)throw Error('El adelanto supera los pagos programados.')
 let rest=advance
 for(const x of rows){const take=Math.min(rest,x.left);x.left-=take;rest-=take}
 const remaining=rows.filter(x=>x.left>0)
 const grouped=group(remaining,x=>month(x.date<now?now:x.date),x=>x.left).sort(([a],[z])=>a.localeCompare(z))
 return {total,remaining,grouped,final:remaining.at(-1)?.date,unplanned:Math.max(0,worth(b).debts-total)}
}
export function health(b:Book,now:string,c:Settings,ride:number|undefined,travelIds:string[],antConfig=defaults()){
 const m=month(now),start=m+'-01',end=onDay(now,31),w=worth(b),p=commitment(b,m)
 const factsList=facts(b),extras=new Set(b.entries.filter(e=>e.extraordinary).map(e=>e.id))
 const earnings=(key:string,extra=false)=>sum(factsList.filter(x=>x.income&&month(x.date)===key&&extras.has(x.id)===extra),x=>x.amount)
 const actual=earnings(m),extra=earnings(m,true),plan=expected(b,m,now)
 const history=[1,2,3].map(i=>moveMonth(m,-i)).filter(k=>b.entries.some(e=>month(e.date)===k))
 const average=history.length?Math.round(sum(history,k=>earnings(k))/history.length):undefined
 const base=c.source===1?average??0:actual+plan.future
 const funds=Math.max(0,sum(b.items.filter(a=>own(a)&&a.type==='account'&&travelIds.includes(a.id)),a=>w.balance[a.id]!))
 const fixed=ride??plan.travel,remaining=ride??plan.remainingRide
 const uncovered=Math.max(0,remaining-funds)
 const adjusted=Math.max(0,fixed-Math.min(funds,fixed))
 const overdue=calendar({...b,subscriptions:[],goals:[]},now,now,now,true).filter(x=>x.kind==='pay'&&x.date<now)
 const late=sum(overdue,x=>x.cents)
 const reserve=group(b.items.filter(x=>x.type==='account'&&x.reserved&&own(x)&&x.envelope&&c.bags.includes(x.envelope)&&!travelIds.includes(x.id)),x=>x.envelope!,x=>w.balance[x.id]!)
 const covered=Math.min(p.pending+late,Math.max(0,sum(reserve,x=>x[1])))
 const free=w.available-sum(w.free.filter(a=>travelIds.includes(a.id)),a=>Math.max(0,w.balance[a.id]!))
 const after=free+covered-p.pending-late
 const close=after+plan.future-uncovered
 const holidays=b.calendarPlans?.find(x=>x.noSchool&&x.date<=now&&x.end>=now)
 const vacation=c.season===2||c.season===0&&!!holidays
 const until=c.until>=now?c.until:holidays?.end??end
 const list=inspect(b,{start,end:now},antConfig)
 const previous=worth({...b,entries:b.entries.filter(x=>x.date<start)})
 const daily=amountPerDay(b,now)
 const banks=group([...w.free,...w.reserved],x=>x.parent??x.id,x=>Math.max(0,w.balance[x.id]!))
 const usage=fraction(w.cardDebt,sum(cards(b),x=>x.card!.limit))
 const cycle=b.cycles?.find(x=>x.month===m)?.rounds.flat()??[]
 const goals=b.goals?.filter(active)??[]
 const actualScore=score(!b.entries.length&&!p.full&&!w.debts?[]:[
  ['Liquidez',fraction(Math.max(0,free+covered),p.pending+late+(vacation?c.reserve:0))],
  ['Compromisos',1-p.weighted/p.limit],
  ['Ahorro observado',vacation?undefined:fraction(actual-list.spent,actual)],
  ['Pagos al día',fraction(p.paid,p.paid+late)],
  ['Independencia de cobros',w.receivable&&p.pending+late?1-Math.min(1,Math.max(0,-after)/(p.pending+late)):undefined],
  ['Cobertura de sobres',fraction(covered,p.pending+late)],
  ['Patrimonio',b.entries.some(x=>x.date<start)?w.net>=previous.net?1:0:undefined],
  ['Gastos hormiga',antConfig.limit?1-list.small/antConfig.limit:undefined],
  ['Diversificación',banks.length>1?1-banks[0]![1]/Math.max(1,sum(banks,x=>x[1])):undefined],
  ['Crédito libre',usage===undefined?undefined:1-usage],
  ['Reparto',fraction(sum(cycle,x=>x.saved),sum(cycle,x=>x.target))],
  ['Metas',fraction(sum(goals,x=>report(b,x,now).saved),sum(goals,x=>x.target))]
 ])
 return {w,p,actual,extra,plan,average,base,funds,fixed,adjusted,uncovered,late,covered,after,close,free,vacation,until,list,daily,actualScore,usage,previous}
}
function amountPerDay(b:Book,now:string){
 const start=shift(now,-29)
 const xs=facts(b).filter(x=>!x.income&&x.date>=start&&x.date<=now)
 return sum(xs,x=>x.amount)/30
}
export function score(values:[string,number|undefined][]){
 const parts=values.flatMap(([name,n])=>n===undefined||!Number.isFinite(n)?[]:[{name,value:Math.round(100*Math.max(0,Math.min(1,n)))}])
 const points=parts.length?Math.round(sum(parts,x=>x.value)/parts.length):undefined
 return {parts,points,label:points===undefined?'Sin datos':points>=80?'Holgado':points>=60?'Estable':points>=40?'Ajustado':'En revisión'}
}
