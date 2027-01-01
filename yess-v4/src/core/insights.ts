import {find,update,validate,type Book,type Entry} from './ledger'
import {dataset,amountOf,place,nameOf,type Datum} from './chartData'
import {shift} from './budgets'
import {calendar} from './calendar'
import {owed,progress} from './loans'
import {scheduled} from './periods'
import type {Span} from './overviewStats'

export const exclusions=['Transporte','Suscripciones','Intereses y comisiones','Escuela']
export const alerts=['Límite mensual de gastos hormiga','Diferencia importante','Faltantes repetidos','Gasto atípico','30 días sin conciliar']
export const defaults=()=>({cap:3000,limit:30000,gap:10000,skip:[0,1,2,3],warn:[0]})
export type Config=ReturnType<typeof defaults>
export const days=(a:string,b:string)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)
export const normal=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
const weekday=(d:string)=>new Date(d).getUTCDay()
export const week=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']
export const itemKey=(x:Datum)=>JSON.stringify([x.id,x.category,x.label,x.amount])
export function ant(b:Book,x:Datum,c:Config){
 if(x.income)return false
 const title=normal(x.label)
 const rule=b.antRules?.find(r=>r.mode==='item'?r.key===itemKey(x):r.mode==='category'?x.category===r.key:r.mode==='title'?title===r.key:title.includes(r.key))
 if(rule)return rule.include
 const name=normal(nameOf(b,x.category))
 const flags=[/transporte|pasajes/.test(name),!!x.e.renewal,x.category==='fee'||/comision|intereses/.test(name),/escuela|educacion|escolar/.test(name)]
 return x.amount<=c.cap&&!c.skip.some(i=>flags[i])
}
export function group<T>(rows:T[],key:(x:T)=>string,value:(x:T)=>number){
 const m=new Map<string,number>()
 for(const x of rows)m.set(key(x),(m.get(key(x))??0)+value(x))
 return [...m].sort((a,b)=>b[1]-a[1])
}
export function inspect(b:Book,r:Span,c:Config){
 const n=days(r.start,r.end)+1,prior=shift(r.start,-n)
 const all=dataset(b,true).filter(x=>x.date<=r.end).sort((a,z)=>a.date.localeCompare(z.date))
 const current=all.filter(x=>x.date>=r.start)
 const expenses=current.filter(x=>!x.income)
 const previous=all.filter(x=>!x.income&&x.date<r.start&&x.date>=prior)
 const ants=expenses.filter(x=>ant(b,x,c))
 const cases=new Map(b.investigations?.map(x=>[x.id,x]))
 const unknown=b.entries.filter(e=>e.date>=r.start&&e.date<=r.end&&e.adjustment?.reason==='Desconocido'&&!find(b,e.account).owner&&(!cases.has(e.id)||cases.get(e.id)?.status==='Abierto'))
 const loss=unknown.filter(e=>e.kind==='Gasto'),gain=unknown.filter(e=>e.kind==='Ingreso')
 const sum=(a:Entry[])=>a.reduce((s,e)=>s+e.cents,0)
 // A checkpoint is evidence only. Never add it to a booked discrepancy.
 const latest=new Map<string,NonNullable<Book['checks']>[number]>()
 for(const x of b.checks??[]){
  const k=JSON.stringify([x.account,x.group])
  if(!find(b,x.account).owner&&x.date<=r.end&&(!latest.has(k)||latest.get(k)!.date<x.date))latest.set(k,x)
 }
 const pending=[...latest.values()].filter(x=>x.date>=r.start&&x.observed<x.expected&&!b.entries.some(e=>e.adjustment&&e.account===x.account&&e.date>=x.date&&e.kind==='Gasto'&&e.cents===x.expected-x.observed)&&
  !b.investigations?.some(e=>e.account===x.account&&e.date>=x.date&&e.delta===x.observed-x.expected))
 const baseline=previous.length>=5&&new Set(previous.map(x=>x.date)).size>=3
 const spikes=baseline?group(expenses,x=>x.category,x=>x.amount).flatMap(([key,total])=>{
  const past=previous.filter(x=>x.category===key),now=expenses.filter(x=>x.category===key)
  const before=amountOf(past)
  const why=!past.length?'Sin registros previos':now.length>=past.length*2&&now.length>=3?'Mayor frecuencia':total/now.length>=2*before/past.length?'Mayor importe medio':total>=before*1.5?'Aumento total':''
  return why?[{key,total,before,why}]:[]
 }):[]
 return {all,expenses,ants,n,loss,gain,missing:sum(loss),extra:sum(gain),pending,unknown,baseline,spikes,
  income:amountOf(current.filter(x=>x.income)),spent:amountOf(expenses),small:amountOf(ants),
  before:all.some(x=>x.date<r.start)?amountOf(previous.filter(x=>ant(b,x,c))):undefined}
}
export type Insight=ReturnType<typeof inspect>
export function resolve(b:Book,e:Entry,status:string,note:string,choice:string,title:string){
 if(!b.entries.includes(e)||e.adjustment?.reason!=='Desconocido'||find(b,e.account).owner)throw Error('Vuelve a abrir la diferencia.')
 const delta=e.kind==='Gasto'?-e.cents:e.cents
 let next={...b,revision:b.revision+1}
 if(status==='Convertido'){
  if(!title.trim()||!choice||choice===e.category)throw Error('Indica el concepto y la categoría real.')
  const {adjustment,...row}=e
  next=update(b,e.id,{...row,category:choice,title:title.trim()})
 }else if(status==='Vinculado'){
  if(!b.entries.some(x=>x.id===choice&&!x.adjustment&&!x.review&&x.cents===e.cents&&(e.kind==='Gasto'?x.account===e.account&&x.kind!=='Ingreso':x.to===e.account||x.account===e.account&&x.kind==='Ingreso')))throw Error('Selecciona el movimiento que ya refleja esa diferencia.')
  next=update(b,e.id)
 }
 const record={id:e.id,date:e.date,account:e.account,delta,status,note:note.trim(),link:status==='Vinculado'?choice:''}
 return validate({...next,investigations:[...b.investigations??[],record]})
}
export function clues(b:Book,account:string,date:string,cents:number,id=''){
 const last=b.checks?.filter(x=>!x.group&&x.account===account&&x.date<date&&x.expected===x.observed).map(x=>x.date).sort().at(-1)
 const start=last??shift(date,-30)
 const rows=b.entries.filter(x=>x.id!==id&&!x.review&&x.date>=start&&x.date<=date&&x.account&&!find(b,x.account).owner)
 const same=rows.filter(x=>x.account===account||x.to===account)
 const exact=rows.filter(x=>x.cents===cents)
 const near=rows.filter(x=>x.cents!==cents&&Math.abs(x.cents-cents)<=Math.max(100,cents*.05))
 const matches:string[][]=[]
 const subset=same.filter(x=>x.cents<cents&&!x.adjustment&&x.kind==='Gasto').sort((a,z)=>z.date.localeCompare(a.date)).slice(0,35)
 for(const [i,x] of subset.entries())for(const [j,y] of subset.entries()){
  if(j<=i||matches.length>=3)continue
  const left=cents-x.cents-y.cents
  const z=subset.slice(j+1).find(t=>t.cents===left)
  if(!left||z)matches.push([x.id,y.id,...z?[z.id]:[]])
 }
 const due=calendar(b,start,date,date).filter(x=>['renew','pay'].includes(x.kind)&&Math.abs(x.cents-cents)<=Math.max(100,cents*.05))
 const weekly=same.filter(x=>x.date<date&&weekday(x.date)===weekday(date)&&x.kind==='Gasto'&&x.cents===cents)
 const duplicates=group(same,x=>[x.date,x.kind,x.cents,normal(x.title)].join('|'),()=>1).filter(x=>x[1]>1)
 return {start,exact,near,matches,due,weekly,duplicates,history:same.filter(x=>x.adjustment)}
}
export function patterns(b:Book,r:Span,s:Insight){
 const {expenses,all}=s
 const dates=new Set(expenses.map(x=>x.date))
 const incoming=new Set(all.filter(x=>x.income).map(x=>x.date))
 const after=amountOf(expenses.filter(x=>incoming.has(shift(x.date,-1))))
 let streak=0,best=0
 for(let d=r.start;d<=r.end;d=shift(d,1)){
  streak=dates.has(d)?0:streak+1
  best=Math.max(best,streak)
 }
 const school=group(expenses,x=>{
  const t=b.periods?.find(t=>t.school&&t.start<=x.date&&t.end>=x.date)
  if(b.calendarPlans?.some(p=>p.noSchool&&p.date<=x.date&&x.date<=p.end))return 'Vacaciones o suspensión'
  if(!t)return 'Sin periodo identificado'
  const a=scheduled(b,t,x.date)
  return (a.attended??a.attend)?'Con clases':'Sin clases'
 },x=>x.amount)
 const origins=b.entries.filter(e=>e.loan?.opening&&!owed(e.loan.opening)&&e.date>=r.start&&e.date<=r.end)
 const loans=origins.map(e=>({e,p:progress(b,e,r.end),name:find(b,e.person!).name}))
 const paid=loans.filter(x=>!x.p.remaining&&!x.p.waived&&x.p.payments.length)
 const delay=group(paid,x=>x.name,x=>days(x.e.date,x.p.payments[0]!.date)).map(([name,n])=>({name,avg:n/paid.filter(x=>x.name===name).length})).sort((a,z)=>z.avg-a.avg)
 // Approximate age of registered income consumed, oldest first.
 const queue:{amount:number,date:string}[]=[]
 let age=0,used=0,head=0
 for(const x of all){
  if(x.income){queue.push({amount:x.amount,date:x.date});continue}
  let rest=x.amount
  while(rest&&head<queue.length){
   const q=queue[head]!,take=Math.min(rest,q.amount)
   if(x.date>=r.start){age+=take*days(q.date,x.date);used+=take}
   rest-=take;q.amount-=take
   if(!q.amount)head++
  }
 }
 const repeats=group(expenses.filter(x=>x.e.title.trim()&&!x.e.renewal&&!x.e.loan&&!x.e.to),x=>normal(x.label),()=>1)
 .filter(x=>x[1]>=3).map(([key,count])=>{
  const rows=expenses.filter(x=>normal(x.label)===key&&!x.e.renewal&&!x.e.loan&&!x.e.to&&x.e.title.trim())
  const intervals=rows.slice(1).map((x,i)=>days(rows[i]!.date,x.date))
  return {x:rows.at(-1)!,count,regular:Math.min(...intervals)>=5&&Math.max(...intervals)-Math.min(...intervals)<=4}
 })
 return {after,best,school,delay,age:used?age/used:undefined,repeats,lent:group(loans,x=>x.name,x=>x.e.cents+x.p.added),
 weekdays:group(expenses,x=>week[weekday(x.date)]!,x=>x.amount),monthdays:group(expenses,x=>'Día '+x.date.slice(-2),x=>x.amount),
 accounts:group(expenses,x=>place(b,x.account),()=>1)}
}
