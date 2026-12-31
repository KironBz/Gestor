import {balances,cashDelta,find,own,path,type Book,type Entry} from './ledger'
import {worth} from './netWorth'
import {facts,categoryName,type Fact} from './statistics'
import {asOf,flowFacts,inRange,period,total,type Span} from './overviewStats'
import {onDay} from './cards'
import {month} from './subscriptions'
import {shift} from './budgets'
import {calendarCash} from './timeline'

export type Datum=Fact&{e:Entry}
export type Filters={accounts:string[],categories:string[],people:string[],kinds:string[]}
export const clearFilters=():Filters=>({accounts:[],categories:[],people:[],kinds:[]})
export const types=['Ingreso','Gasto','Transferencia','Préstamo','Abono','Suscripción']
export const units=['Automática','Hora','Día','Semana','Mes','Año']
export const scale=(i:number)=>[1,2,2,3,4,4,4,4,2,4][i]??2
export const kind=(e:Entry)=>e.renewal?'Suscripción':e.loan?e.loan.opening||e.loan.increase?'Préstamo':'Abono':e.kind
export const sign=(r:Fact)=>r.income?r.amount:-r.amount
export const amountOf=(list:Fact[])=>list.reduce((s,x)=>s+x.amount,0)
export const sums=(list:Fact[])=>[total(list,true),total(list,false),total(list,true)-total(list,false)]
export const nameOf=(b:Book,k:string)=>k==='loanCash'?'Préstamos y abonos':k==='cardCash'?'Tarjeta':categoryName(b,k)
export const place=(b:Book,id:string)=>id?path(b,find(b,id)):'Sin cuenta'
export type Point={label:string,values:number[],rows:Datum[],date?:string,key?:string,other?:boolean}
export function dataset(b:Book,use:boolean){
 const entries=new Map(b.entries.map(e=>[e.id,e]))
 const result:Datum[]=[]
 for(const x of use?facts(b):flowFacts(b)){
  const e=entries.get(x.id)!
  if(!use&&e.parts&&x.amount===e.cents){
   for(const p of e.parts){
    const cat=find(b,p.category)
    result.push({...x,label:p.title||x.label,category:'cat:'+p.category,parent:'cat:'+(cat.parent||p.category),amount:p.cents,e:{...e,parts:undefined,person:p.person}})
   }
  }else result.push({...x,e:e.parts?{...e,parts:undefined,person:undefined}:e})
 }
 return result
}
export function selected(b:Book,rows:Datum[],f:Filters){
 const ids=new Set(b.items.filter(a=>f.accounts.includes(a.id)||a.parent&&f.accounts.includes(a.parent)).map(a=>a.id))
 return rows.filter(x=>(!f.accounts.length||ids.has(x.account))&&
  (!f.categories.length||f.categories.includes(x.category)||f.categories.includes(x.parent))&&
  (!f.people.length||f.people.includes(x.e.person??'')||x.e.parts?.some(p=>p.person&&f.people.includes(p.person)))&&
  (!f.kinds.length||f.kinds.includes(kind(x.e))))
}
export function group<T>(list:T[],key:(x:T)=>string){
 const map=new Map<string,T[]>()
 for(const item of list){const k=key(item);if(!map.has(k))map.set(k,[]);map.get(k)!.push(item)}
 return [...map]
}
export function buckets(rows:Datum[],r:Span,unit:number,monday:boolean):Point[]{
 const output:Point[]=[]
 if(unit===1){
  for(let h=0;h<=24;h++){
   const part=rows.filter(x=>(x.e.time?+x.e.time.slice(0,2):24)===h)
   if(h<24||part.length)output.push({label:h===24?'Sin hora':h+' h',values:sums(part),rows:part})
  }
  return output
 }
 const sorted=[...rows].sort((a,z)=>a.date.localeCompare(z.date))
 let j=0
 for(let d=r.start;d<=r.end;){
  if(output.length>=1500)throw Error('Selecciona una escala más amplia para este intervalo.')
  const stop=unit===3?shift(d,6-((new Date(d+'T12:00Z').getUTCDay()+(monday?6:0))%7)):unit===4?onDay(d,31):unit===5?d.slice(0,4)+'-12-31':d
  const end=stop<r.end?stop:r.end
  const list:Datum[]=[]
  while(j<sorted.length&&sorted[j]!.date<=end)list.push(sorted[j++]!)
  const label=unit===5?d.slice(0,4):unit===4?month(d):unit===3?d.slice(5)+' – '+end.slice(5):d.slice(5)
  output.push({label,values:sums(list),rows:list,date:end})
  d=shift(end,1)
 }
 return output
}
export function categories(b:Book,rows:Datum[],parent:string,flat:boolean,threshold:number):Point[]{
 const data=parent?rows.filter(x=>x.parent===parent):rows
 const sum=amountOf(data),rest:Datum[]=[]
 const result:Point[]=[]
 for(const [key,part] of group(data,x=>parent||flat?x.category:x.parent)){
  const n=amountOf(part)
  if(n*100<sum*threshold){rest.push(...part);continue}
  result.push({key,label:parent===key?'Directo · '+nameOf(b,key):nameOf(b,key),values:[n],rows:part})
 }
 result.sort((a,z)=>z.values[0]!-a.values[0]!)
 if(rest.length)result.push({label:'Otros',other:true,rows:rest,values:[amountOf(rest)]})
 return result
}
export function heat(rows:Datum[],span:Span,indicator:number,now:string):Point[]{
 const map=new Map(group(rows,x=>x.date))
 const list:Point[]=[]
 for(let d=span.start;d<=span.end&&d<=now;d=shift(d,1)){
  const part=map.get(d)??[],values=sums(part)
  const subset=indicator===0||indicator===3?part.filter(x=>!x.income):indicator===1?part.filter(x=>x.income):part
  const n=[values[1]!,values[0]!,values[2]!,values[1]?0:1,amountOf(part)][indicator]!
  list.push({label:d,date:d,values:[n],rows:subset})
 }
 return list
}
export function waterfall(b:Book,rows:Datum[],start:string,by:number,whole:boolean):Point[]{
 let opening=whole?balances(asOf(b,shift(start,-1))).total:0
 const out:Point[]=[{label:whole?'Saldo inicial':'Inicio',values:[opening],rows:[]}]
 for(const [key,list] of group(rows,x=>by===0?kind(x.e):by===1?nameOf(b,x.parent):place(b,x.account))){
  const n=list.reduce((s,x)=>s+sign(x),0)
  opening+=n
  out.push({label:key,values:[n],rows:list})
 }
 if(whole){
  const actual=balances(b).total
  if(actual!==opening)out.push({label:'Ajustes y diferencias',values:[actual-opening],rows:[]})
  opening=actual
 }
 out.push({label:whole?'Saldo final':'Neto',values:[opening],rows})
 return out
}
export function balanceSeries(b:Book,points:Point[],keys:string[],travel:string[],weight:number,account:string){
 return points.map(x=>{
  const w=worth(asOf(b,x.date!))
  const values:Record<string,number>={Propio:w.total,Disponible:w.available,Reservado:w.saved,Ahorro:0,Patrimonio:w.net,Ponderado:w.net-w.receivable+Math.round(w.receivable*weight/100),Debo:w.debts,'Me deben':w.receivable,Transporte:0,Resguardos:w.custody,Cuenta:w.balance[account]??0}
  for(const a of b.items.filter(a=>a.type==='account'&&own(a))){
   if(a.nature==='Ahorro'||a.parent&&find(b,a.parent).nature==='Ahorro')values.Ahorro!+=w.balance[a.id]!
   if(travel.includes(a.id))values.Transporte!+=w.balance[a.id]!
  }
  return {...x,values:keys.map(k=>values[k]??0)}
 })
}
export function projected(b:Book,span:Span,now:string):Point[]{
 const days:Point[]=[]
 const future=[0,100].map(rate=>calendarCash(b,span.end,now,rate)?.days)
 const today=balances(asOf(b,now)).total
 const delta=new Map<string,number>()
 for(const e of b.entries)if(e.date>=span.start&&e.date<=now){
  const n=cashDelta(b,e)
  delta.set(e.date,(delta.get(e.date)??0)+n)
 }
 let balance=balances(asOf(b,shift(span.start,-1))).total
 for(let d=span.start;d<=span.end&&d<=now;d=shift(d,1)){
  balance+=delta.get(d)??0
  days.push({label:d,date:d,values:[balance,d===now?today:NaN,d===now?today:NaN],rows:[]})
 }
 future[0]?.forEach((x,i)=>{
  if(x.date>now&&x.date>=span.start)days.push({label:x.date,date:x.date,values:[NaN,x.close,future[1]![i]!.close],rows:[]})
 })
 return days
}
