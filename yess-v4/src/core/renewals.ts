import {amount,today,type Book} from './ledger'
import {actions,chain,income,month,moveMonth,periods,receipt,register,suggested,type Service} from './subscriptions'

export type Due={service:Service,period:string,date:string}
export type Payment=Due & {paid:string,price:string}
export function timeline(b:Book,series:string,through:string){
  const rows:Due[]=[]
  for(const service of b.subscriptions||[]){
    if(chain(service)!==series)continue
    const last=service.end&&service.end<month(through)?service.end:month(through)
    for(let m=month(service.start);m<=last;m=moveMonth(m,1)){
      for(const slot of periods(service,m))if(slot.date<=through)rows.push({...slot,service})
      if(m===last)break
    }
  }
  return rows.sort((a,b)=>a.date.localeCompare(b.date))
}
export function pending(b:Book,row:Due){
  return !row.service.skips.includes(row.period)&&!receipt(b,row.service,row.period)
}
export function coincidence(b:Book,s:Service,date:string,cents:number){
  return b.entries.some(e=>!e.renewal&&e.kind===(income(s)?'Ingreso':'Gasto')&&e.account===s.account&&e.date===date&&e.cents===cents)
}
// Apply all rows to a private candidate. Only the final book reaches persistence.
export function payTogether(b:Book,rows:Payment[]){
  if(!rows.length)throw Error('Elige al menos un periodo.')
  let next=b
  for(const row of rows){
    const s=next.subscriptions?.find(x=>x.id===row.service.id)
    if(!s||!pending(next,{...row,service:s}))throw Error('Un periodo ya se resolvió. Revisa el historial.')
    if(coincidence(b,s,row.paid,amount(row.price)))throw Error('Existe un movimiento similar. Revisa ese periodo individualmente para vincularlo.')
    next=register(next,s,row.period,row.paid,row.price,s.account,s.person)
  }
  return {...next,revision:b.revision+1}
}
export function manualReview(b:Book,s:Service,period:string){
  if(s.action!==actions[2]||s.holds?.includes(period))return b
  return {...b,subscriptions:b.subscriptions!.map(x=>x.id===s.id?{...x,holds:[...x.holds||[],period]}:x)}
}
export function automatic(b:Book,authorized:(id:string)=>boolean,now=today()){
  let next=b,count=0,review=0
  for(const s of b.subscriptions||[]){
    if(s.action!==actions[2]||!authorized(s.id)||!s.autoFrom||s.until||s.mode&&s.mode!=='Fijo')continue
    const first=month(s.autoFrom>s.start?s.autoFrom:s.start)
    for(let m=first;m<=month(now);m=moveMonth(m,1)){
      for(const slot of periods(s,m)){
        if(slot.date<s.autoFrom||slot.date>now||s.holds?.includes(slot.period)||!pending(next,{service:s,...slot}))continue
        const n=suggested(next,s,slot.date)
        if(coincidence(next,s,slot.date,n)||count>=60){review++;continue}
        try{
          next=register(next,s,slot.period,slot.date,(n/100).toFixed(2),s.account,s.person)
          count++
        }catch{review++}
      }
      if(m===month(now))break
    }
  }
  return {book:count?{...next,revision:b.revision+1}:b,count,review}
}
