import {cashDelta,find,own,path,type Book,type Entry,type Item} from './ledger'
import {worth} from './netWorth'
import {facts,type Fact} from './statistics'
import {shift} from './budgets'
import {month,moveMonth} from './subscriptions'
import {onDay} from './cards'
import {calendar} from './calendar'
export type Span={start:string,end:string}
export type Basis='cash'|'use'|'wealth'
export const periods=['Día','Semana','Mes','Bimestre','Trimestre','Semestre','Año','Periodo escolar','Personalizado','Historial']
export const comparisons=['Periodo anterior','Año anterior','Media de 3 meses','Media de 6 meses','Otro intervalo','Semestre escolar anterior','Hoy']
export const months=[0,0,1,2,3,6,12]
const length=(r:Span)=>Math.round((Date.parse(r.end)-Date.parse(r.start))/86400000)+1
export function period(b:Book,i:number,d:string,monday=false):Span{
 if(i===1){
  const start=shift(d,-((new Date(d+'T12:00Z').getUTCDay()+(monday?6:0))%7))
  return {start,end:shift(start,6)}
 }
 const n=months[i]
 if(n){
  const start=moveMonth(d,-((+d.slice(5,7)-1)%n))+'-01'
  return {start,end:onDay(start,31,n-1)}
 }
 return {start:i===9?b.entries.reduce((a,x)=>x.date<a?x.date:a,d):d,end:d}
}
export function compareRanges(b:Book,r:Span,mode:number,now:string,other:Span):Span[]{
 const move=(d:string,n:number)=>onDay(d,+d.slice(-2),n)
 if(mode===1)return [{start:move(r.start,-12),end:move(r.end,-12)}]
 if(mode===2||mode===3)return Array.from({length:mode===2?3:6},(_,i)=>({start:moveMonth(r.start,-1-i)+'-01',end:onDay(r.start,31,-1-i)}))
 if(mode===4)return [other]
 if(mode===5){
  const x=b.periods?.filter(t=>t.school&&t.end<r.start).sort((a,z)=>z.end.localeCompare(a.end))[0]
  return x?[{start:x.start,end:x.end}]:[]
 }
 if(mode===6)return [{start:shift(now,1-length(r)),end:now}]
 const end=shift(r.start,-1)
 if(r.start.endsWith('-01')&&r.end===onDay(r.end,31)){
  const n=(+r.end.slice(0,4)- +r.start.slice(0,4))*12+(+r.end.slice(5,7)- +r.start.slice(5,7))+1
  return [{start:moveMonth(r.start,-n)+'-01',end}]
 }
 return [{start:shift(r.start,-length(r)),end}]
}
export const asOf=(b:Book,date:string):Book=>({...b,entries:b.entries.filter(x=>x.date<=date)})
export function flowFacts(b:Book):Fact[]{
 const rows:Fact[]=[]
 for(const e of b.entries){
  if(!e.account||e.review||e.adjustment||e.cardAction==='adjustment'||[e.account,e.to].some(id=>id&&find(b,id).owner))continue
  const delta=cashDelta(b,e)
  if(!delta)continue
  const category=e.loan?'loanCash':e.to?'cardCash':'cat:'+e.category
  const cat=category.startsWith('cat:')?find(b,e.category):undefined
  rows.push({id:e.id,account:own(find(b,e.account))?e.account:e.to!,date:e.date,tagIds:e.tagIds,amount:Math.abs(delta),income:delta>0,category,parent:cat?.parent?'cat:'+cat.parent:category,label:e.title||(cat?path(b,cat):e.loan?'Préstamo':'Crédito')})
 }
 return rows
}
export function accountChange(e:Entry,id:string){
 return e.to===id?e.cents:e.account===id?(e.kind==='Ingreso'?e.cents:-e.cents-(e.terms?.fee??0)):0
}
export const inRange=(d:string,r:Span)=>d>=r.start&&d<=r.end
export const total=(rows:Fact[],income:boolean)=>rows.reduce((s,x)=>s+(x.income===income?x.amount:0),0)
export const yields=(b:Book)=>b.items.filter(x=>x.type==='category'&&/^rendimientos?$/i.test(x.name.trim())).map(x=>'cat:'+x.id)
export function overview(b:Book,r:Span,travel:string[],weight:number){
 const cut=asOf(b,r.end),w=worth(cut),opening=worth(asOf(b,shift(r.start,-1)))
 const use=facts(cut).filter(x=>inRange(x.date,r)),cash=flowFacts(cut).filter(x=>inRange(x.date,r))
 const entries=cut.entries.filter(x=>x.date>=r.start)
 const ids=new Set(entries.filter(e=>e.renewal).map(e=>e.id)),yieldIds=yields(b)
 const services=use.filter(x=>ids.has(x.id)&&!x.income),earned=use.filter(x=>x.income&&(yieldIds.includes(x.category)||yieldIds.includes(x.parent)))
 const accounts=cut.items.filter(a=>a.type==='account')
 const ownAccounts=accounts.filter(own),transport=ownAccounts.filter(a=>travel.includes(a.id))
 const saving=ownAccounts.filter(a=>a.nature==='Ahorro'||a.parent&&find(b,a.parent).nature==='Ahorro')
 const sum=(list:Item[])=>list.reduce((s,a)=>s+w.balance[a.id]!,0)
 const due=calendar(cut,month(r.end)+'-01',onDay(r.end,31),r.end,true).filter(x=>x.kind==='pay'||x.kind==='renew')
 const pending=due.reduce((s,x)=>s+x.cents,0)
 const credit=accounts.filter(a=>a.card&&a.card.status==='Activa'&&a.card.since<=r.end&&!a.archived)
 const capacity=(a:Item)=>Math.max(0,a.card!.limit+Math.min(0,w.balance[a.id]!))
 const values={
  money:w.total,available:w.available,reserved:w.saved,travel:sum(transport),saving:sum(saving),custody:w.custody,collect:w.receivable,owe:w.debts,
  net:w.net,weighted:w.net-w.receivable+Math.round(w.receivable*weight/100),conservative:w.net-w.receivable,
  services:total(services,false),earned:total(earned,true),credit:credit.reduce((s,a)=>s+capacity(a),0),pending,free:w.available-pending,
  income:total(cash,true),expense:total(cash,false),gained:total(use,true),consumed:total(use,false),change:w.net-opening.net
 }
 return {values,w,opening,accounts,ownAccounts,transport,saving,services,earned,credit,capacity,due,cash,use,entries,cut,r}
}
export type Stats=ReturnType<typeof overview>
export type Metric=keyof Stats['values']
export function difference(n:number,base:number){
 const delta=n-base
 return {delta,percent:base?100*delta/Math.abs(base):null}
}
