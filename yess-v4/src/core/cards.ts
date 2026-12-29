import {dividePlan,myFee} from './split'
import {find,own,type Book,type Entry,type Item} from './ledger'

export interface Card {
  limit:number
  cut:number
  pay:number
  since:string
  issuer:string
  network:string
  digits:string
  rate?:number
  annual?:number
  status:'Activa'|'Bloqueada'|'Cancelada'
  minimums:Record<string,number>
}
export interface Terms { count:number, fee:number, from:string }
export interface Slice {part?:number,id:string,cut:string,due:string,amount:number,left:number,index:number,count:number}
export function cards(b:Book){return b.items.filter(x=>x.card)}
export function related(b:Book,e:Entry){
  const id=e.to||e.account
  return id?find(b,id).card:undefined
}
function assert(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg)}
const month=(d:string)=>d.slice(0,7)
const valid=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999

// Siempre recalculamos desde el día contractual para no arrastrar el ajuste de febrero.
export function onDay(date:string,day:number,offset=0){
  const d=new Date(month(date)+'-01T00:00:00Z')
  d.setUTCMonth(d.getUTCMonth()+offset+1,0)
  d.setUTCDate(Math.min(day,d.getUTCDate()))
  return d.toISOString().slice(0,10)
}
export function lastCut(c:Card,date:string){
  const cut=onDay(date,c.cut)
  return cut<=date?cut:onDay(date,c.cut,-1)
}
export function dueDate(c:Card,cut:string){
  return onDay(cut,c.pay,onDay(cut,c.pay)<=cut?1:0)
}
export function installments(c:Card,id:string,from:string,total:number,count:number){
  assert(Number.isInteger(count)&&count>=1&&count<=120,'Elige entre 1 y 120 mensualidades.')
  const offset=from>onDay(from,c.cut)?1:0
  return Array.from({length:count},(_,i):Slice=>{
    const cut=onDay(from,c.cut,offset+i)
    const amount=Math.floor(total/count)+(i<total%count?1:0)
    return {id,cut,due:dueDate(c,cut),amount,left:amount,index:i+1,count}
  })
}
export function statement(b:Book,a:Item,date:string){
  const c=a.card!,cut=lastCut(c,date),next=onDay(cut,c.cut,1)
  const events=b.entries.filter(e=>(e.account===a.id||e.to===a.id)&&e.date<=date).reverse()
  const slices:Slice[]=[]
  let credits=Math.max(0,a.initial!),after=0,paid=0
  if(a.initial!<0&&c.since<=date)slices.push(...installments(c,'',c.since,-a.initial!,1))
  events.sort((x,y)=>x.date.localeCompare(y.date))
  for(const e of events){
    if(e.kind==='Gasto'){
      const terms=e.terms&&e.terms.from<=date?e.terms:undefined
      slices.push(...dividePlan({...e,terms},installments(c,e.id,terms?.from||e.date,e.cents+(terms?.fee||0),terms?.count||1)))
      if(e.date>cut)after+=e.cents
    }else{
      credits+=e.cents
      if(e.to&&e.date>cut)paid+=e.cents
    }
  }
  slices.sort((x,y)=>x.due.localeCompare(y.due))
  let debt=0,billed=0,overdue=0
  for(const s of slices){
    const used=Math.min(s.amount,credits)
    s.left-=used
    credits-=used
    debt+=s.left
    if(s.cut<=cut)billed+=s.left
    if(s.due<date)overdue+=s.left
  }
  const min=c.minimums[cut]
  return {slices,cut,next,due:dueDate(c,cut),debt,billed,after,credits,overdue,
    available:Math.max(0,c.limit-debt),minimum:min===undefined?undefined:Math.min(billed,Math.max(0,min-paid))}
}
// Una cuota bancaria pesa menos solo en la parte que la persona aún debe.
// Los cobros cubren el inicio del plan y las condonaciones el final.
export function exposure(b:Book,slices:Slice[],until:string){
  const byId=new Map(b.entries.filter(e=>e.claim||e.parts).map(e=>[e.id,e]))
  const offsets=new Map<string,number>()
  return slices.map(s=>{
    const purchase=byId.get(s.id)
    const part=s.part===undefined?undefined:purchase?.parts?.[s.part]
    const claim=part?.claim??purchase?.claim
    if(!claim||!purchase)return {start:0,end:0,weight:100}
    const {id,weight}=claim
    let collected=0,waived=0
    for(const e of b.entries){
      if(e.loan?.shares){
        if(e.date<=until)collected+=e.loan.shares.find(s=>s.id===id)?.cents??0
        continue
      }
      if(e.loan?.id!==id||e.loan.opening||e.date>until)continue
      if(e.loan.waived)waived+=e.cents
      else collected+=e.cents-(e.loan.extra||0)
    }
    const offset=offsets.get(id)||0
    offsets.set(id,offset+s.amount)
    return {start:Math.max(0,collected-offset),end:Math.min(s.amount,(part?b.entries.find(x=>x.id===id)!.cents:purchase.cents+(purchase.terms?.fee||0))-waived-offset),weight}
  })
}
export function reduction(range:ReturnType<typeof exposure>[number],from:number,to:number){
  const eligible=Math.max(0,Math.min(to,range.end)-Math.max(from,range.start))
  return eligible-Math.round(eligible*range.weight/100)
}
function monthlyReduction(b:Book,a:Item,slices:Slice[],m:string){
  if(!slices.length||!b.entries.some(e=>e.account===a.id&&(e.claim||e.parts)))return 0
  const ranges=exposure(b,slices,onDay(m,31))
  // Reconstruye el orden de aplicación de los créditos igual que statement.
  const payments=b.entries.filter(e=>(e.to===a.id||e.account===a.id&&e.kind==='Ingreso')&&month(e.date)<=m)
    .reverse().sort((x,y)=>x.date.localeCompare(y.date))
  let cursor=Math.max(0,a.initial!),discount=0,base=0
  const spans=payments.map(e=>{
    const from=cursor
    cursor+=e.cents
    return {from,to:cursor,include:!!e.to&&month(e.date)===m}
  }).filter(x=>x.include)
  slices.forEach((s,i)=>{
    const r=ranges[i]!
    let eligible=0
    function add(lo:number,hi:number){
      eligible+=Math.max(0,Math.min(hi,r.end)-Math.max(lo,r.start))
    }
    for(const span of spans)add(span.from-base,span.to-base)
    if(month(s.due)===m)add(s.amount-s.left,s.amount)
    discount+=eligible-Math.round(eligible*r.weight/100)
    base+=s.amount
  })
  return discount
}
export function cardMonth(b:Book,m:string){
  let paid=0,due=0,debt=0,fees=0,discount=0
  for(const a of cards(b)){
    const s=statement(b,a,onDay(m,31))
    debt+=s.debt
    discount+=monthlyReduction(b,a,s.slices,m)
    for(const x of s.slices)if(month(x.due)===m)due+=x.left
    for(const e of b.entries){
      if(e.to===a.id&&month(e.date)===m)paid+=e.cents
      if(!e.claim&&e.account===a.id&&e.terms&&month(e.terms.from)===m)fees+=myFee(e)
    }
  }
  return {paid,due,debt,fees,discount}
}
export function cardMonths(b:Book){
  const months=new Set<string>()
  for(const a of cards(b)){
    for(const s of statement(b,a,'9998-12-31').slices)months.add(month(s.due))
    for(const e of b.entries)if(e.to===a.id)months.add(month(e.date))
  }
  return months
}
export function validateCards(b:Book){
  for(const a of cards(b)){
    const c=a.card!
    assert(a.type==='account'&&a.nature==='Crédito'&&!a.owner,'Revisa la cuenta de crédito.')
    assert(['Activa','Bloqueada','Cancelada'].includes(c.status)&&c.minimums&&Object.values(c.minimums).every(valid),'Revisa el estado y el pago mínimo.')
    assert(valid(c.limit)&&c.limit>0,'Ingresa una línea de crédito positiva.')
    assert([c.cut,c.pay].every(n=>Number.isInteger(n)&&n>=1&&n<=31),'Corte y pago deben estar entre 1 y 31.')
    assert(!c.digits||/^\d{4}$/.test(c.digits),'Usa solo los últimos cuatro dígitos.')
    assert((c.rate===undefined||Number.isFinite(c.rate)&&c.rate>=0)&&(c.annual===undefined||valid(c.annual)),'Revisa tasa y anualidad.')
    for(const e of b.entries){
      if(e.to===a.id)assert(e.kind==='Transferencia'&&own(find(b,e.account)),'El pago requiere una cuenta propia.')
      if(e.account===a.id)assert(!e.to&&!e.loan,'Usa una cuenta propia para pagar.')
    }
    const s=statement(b,a,'9998-12-31')
    assert(s.debt<=c.limit,'La operación supera la línea de crédito.')
    assert(!s.debt||c.status!=='Cancelada','Liquida la tarjeta antes de cancelarla.')
  }
  for(const e of b.entries)if(e.terms){
    const t=e.terms
    assert(e.kind==='Gasto'&&find(b,e.account).card&&t.from>=e.date&&valid(t.fee)&&
      Number.isInteger(t.count)&&t.count>=2&&t.count<=Math.min(120,e.cents),'Revisa las mensualidades (2 a 120) y el importe.')
  }
}
