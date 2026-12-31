import {balances,enabled,find,own,validate,type Book,type Entry} from './ledger'
import {shift} from './budgets'

type Rate={income:number,travel:number}
export type Exception=Rate&{reason:string,attend:boolean}
type RecordDay={received?:string,spent?:string,attended?:boolean}
export type Term=Rate&{
 id:string,name:string,school:boolean,start:string,end:string,days:number[],rates:Record<string,Rate>,
 account:string,category:string,costCategory:string,funds:string[],mode:'same'|'fund'|'multi'|'none',
 capture:'confirm'|'quick'|'manual'|'auto',joint:boolean,pin:boolean,note:string,closed:boolean,
 source?:string,costSource?:string,exceptions:Record<string,Exception>,records:Record<string,RecordDay>
}
export const dates=(start:string,end:string)=>{
 const list:string[]=[]
 for(let d=start;d<=end;d=shift(d,1)){if(list.length>=732)throw Error('El periodo admite hasta dos años.');list.push(d)}
 return list
}
const weekday=(d:string)=>new Date(d+'T12:00Z').getUTCDay()
export function scheduled(b:Book,t:Term,d:string){
 const w=weekday(d),base=t.days.includes(w)?t.rates[w]??t:undefined
 const x=t.exceptions[d],off=t.school&&b.calendarPlans?.some(p=>p.noSchool&&p.date<=d&&d<=p.end)
 const r=t.records[d]??{}
 const rate=x??(off?undefined:base)
 const income=rate?.income??0,travel=t.mode==='none'?0:rate?.travel??0
 return {d,original:base?.income??0,income,travel,attend:x?.attend??!!rate,reason:x?.reason??(off?'Sin clases':''),
  dueIn:r.received?0:income,dueOut:r.spent?0:travel,...r}
}
export const schedule=(b:Book,t:Term)=>dates(t.start,t.end).map(d=>scheduled(b,t,d))
export const accounts=(t:Term)=>t.mode==='same'?[t.account]:t.funds
const validDate=(d:string)=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1900-01-01'&&d<='2199-12-31'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const money=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999
const rate=(x:Rate)=>x&&money(x.income)&&money(x.travel)
const dict=(o:unknown)=>!!o&&typeof o==='object'&&!Array.isArray(o)
const simple=(e:Entry)=>!e.loan&&!e.renewal&&!e.adjustment&&!e.review&&!e.parts&&!e.claim&&!e.terms&&!e.cardAction
export function checkTerms(b:Book){
 if(b.periods===undefined)return
 const fail=()=>{throw Error('Revisa fechas, cuentas, categorías y vínculos del periodo. Desvincula el movimiento antes de eliminarlo.')}
 if(!Array.isArray(b.periods))fail()
 const ids=new Set<string>(),used=new Set(b.calendarPlans?.map(p=>p.entry))
 for(const t of b.periods){
  if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id)||typeof t.name!=='string'||!t.name.trim()||typeof t.note!=='string'||
    !validDate(t.start)||!validDate(t.end)||t.end<t.start||!rate(t)||!Array.isArray(t.days)||!t.days.length||
    !t.days.every(w=>Number.isInteger(w)&&w>=0&&w<=6)||![t.pin,t.joint,t.closed,t.school].every(x=>typeof x==='boolean')||
    !['same','fund','multi','none'].includes(t.mode)||!['auto','confirm','quick','manual'].includes(t.capture)||
    !Array.isArray(t.funds)||new Set(t.funds).size!==t.funds.length||t.mode==='fund'&&t.funds.length!==1||t.mode==='multi'&&!t.funds.length||
    ![t.exceptions,t.records,t.rates].every(dict))fail()
  ids.add(t.id);dates(t.start,t.end)
  for(const id of [t.account,...t.funds]){const a=find(b,id);if(a.type!=='account'||!own(a))fail()}
  for(const [id,k] of [[t.category,'Ingreso'],[t.costCategory,'Gasto']] as const){
   if(k==='Gasto'&&t.mode==='none'&&!id)continue
   const a=find(b,id);if(a.type!=='category'||!['Ambos',k].includes(a.scope!))fail()
  }
  for(const [w,x] of Object.entries(t.rates))if(!/^[0-6]$/.test(w)||!rate(x))fail()
  for(const d of [...Object.keys(t.exceptions),...Object.keys(t.records)])if(!validDate(d)||d<t.start||d>t.end)fail()
  for(const x of Object.values(t.exceptions))if(!rate(x)||typeof x.attend!=='boolean'||typeof x.reason!=='string')fail()
  for(const [d,r] of Object.entries(t.records)){
   if(!dict(r)||r.attended!==undefined&&typeof r.attended!=='boolean')fail()
   for(const k of ['received','spent'] as const){
    const id=r[k];if(id===undefined)continue
    const e=b.entries.find(a=>a.id===id)
    if(!e||used.has(id)||!simple(e)||!own(find(b,e.account))||e.kind!==(k==='received'?'Ingreso':'Gasto')||
      e.date!==d&&(k==='spent'||e.date!==shift(d,-1)))fail()
    used.add(id)
   }
  }
 }
}
export function saveTerm(b:Book,t:Term){
 return validate({...b,revision:b.revision+1,periods:[...(b.periods??[]).filter(x=>x.id!==t.id),t]})
}
export function matches(b:Book,t:Term,d:string,income:boolean){
 const used=new Set([...(b.periods??[]).flatMap(p=>Object.values(p.records).flatMap(r=>[r.received,r.spent])),...(b.calendarPlans??[]).map(x=>x.entry)])
 return b.entries.filter(e=>!used.has(e.id)&&e.date===d&&simple(e)&&e.kind===(income?'Ingreso':'Gasto')&&
  e.category===(income?t.category:t.costCategory)&&own(find(b,e.account))&&(income||accounts(t).includes(e.account)))
}
export type Confirmation={date:string,received?:number|string,spent?:number|string,account?:string,early?:boolean,attended?:boolean}
export function confirmDays(b:Book,t:Term,rows:Confirmation[],now:string){
 if(t.closed)throw Error('Este periodo está cerrado.')
 const next=structuredClone(t),entries=b.entries.slice()
 for(const row of rows){
  const d=row.date,r=next.records[d]??={}
  if(row.attended!==undefined&&d<=now)r.attended=row.attended
  for(const k of ['received','spent'] as const){
   const value=row[k];if(value===undefined)continue
   const isIn=k==='received',date=isIn&&row.early?shift(d,-1):d
   if(date>now||r[k])throw Error('Revisa la fecha o el movimiento ya confirmado.')
   if(typeof value==='string'){
    if(!matches(b,t,date,isIn).some(x=>x.id===value))throw Error('El movimiento ya está vinculado o cambió.')
    r[k]=value;continue
   }
   const account=isIn?t.account:row.account??accounts(t)[0]!,category=isIn?t.category:t.costCategory
   if(!enabled(b,find(b,account))||!enabled(b,find(b,category))||!isIn&&!accounts(t).includes(account))throw Error('Revisa la cuenta y la categoría del periodo.')
   const id=crypto.randomUUID(),template=b.templates?.find(x=>x.id===(isIn?t.source:t.costSource))
   entries.unshift({id,date,account,category,kind:isIn?'Ingreso':'Gasto',cents:value,title:template?.title||find(b,category).name,note:t.name+(date!==d?' · Adelanto para '+d:'')})
   r[k]=id
  }
 }
 return saveTerm({...b,entries},next)
}
export function batch(b:Book,t:Term,days:string[],now:string){
 const rows:Confirmation[]=[]
 for(const d of days){
  const s=scheduled(b,t,d)
  if(d>now||!s.dueIn&&!s.dueOut)continue
  if(s.dueIn&&matches(b,t,d,true).length||s.dueOut&&matches(b,t,d,false).length||t.capture==='manual'||t.mode==='multi'&&s.dueOut)
    throw Error('Revisa '+d+' por separado para elegir la cuenta o vincular un movimiento.')
  rows.push({date:d,received:s.dueIn||undefined,spent:s.dueOut||undefined,attended:s.attend})
 }
 if(!rows.length)throw Error('Elige días pendientes.')
 return confirmDays(b,t,rows,now)
}
export function summary(b:Book,t:Term,now:string){
 const days=schedule(b,t),entries=new Map(b.entries.map(e=>[e.id,e]))
 let original=0,income=0,spent=0,remaining=0,lost=0,attended=0,left=0,elapsed=0
 const pending:string[]=[]
 for(const s of days){
  original+=s.original
  income+=entries.get(s.received??'')?.cents??0
  spent+=entries.get(s.spent??'')?.cents??0
  remaining+=s.dueOut
  if(s.d<=now){
   elapsed++
   if(s.attended)attended++
   if(s.dueIn||s.dueOut)pending.push(s.d)
   if(!s.received&&!s.income&&!s.attend)lost+=s.original
  }else if(s.attend)left++
 }
 const total=balances(b).balance,fund=t.funds.reduce((n,id)=>n+total[id]!,0)
 let rest=fund,covered=0,short=''
 for(const s of days)if(s.dueOut&&!short){if(rest<s.dueOut)short=s.d;else{covered++;rest-=s.dueOut}}
 const additions=b.entries.filter(e=>e.date>=t.start&&e.date<=now&&e.date<=t.end&&
  (e.kind==='Ingreso'&&t.funds.includes(e.account)||e.to&&t.funds.includes(e.to)&&!t.funds.includes(e.account)))
 return {original,income,spent,remaining,lost,attended,left,pending,elapsed,total:days.length,net:income-(t.mode==='same'?spent:0),
  weekly:Math.round(income*7/Math.max(7,elapsed)),fund,covered,short,additions}
}
