import {type Book} from './ledger'
import {worth} from './netWorth'
import {monthly,owed,progress} from './loans'
import {annualFees,onDay,statement} from './cards'
import {facts} from './statistics'
import {month,moveMonth,plannedMonth} from './subscriptions'
import {calendar} from './calendar'

export const controls={
  funds:'Saldos y dinero ajeno',net:'Patrimonio neto',loans:'Préstamos y abonos',
  cards:'Tarjetas y cuotas',flow:'Flujo propio del mes',charts:'Ingresos y gastos del mes',
  obligations:'Compromisos del mes'
}
export type Control=keyof typeof controls
const exact=(n:number,v:bigint)=>Number.isSafeInteger(n)&&BigInt(n)===v

// Independent cent ledger. No rounding, account grouping or display preferences.
export function mathAudit(b:Book,m:string){
  if(!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(m)||m>'9998-12')throw Error('Elige un mes válido.')
  const invalid=new Set<Control>()
  const check=(k:Control,ok:boolean)=>{if(!ok)invalid.add(k)}
  const w=worth(b),period=monthly(b,m)
  const accounts=b.items.filter(a=>a.type==='account')
  const wallets=new Set(accounts.filter(a=>!a.owner&&a.nature!=='Crédito').map(a=>a.id))
  const ledger=new Map(accounts.map(a=>[a.id,BigInt(a.initial!)]))
  const loans=new Map<string,bigint>()
  const creditIds=new Set(accounts.filter(a=>a.nature==='Crédito').map(a=>a.id))
  let flow=0n,income=0n,expense=0n,paid=0n,pending=0n,regular=0n
  for(const e of b.entries){
    if(e.loan&&!e.loan.opening){
      if(e.loan.shares){
        for(const p of e.loan.shares)loans.set(p.id,(loans.get(p.id)??0n)+BigInt(p.cents))
      }else{
      const id=e.loan.id
      loans.set(id,(loans.get(id)??0n)+BigInt(e.loan.increase?-e.cents:e.cents)-BigInt(e.loan.extra??0))
      }
    }
    if(!e.account)continue
    const amount=BigInt(e.cents),delta=e.kind==='Ingreso'?amount:-amount-BigInt(e.terms?.fee??0)
    ledger.set(e.account,ledger.get(e.account)!+delta)
    if(e.to)ledger.set(e.to,ledger.get(e.to)!+amount)
    if(month(e.date)===m){
      if(wallets.has(e.account)){
        flow+=delta
        if(e.to&&creditIds.has(e.to)&&e.cardAction!=='deposit'||e.loan&&!e.loan.opening&&!e.loan.increase&&e.kind==='Gasto')paid+=amount
        if(e.renewal&&e.kind==="Gasto")regular+=e.parts?e.parts.reduce((n,p)=>n+(p.person?0n:BigInt(p.cents)),0n):amount
      }
      if(e.to&&wallets.has(e.to))flow+=amount
    }
  }
  let cash=0n,saved=0n,held=0n,bank=0n,surplus=0n,due=0n,claims=0n
  for(const a of accounts){
    const n=ledger.get(a.id)!
    check('funds',exact(w.balance[a.id]!,n))
    if(a.owner)held+=n
    else if(a.nature==='Crédito'){
      if(n<0n)bank-=n
      else surplus+=n
      if(a.card){
        const s=statement(b,a,'9998-12-31')
        const pending=s.slices.reduce((v,x)=>v+BigInt(x.left),0n)
        check('cards',s.slices.every(x=>x.left>=0&&x.left<=x.amount)&&exact(s.debt,pending)&&BigInt(s.credits)-pending===n)
      }
    }else if(a.reserved)saved+=n
    else cash+=n
  }
  for(const e of b.entries)if(e.loan?.opening){
    const l=e.loan.opening,p=progress(b,e)
    const remaining=BigInt(l.final)-(loans.get(e.id)??0n)
    check('loans',exact(p.remaining,remaining)&&BigInt(p.capital)+BigInt(p.fees)===remaining&&
      p.dues.every(d=>d.remaining>=0&&d.applied+d.forgiven+d.remaining===d.cents))
    if(owed(l))due+=remaining
    else claims+=remaining
  }
  for(const f of facts(b))if(month(f.date)===m){
    if(f.income)income+=BigInt(f.amount)
    else expense+=BigInt(f.amount)
  }
  check('funds',exact(w.available,cash)&&exact(w.saved,saved)&&exact(w.total,cash+saved)&&exact(w.custody,held))
  check('net',exact(w.receivable,claims)&&exact(w.debts,due+bank)&&exact(w.net,cash+saved+claims+surplus-due-bank))
  check('flow',exact(period.flow,flow))
  check('charts',exact(period.income,income)&&exact(period.expense,expense))
  // Compare with the agenda at month end. A card renewal may come from either of
  // the two preceding periods. Once registered, only its bank due date counts.
  const close=onDay(m,31)
  const services=new Map(b.subscriptions?.map(s=>[s.id,s]))
  for(const r of calendar(b,moveMonth(m,-2)+'-01',close,close)){
    if(r.kind==='pay'&&month(r.date)===m)pending+=BigInt(r.cents)
    if(r.kind==='renew'&&plannedMonth(b,services.get(r.id)!,r.date)===m){
      const s=services.get(r.id)!
      const cfg=s.sharing
      const other=cfg&&!creditIds.has(s.account)&&(cfg.mode==='fixed'||cfg.mode==='percent')
        ?cfg.people.reduce((n,x)=>n+(cfg.mode==='fixed'?BigInt(x.value):(BigInt(x.value)*BigInt(r.cents)+5000n)/10000n),0n):0n
      regular+=BigInt(r.cents)-other
    }
  }
  for(const r of b.policy?.rules??[])if(r.start<=m&&(!r.end||m<=r.end))regular+=BigInt(r.cents)
  regular+=BigInt(annualFees(b,m))
  check('obligations',exact(period.paid,paid)&&exact(period.due,pending)&&exact(period.recurring,regular))
  const gross=paid+pending+regular
  check('obligations',exact(period.actual,gross)&&exact(period.total,gross-BigInt(period.discount))&&
    period.total>=0&&period.discount>=0&&period.discount<=period.actual)
  return {month:m,failed:[...invalid],period,w}
}
