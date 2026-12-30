import {find,type Book} from './ledger'
import {chain,month,moveMonth,periods,receipt,income,suggested,price,type Service} from './subscriptions'
import {shift} from './budgets'
import {onDay} from './cards'
import {portions} from './serviceShares'
export type Notice={date:string,service:Service,due:string,label:string}
export const cancellationDays=[7,3,0]
export const activeSeries=(b:Book)=>(b.subscriptions||[]).filter(s=>!s.until&&!income(s))
export function pendingDates(b:Book,from:string,to:string){
  const rows:{s:Service,date:string,cents:number}[]=[]
  for(const s of b.subscriptions||[]){
    for(let m=month(from);m<=month(to);m=moveMonth(m,1)){
      for(const {date,period} of periods(s,m)){
        if(date<from||date>to||s.skips.includes(period)||receipt(b,s,period))continue
        rows.push({s,date,cents:suggested(b,s,date)})
      }
      if(m===month(to))break
    }
  }
  return rows.sort((a,b)=>a.date.localeCompare(b.date))
}
export function notices(b:Book,from:string,to:string){
  const result:Notice[]=[]
  function push(s:Service,date:string,due:string,label:string){
    if(date>=from&&date<=to)result.push({date,service:s,due,label})
  }
  for(const {s,date} of pendingDates(b,from,shift(to,30))){
    const lead=s.noticeDays??3
    if(lead>=0)push(s,shift(date,-lead),date,income(s)?'Ingreso previsto':'Próximo cobro')
  }
  for(const s of b.subscriptions||[]){
    if(s.until||s.state==='Cancelada'||s.state==='Finalizada'||s.state==='Pausada')continue
    if(s.cancel&&s.state==='Pendiente de cancelar'){
      for(const days of s.cancelDays??cancellationDays)push(s,shift(s.cancel,-days),s.cancel,'Cancelar servicio')
    }
    const lead=s.noticeDays??3
    if(lead<0)continue
    if(s.trial)push(s,shift(s.trial,-lead),s.trial,'Termina la prueba')
    for(const p of s.prices||[])if(!s.end||month(p.from)<=s.end)push(s,shift(p.from,-lead),p.from,'Cambio de precio')
  }
  return result.sort((a,b)=>a.date.localeCompare(b.date)||a.due.localeCompare(b.due))
}
export function currentNotices(b:Book,now:string){
  const map=new Map<string,Notice>()
  for(const n of notices(b,shift(now,-30),now)){
    if(n.due>=now)map.set(JSON.stringify([chain(n.service),n.label,n.due]),n)
  }
  return [...map.values()].sort((a,b)=>a.due.localeCompare(b.due))
}
export function annualRate(s:Service,n:number){
  return Math.round(s.days?n*365/s.days:n*12/s.every)
}
export function insights(b:Book,m:string,now:string){
  const asOf=onDay(m,31)
  const services=b.subscriptions||[]
  const index=new Map(services.map(s=>[s.id,s]))
  let registered=0,prior=0
  for(const e of b.entries){
    if(!e.renewal||e.date>now)continue
    const s=index.get(e.renewal.service)
    if(s&&!income(s))registered+=e.cents
  }
  const earliest=new Map<string,Service>()
  for(const s of services){
    const first=earliest.get(chain(s))
    if(!first||first.start>s.start)earliest.set(chain(s),s)
  }
  for(const s of earliest.values()){
    if(!s.since||s.since>=s.start||income(s))continue
    const until=s.start>now?shift(now,1):s.start
    if(until<=s.since)continue
    const distance=(Date.parse(until)-Date.parse(s.since))/86400000
    const months=(+until.slice(0,4)-Number(s.since.slice(0,4)))*12+Number(until.slice(5,7))-Number(s.since.slice(5,7))
    prior+=Math.max(0,s.days?Math.floor(distance/s.days):Math.floor(months/s.every))*s.cents
  }
  const upcoming=pendingDates(b,shift(now,1),shift(now,365))
  const summary=services.filter(s=>!income(s)&&s.start<=asOf&&(!s.until||s.until>asOf)&&(!s.end||s.end>=m)&&
    !['Pausada','Cancelada','Finalizada'].includes(s.state||'')&&(!s.trial||s.trial<asOf)).map(s=>{
      const cents=s.mode&&s.mode!=='Fijo'?suggested(b,s,asOf):price(s,asOf)
      const part=portions(b,s,cents)
      const personal=s.sharing?.mode==='owed'?cents:find(b,s.account).card?part.weighted:part.mine
      return {s,annual:annualRate(s,cents),personal:annualRate(s,personal),
        future:upcoming.filter(r=>chain(r.s)===chain(s)).reduce((sum,r)=>sum+r.cents,0)}
    })
  return {registered,prior,summary}
}
