import {cashDelta,enabled,find,own,validate,type Book,type Entry} from './ledger'

import {forecast,scheduleDate,moveMonth,plannedMonth} from './subscriptions'
import {annualFees,cardMonth,cardMonths,related} from './cards'
export const types=['Yo presté','Me prestaron','Pagué por alguien','Pagaron por mí','Compra financiada'] as const
export type LoanType=typeof types[number]
export type Due={date:string,cents:number}
export type Loan={purchase?:string,type:LoanType,final:number,plan:Due[],deadline?:string}
import {portion} from './multi'
export type Link={shares?:{id:string,cents:number,fee:number}[],bundle?:{id:string,label:string},increase?:boolean,refund?:number,waived?:boolean,id:string,opening?:Loan,fee:number,pair?:string,extra?:number}
export type Rule={name:string,cents:number,start:string,end?:string}
export type Policy={weight?:number,limit:number,mode:'Informativo'|'Preventivo'|'Restrictivo',rules:Rule[]}
export const policy=(b:Book):Policy=>b.policy??{limit:50000,mode:'Informativo',rules:[]}
const month=(d:string)=>d.slice(0,7)
export const owed=(l:Loan)=>l.type!=='Yo presté'&&l.type!=='Pagué por alguien'
export const financed=(l:Loan)=>l.type==='Pagaron por mí'||l.type==='Compra financiada'
const validDate=(d:string)=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
function check(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg)}
const money=(n:number)=>Number.isSafeInteger(n)&&n>0&&n<=999999999999
export function shift(date:string,n:number,frequency='Mensual'){
  const d=new Date(date+'T00:00:00Z')
  if(frequency==='Mensual'){
    const day=d.getUTCDate()
    d.setUTCMonth(d.getUTCMonth()+n,1)
    const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
    d.setUTCDate(Math.min(day,last))
  }else d.setUTCDate(d.getUTCDate()+n*(frequency==='Semanal'?7:15))
  return d.toISOString().slice(0,10)
}
export function schedule(total:number,count:number,date:string,freq:string,first=''){
  check(Number.isInteger(count)&&count>0&&count<=600&&total>=count,'Revisa el número de cuotas (1 a 600).')
  check(validDate(first||date),'Revisa la fecha inicial.')
  return Array.from({length:count},(_,i)=>({date:shift(first||date,i+(first?0:1),freq),cents:Math.floor(total/count)+(i<total%count?1:0)}))
}
export function progress(b:Book,start:Entry,until='9999-12-31'){
  const origin=start.loan!.opening!
  const events=b.entries.map(e=>e.date<=until?portion(e,start.id):undefined).filter((x):x is Entry=>!!x).sort((a,b)=>b.date.localeCompare(a.date))
  const payments=events.filter(e=>!e.loan!.increase)
  const added=events.reduce((n,e)=>n+(e.loan!.increase?e.cents:0),0)
  const loan=added?{...origin,final:origin.final+added,plan:origin.plan.map((d,i)=>i===origin.plan.length-1?{...d,cents:d.cents+added}:d)}:origin
  let paid=0,interest=0
  for(const e of payments){paid+=e.cents-(e.loan!.extra||0);interest+=e.loan!.fee-(e.loan!.extra||0)}
  const waived=payments.reduce((n,e)=>n+(e.loan!.waived?e.cents:0),0)
  let left=paid-waived,offset=0
  const dues=loan.plan.map(d=>{
    const applied=Math.min(left,d.cents)
    left-=applied
    offset+=d.cents
    const forgiven=Math.min(d.cents,Math.max(0,offset-(loan.final-waived)))
    return {...d,applied,forgiven,remaining:d.cents-applied-forgiven}
  })
  return {loan,events,added,payments,paid,waived,dues,remaining:loan.final-paid,fees:origin.final-start.cents-interest,capital:start.cents+added-paid+interest}
}
export function feeFor(s:ReturnType<typeof progress>,amount:number){
  if(!s.remaining)return 0
  return Number((BigInt(Math.min(amount,s.remaining))*BigInt(s.fees)+BigInt(Math.floor(s.remaining/2)))/BigInt(s.remaining))
}
export function validateLoans(b:Book){
  const p=policy(b)
  check(money(p.limit)&&['Informativo','Preventivo','Restrictivo'].includes(p.mode)&&Array.isArray(p.rules),'Revisa el límite.')
  for(const r of p.rules)check(r.name.trim()&&money(r.cents)&&validDate(r.start+'-01')&&(!r.end||validDate(r.end+'-01')&&r.end>=r.start),'Revisa los compromisos mensuales.')
  for(const e of b.entries){
    if(!e.loan)continue
    const {id,opening,fee,pair,extra=0}=e.loan
    const start=b.entries.find(x=>x.id===id)
    const l=start?.loan?.opening
    check(start&&l&&start.person&&start.person===e.person&&e.date>=start.date&&!e.to,'Revisa la persona y fecha del préstamo.')
    const {increase,refund,bundle,shares}=e.loan
    if(bundle!==undefined){
      const members=b.entries.filter(x=>x.loan?.bundle?.id===bundle.id)
      check(opening&&typeof bundle.id==='string'&&bundle.id&&typeof bundle.label==='string'&&bundle.label.trim()&&bundle.label.length<=60&&members.length>=2&&members.every(x=>x.person===e.person&&x.kind===e.kind&&x.loan!.bundle!.label===bundle.label),'Consolidado incompatible. Separa el grupo antes de cambiar de persona o eliminar un préstamo.')
    }
    if(shares!==undefined){
      check(!opening&&!pair&&!increase&&!refund&&!extra&&!e.loan.waived&&Array.isArray(shares)&&shares.length>=2&&shares[0]?.id===id&&new Set(shares.map(s=>s.id)).size===shares.length,'Reparto múltiple inválido.')
      let total=0,fees=0
      for(const part of shares){
        const source=b.entries.find(x=>x.id===part.id)
        check(source?.loan?.opening&&source.person===e.person&&source.kind===start.kind&&source.date<=e.date&&money(part.cents)&&Number.isSafeInteger(part.fee)&&part.fee>=0&&part.fee<=part.cents,'Préstamo incompatible con el reparto.')
        total+=part.cents;fees+=part.fee
      }
      check(total===e.cents&&fees===fee,'Las partes deben sumar el movimiento.')
    }
    if(increase!==undefined)check(increase===true&&!opening&&!pair&&!extra&&!fee&&!e.loan.waived&&!l.purchase&&['Yo presté','Me prestaron'].includes(l.type),'Ampliación incompatible.')
    if(refund!==undefined)check(money(refund)&&!opening&&!increase&&!pair&&!e.loan.waived&&!extra&&!owed(l),'Devolución incompatible.')
    check(e.kind===((opening||increase?owed(l):!owed(l))?'Ingreso':'Gasto'),'Sentido incorrecto.')
    if(e.loan.waived)check(!owed(l)&&!opening&&!pair&&!extra,'Condonación inválida.')
    const virtual=!!pair||!!e.loan.waived||!!opening&&(financed(l)||!!l.purchase)
    check(virtual?!e.account:!!e.account&&own(find(b,e.account)),'Usa una cuenta propia.')
    check(Number.isSafeInteger(fee)&&fee>=0&&fee<=e.cents&&Number.isSafeInteger(extra)&&extra>=0&&extra<=fee,'Revisa los intereses.')
    if(opening){
      check(id===e.id&&!fee&&!pair&&types.includes(l.type)&&money(l.final)&&l.final>=e.cents,'El total debe cubrir el monto original.')
      check(!l.deadline||!l.plan.length&&validDate(l.deadline)&&l.deadline>=e.date,'Revisa la fecha límite.')
      let prior=e.date,sum=0
      for(const d of l.plan){
        check(validDate(d.date)&&d.date>=prior&&money(d.cents),'Ordena las fechas y revisa las cuotas.')
        prior=d.date;sum+=d.cents
      }
      check(!l.plan.length||l.plan.length<=600&&sum===l.final,'Las cuotas deben sumar el monto final.')
      const s=progress(b,e)
      if(s.added){
        check(money(s.loan.final),'El total ampliado supera el máximo.')
        let available=0
        for(const d of [...new Set(s.events.map(x=>x.date))].sort()){
          for(const x of s.events)if(x.date===d)available+=x.loan!.increase?x.cents:-(x.cents-x.loan!.fee)
          check(available>=-start.cents,'Un abono supera el capital disponible en su fecha.')
        }
      }
      check(s.remaining>=0&&s.capital>=0&&s.fees>=0,'El abono excede el capital o los intereses pendientes.')
    }else if(pair){
      const other=b.entries.find(x=>x.id===pair)
      check(other?.loan?.pair===e.id&&other.person===e.person&&other.date===e.date&&other.kind!==e.kind&&other.cents===e.cents&&!extra,'Compensación incompatible.')
    }
  }
}
export function createLoan(b:Book,l:Loan,person:string,date:string,cents:number,account:string,title:string){
  const id=crypto.randomUUID()
  check(enabled(b,find(b,person))&&(financed(l)||enabled(b,find(b,account))),'Elige una persona y una cuenta activas.')
  const e:Entry={id,person,date,cents,account:financed(l)?'':account,title:title||l.type,category:'Financiamiento',note:'',
    kind:owed(l)?'Ingreso':'Gasto',loan:{id,opening:l,fee:0}}
  return validate({...b,entries:[e,...b.entries],revision:b.revision+1})
}
export function settle(b:Book,start:Entry,date:string,cents:number,account:string,fee:number,other?:Entry,extra=0){
  const s=progress(b,start)
  check(money(cents)&&cents-extra<=s.remaining&&(!extra||cents-extra===s.remaining&&!owed(s.loan)),'Revisa el saldo pendiente.')
  check(date>=start.date,'El pago no puede ser anterior al préstamo.')
  if(other)check(!s.payments.some(e=>e.date>date),'La compensación es anterior al último abono.')
  if(!other)check(enabled(b,find(b,account)),'Elige una cuenta activa.')
  const e:Entry={id:crypto.randomUUID(),person:start.person,date,cents,account:other?'':account,title:start.title,category:'Financiamiento',note:'',
    kind:owed(s.loan)?'Gasto':'Ingreso',loan:{id:start.id,fee:fee+extra,extra}}
  const entries=[e,...b.entries]
  if(other){
    const t=progress(b,other)
    check(!t.payments.some(x=>x.date>date)&&cents<=t.remaining,'Revisa la fecha y el saldo de la otra deuda.')
    const id=crypto.randomUUID()
    e.loan!.pair=id
    entries.unshift({...e,id,person:other.person,title:other.title,kind:owed(t.loan)?'Gasto':'Ingreso',loan:{id:other.id,fee:feeFor(t,cents),pair:e.id}})
  }
  return validate({...b,entries,revision:b.revision+1})
}
export function undo(b:Book,e:Entry){
  const origin=b.entries.find(x=>x.id===e.loan?.id)
  check(e.loan&&origin?.loan?.opening&&(progress(b,origin).events[0]??origin).id===e.id,'Deshaz primero el último abono.')
  check(!e.loan.bundle,'Separa el consolidado antes de eliminar el préstamo.')
  const purchase=e.loan.opening?.purchase
  check(!purchase||!b.entries.find(x=>x.id===purchase)?.parts,'Elimina la compra dividida desde Actividad.')
  return validate({...b,entries:b.entries.filter(x=>x.id!==e.id&&x.id!==e.loan!.pair&&x.id!==purchase),revision:b.revision+1})
}
export function spending(e:Entry){
  if(e.parts)return e.parts.reduce((n,p)=>n+(p.person?0:p.cents),0)
  if(e.cardAction==="refund"||e.cardAction==="adjustment"||e.adjustment||e.review||e.claim||e.loan?.waived)return 0
  if(!e.loan)return e.kind==='Transferencia'?0:e.cents
  if(e.loan.opening)return financed(e.loan.opening)?e.cents:0
  return e.loan.fee
}
export const economicKind=(e:Entry)=>e.loan?.opening&&financed(e.loan.opening)?'Gasto':e.kind
export function monthly(b:Book,m:string){
  let income=0,expense=0,flow=0,paid=0,due=0,received=0,returned=0,debt=0,credit=0,lent=0,recovered=0
  const card=cardMonth(b,m)
  paid+=card.paid
  due+=card.due
  expense+=card.fees
  debt+=card.debt
  // Legacy credit accounts have a balance but no cut or payment schedule.
  const simple=new Map(b.items.filter(a=>a.type==='account'&&a.nature==='Crédito'&&!a.card).map(a=>[a.id,a.initial!]))
  const rules=policy(b).rules.filter(r=>r.start<=m&&(!r.end||r.end>=m))
  const services=forecast(b,m)
  const recurring=rules.reduce((n,r)=>n+r.cents,services.total+annualFees(b,m))
  for(const e of b.entries){
    const period=month(e.date)
    if(period<=m&&simple.size){
      if(simple.has(e.account))simple.set(e.account,simple.get(e.account)!+(e.kind==='Ingreso'?e.cents:-e.cents))
      if(e.to&&simple.has(e.to)){
        simple.set(e.to,simple.get(e.to)!+e.cents)
        if(period===m&&own(find(b,e.account)))paid+=e.cents
      }
    }
    if(period===m)flow+=cashDelta(b,e)
    if(e.account&&find(b,e.account).owner)continue
    if(e.loan?.opening&&month(e.date)<=m){
      const s=progress(b,e,m+'-31')
      if(owed(s.loan)){
        debt+=s.remaining
        if(month(s.loan.deadline||'')===m)due+=s.remaining
        for(const d of s.dues)if(month(d.date)===m)due+=d.remaining
      }else credit+=s.remaining
    }
    if(month(e.date)!==m||e.to||e.review)continue
    if(economicKind(e)==='Ingreso')income+=spending(e)
    else expense+=spending(e)
    if(!e.account||related(b,e))continue
    if(e.loan&&e.kind==='Gasto'&&(e.loan.opening||e.loan.increase))lent+=e.cents
    if(e.loan&&e.kind==='Ingreso'&&!e.loan.opening&&!e.loan.increase)recovered+=e.cents-e.loan.fee
    if(e.loan&&e.kind==='Ingreso'&&(e.loan.opening||e.loan.increase))received+=e.cents
    if(e.loan&&e.kind==='Gasto'&&!e.loan.opening&&!e.loan.increase){paid+=e.cents;returned+=e.cents-e.loan.fee}
  }
  for(const net of simple.values())debt+=Math.max(0,-net)
  const actual=paid+due+recurring
  const discount=card.discount+services.discount
  return {income,expense,flow,paid,due,received,returned,debt,credit,lent,recovered,recurring,actual,discount,total:actual-discount}
}
// Solo se evalúan meses en los que aumenta el compromiso.
export function exceeds(before:Book,after:Book){
  const months=cardMonths(after)
  for(const e of after.entries){
    const l=e.loan?.opening
    if(l&&owed(l)){
      if(l.deadline)months.add(month(l.deadline))
      l.plan.forEach(d=>months.add(month(d.date)))
    }
  }
  for(const e of after.entries)if(e.loan&&!e.loan.opening&&e.kind==='Gasto')months.add(month(e.date))
  for(const s of after.subscriptions||[]){
    for(const change of s.prices||[])months.add(plannedMonth(after,s,change.from))
    for(let i=0;i<12;i+=s.every){
      const d=scheduleDate(s,moveMonth(s.start,i))
      if(d)months.add(plannedMonth(after,s,d))
    }
  }
  policy(after).rules.forEach(r=>months.add(r.start))
  return [...months].sort().find(m=>{
    const n=monthly(after,m).total
    return n>policy(after).limit&&n>monthly(before,m).total
  })
}
