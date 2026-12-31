import {scheduled,matches} from './periods'
import {cashDelta,find,own,type Book} from './ledger'
import {shift} from './budgets'
import {chain,month,moveMonth} from './subscriptions'
import {onDay,installments} from './cards'
import {owed,progress} from './loans'
import {calendar} from './calendar'

export const kinds=['Compra de contado','Compra a meses','Préstamo recibido','Suscripción','Vacaciones','Cambio de ingreso'] as const
export type WhatIf={kind:typeof kinds[number],name:string,date:string,end:string,cents:number,count:number,final:number,first:string}
export type Plan={source?:'book'|'mixed'|'manual',cancellations?:{id:string,from:string,name:string}[],name:string,start:string,months:number,daily:number,travel:number,weekdays:number[],begin:string,end:string,
  rate:number,collection:string,small:number,useHistory:boolean,limit:number,changes:WhatIf[]}
export type Scenario={id:string,created:string,plan:Plan,original:number[]}
type Flow={label:string,cents:number,kind:'real'|'income'|'collection'|'expense'|'commit'}
export type Day={date:string,close:number,flows:Flow[]}
export const last=(p:Plan)=>onDay(p.start,31,p.months-1)
const part=(total:number,count:number,index:number)=>Math.floor(total/count)+(index<total%count?1:0)
export function historic(b:Book,now:string){
  const first=moveMonth(now,-3)
  const transport=new Set(b.items.filter(a=>a.type==='category'&&a.name.trim().toLowerCase()==='transporte').map(a=>a.id))
  const items=b.entries.filter(e=>month(e.date)>=first&&month(e.date)<month(now)&&e.account&&e.kind==='Gasto'&&
    !e.loan&&!e.terms&&!e.parts&&!e.claim&&!e.renewal&&!e.adjustment&&!e.review&&e.cents<=5000&&own(find(b,e.account))&&
    !transport.has(e.category)&&!transport.has(find(b,e.category).parent??''))
  return Math.round(items.reduce((n,x)=>n+x.cents,0)/3)
}
export function school(p:Plan,date:string){
  if(date<p.begin||date>p.end||!p.weekdays.includes(new Date(date+'T12:00:00Z').getUTCDay()))return
  let income=p.daily,latest=''
  for(const c of p.changes){
    if(date<c.date)continue
    if(c.kind==='Vacaciones'&&date<=c.end)return
    if(c.kind==='Cambio de ingreso'&&c.date>=latest){income=c.cents;latest=c.date}
  }
  return income
}
function recurring(p:Plan,b:Book|undefined,date:string){
  const terms=p.source==='manual'?[]:b?.periods?.filter(t=>!t.closed&&t.start<=date&&date<=t.end)??[]
  const flows:{name:string,income:number,travel:number}[]=[]
  const vacation=p.changes.some(c=>c.kind==='Vacaciones'&&c.date<=date&&date<=c.end)
  const change=p.changes.filter(c=>c.kind==='Cambio de ingreso'&&c.date<=date).sort((a,z)=>z.date.localeCompare(a.date))[0]
  for(const t of terms){
    if(vacation&&t.school)continue
    const s=scheduled(b!,t,date)
    if(s.dueIn||s.dueOut)flows.push({name:t.name,income:t.school&&change&&s.dueIn?change.cents:s.dueIn,travel:s.dueOut})
  }
  if(p.source!=='book'&&!terms.some(t=>t.school)&&!b?.calendarPlans?.some(x=>x.noSchool&&x.date<=date&&date<=x.end)){
    const income=school(p,date)
    if(income!==undefined)flows.push({name:'Ingreso diario',income,travel:p.travel})
  }
  return flows
}
export function schoolTotal(p:Plan,b?:Book){
  let days=0,gross=0,net=0
  for(let date=p.begin;date<=p.end;date=shift(date,1)){
    const flows=recurring(p,b,date)
    if(flows.length)days++
    for(const f of flows){gross+=f.income;net+=f.income-f.travel}
  }
  return {days,gross,net}
}
export function project(b:Book,p:Plan,now:string,rate=p.rate,includeToday=false){
  const start=p.start+'-01',end=last(p),tomorrow=shift(now,1)
  const flows=new Map<string,Flow[]>()
  let opening=b.items.filter(a=>a.type==='account'&&own(a)).reduce((n,a)=>n+a.initial!,0)
  const add=(date:string,label:string,cents:number,kind:Flow['kind'])=>{
    if(!cents||date>end||kind!=='real'&&date<=now)return
    if(date<start){opening+=cents;return}
    const list=flows.get(date)??[]
    list.push({label,cents,kind})
    flows.set(date,list)
  }
  for(const e of b.entries){
    if(!e.account||e.date>now)continue
    const delta=cashDelta(b,e)
    add(e.date,e.title||(e.to?(find(b,e.account).card?'Disposición de crédito':'Pago de tarjeta'):e.loan?'Préstamo':find(b,e.category).name),delta,'real')
  }
  let undated=0,overdue=0,beyond=0
  // Round the cumulative amount per agreement, not each instalment independently.
  const projected=new Map<string,number>()
  const collect=(id:string,date:string,name:string,n:number)=>{
    if(date<=now||date>end)return
    const previous=projected.get(id)??0
    projected.set(id,previous+n)
    add(date,name,Math.round((previous+n)*rate/100)-Math.round(previous*rate/100),'collection')
  }
  if(end>now){
    for(const e of b.entries){
      const loan=e.loan?.opening
      if(!loan||e.date>now||owed(loan)||loan.plan.length||loan.deadline)continue
      const n=progress(b,e,now).remaining
      undated+=n
      if(p.collection)collect(e.id,p.collection,'Sin plazo · '+find(b,e.person!).name,n)
    }
    for(const r of calendar(b,tomorrow,end,now,true)){
      if(r.kind==='collect'){
        if(r.source==='service'){if(r.date>=tomorrow)add(r.date,r.title,r.cents,'income');continue}
        if(r.date<tomorrow){
          undated+=r.cents
          if(p.collection)collect(r.id,p.collection,'Pendiente · '+r.title,r.cents)
        }else collect(r.id,r.date,'Cobro · '+r.title,r.cents)
      }
      if(r.kind==='pay'){
        if(r.date<tomorrow)overdue+=r.cents
        add(r.date<tomorrow?tomorrow:r.date,'Pago · '+r.title,-r.cents,'commit')
      }
      if(r.kind==='renew'&&(r.date>=tomorrow||includeToday&&r.date===now)){
        const service=b.subscriptions!.find(s=>s.id===r.id)!
        if(p.cancellations?.some(c=>c.id===chain(service)&&r.date>=c.from))continue
        const card=service.sharing?.mode==='owed'?undefined:find(b,service.account).card
        const date=card?installments(card,r.id,r.date,r.cents,1)[0]!.due:r.date
        add(date===now?tomorrow:date,r.title+(card?' · Tarjeta':''),-r.cents,'commit')
      }
    }
    for(const rule of b.policy?.rules??[]){
      for(let m=month(tomorrow);m<=month(end);m=moveMonth(m,1)){
        if(m>=rule.start&&(!rule.end||m<=rule.end))add(onDay(m,31),'Fijo · '+rule.name,-rule.cents,'commit')
      }
    }
  }
  for(const c of p.changes){
    const name=c.name||c.kind
    if(c.kind==='Compra de contado')add(c.date,name,-c.cents,'expense')
    if(c.kind==='Suscripción'){
      for(let i=0;i<12;i++){
        const date=onDay(c.date,Number(c.date.slice(-2)),i)
        if(date>end||c.end&&date>c.end)break
        add(date,name,-c.cents,'commit')
      }
    }
    if(c.kind==='Compra a meses'||c.kind==='Préstamo recibido'){
      if(c.kind==='Préstamo recibido')add(c.date,name,c.cents,'income')
      for(let i=0;i<c.count;i++){
        const date=onDay(c.first,Number(c.first.slice(-2)),i)
        const payment=part(c.final||c.cents,c.count,i)
        if(date>end)beyond+=payment
        else add(date,name+' · '+(i+1)+'/'+c.count,-payment,'commit')
      }
    }
  }
  for(const x of b.calendarPlans??[])if(!x.entry&&x.cents)
    add(includeToday&&x.date===now?tomorrow:x.date,x.title,x.kind==='Ingreso'?x.cents:-x.cents,x.kind==='Ingreso'?'income':'expense')
  if(includeToday)for(const t of b.periods??[])if(!t.closed&&t.start<=now&&now<=t.end){
    const s=scheduled(b,t,now)
    const possible=(income:boolean)=>matches(b,t,now,income).length>0
    if(s.dueIn&&!possible(true))add(tomorrow,t.name,s.dueIn,'income')
    if(s.dueOut&&!possible(false))add(tomorrow,'Transporte',-s.dueOut,'expense')
  }
  const estimate=historic(b,now),small=p.useHistory?estimate:p.small
  const days:Day[]=[]
  let close=opening
  // Earlier recurring days still affect the opening balance of a later scenario.
  const from=month(tomorrow)<p.start&&p.source!=='manual'&&b.periods?.length?tomorrow:start
  for(let date=from;date<=end;date=shift(date,1)){
    for(const f of recurring(p,b,date)){
      add(date,f.name,f.income,'income')
      add(date,'Transporte',-f.travel,'expense')
    }
    if(date<start)continue
    if(date===start)close=opening
    add(date,'Gastos hormiga',-part(small,Number(onDay(date,31).slice(-2)),Number(date.slice(-2))-1),'expense')
    const list=flows.get(date)??[]
    close+=list.reduce((n,f)=>n+f.cents,0)
    if(!Number.isSafeInteger(close))throw Error('Los importes superan el rango permitido.')
    days.push({date,close,flows:list})
  }
  return {days,opening,estimate,small,undated,overdue,beyond}
}
export function snapshot(b:Book,plan:Plan,now:string):Scenario{
  return {id:crypto.randomUUID(),created:now,plan:structuredClone(plan),original:project(b,plan,now).days.map(d=>d.close)}
}
