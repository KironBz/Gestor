import {calendarCash} from './timeline'
import {monthly,policy} from './loans'
import {onDay} from './cards'
import {month} from './subscriptions'
import type {Book} from './ledger'

export type Trial={price:number,count:number,first:string}
export function liveForecast(b:Book,now:string,end:string,rate:number,trial?:Trial,collection=''){
 const valid=(d:string)=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
 if(!valid(end)||end<=now||![0,50,100].includes(rate))throw Error('Elige una fecha posterior a hoy.')
 if(collection&&(!valid(collection)||collection<=now||collection>end))throw Error('El cobro debe ocurrir después de hoy y dentro del periodo.')
 const fees=new Map<string,number>()
 let beyond=0
 if(trial){
  const {price,count,first}=trial
  if(!Number.isSafeInteger(price)||price<=0||!Number.isInteger(count)||count<1||count>120||price<count||!valid(first)||first<=now||first>end)
    throw Error('Revisa el total, el plazo de 1 a 120 meses y la fecha del primer pago dentro del periodo.')
  for(let i=0;i<count;i++){
   const d=onDay(first,+first.slice(-2),i),n=Math.floor(price/count)+(i<price%count?1:0)
   if(d>end)beyond+=n
   else fees.set(d,n)
  }
 }
 const result=calendarCash(b,end,now,rate,collection)
 if(!result)throw Error('Elige un periodo de hasta diez años.')
 const {days,undated}=result
 const opening=days[0]!.close,limit=policy(b).limit
 let cost=0
 const future=days.slice(1).map(d=>{
  const fee=fees.get(d.date)??0
  cost+=fee
  const flows=d.flows.slice()
  if(fee)flows.push({label:'Compra simulada',kind:'expense',cents:-fee})
  return {...d,flows,fee,base:d.close,close:d.close-cost}
 })
 const rows=[...new Set(future.map(d=>month(d.date)))].map(m=>{
  const list=future.filter(d=>month(d.date)===m)
  const flows=list.flatMap(d=>d.flows)
  const incoming=flows.reduce((v,x)=>v+Math.max(x.cents,0),0)
  const outgoing=flows.reduce((v,x)=>v-Math.min(x.cents,0),0)
  const fee=list.reduce((v,d)=>v+d.fee,0)
  const commitments=monthly(b,m).total+(trial&&trial.count>1?fee:0)
  return {m,list,incoming,outgoing,fee,commitments,close:list.at(-1)!.close,low:list.reduce((a,d)=>a.close<=d.close?a:d)}
 })
 const low=future.reduce((a,d)=>a.close<=d.close?a:d)
 const negative=future.find(d=>d.close<0)
 const close=future.at(-1)!.close
 const alternatives=[0,50,100].map(r=>({rate:r,close:r===rate?close:calendarCash(b,end,now,r,collection)!.days.at(-1)!.close-cost}))
 return {rows,opening,low,negative,close,limit,cost,beyond,undated,alternatives}
}
