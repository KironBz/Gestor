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
  annualDate?:string
  drawFee?:{unit:'fixed'|'percent',value:number}
  status:'Activa'|'Bloqueada'|'Cancelada'
  advances?:boolean
  confirmed?:Record<string,number>
  minimums:Record<string,number>
}
export interface Terms { count:number, fee:number, from:string, commission?:number }
export function drawCommission(c:Card,cents:number){
  const rule=c.drawFee
  if(!rule)return 0
  // El porcentaje se guarda en centésimas. Redondear una sola vez a centavos.
  return rule.unit==='fixed'?rule.value:Number((BigInt(cents)*BigInt(rule.value)+5000n)/10000n)
}
export interface Slice {part?:number,id:string,cut:string,due:string,amount:number,left:number,index:number,count:number}
export function cards(b:Book){return b.items.filter(x=>x.card)}
export function related(b:Book,e:Entry){
  const id=e.account&&find(b,e.account).card?e.account:e.to||e.account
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
export type CardAction='payment'|'billed'|'advance'|'deposit'|'refund'|'cashback'|'adjustment'
export type Allocation={slice:Slice,cents:number,offset:number,phase:'Vencido'|'Facturado'|'En curso'|'Adelanto'|'Saldo a favor'}
export type CardRecord={entry:Entry,parts:Allocation[],surplus:number,applied:Allocation[]}
export function statement(b:Book,a:Item,date:string){
  const c=a.card!,cut=lastCut(c,date),next=onDay(cut,c.cut,1)
  const events=b.entries.filter(e=>(e.account===a.id||e.to===a.id)&&e.date<=date).reverse()
  const charge=(e:Entry)=>e.account===a.id&&e.kind!=='Ingreso'
  events.sort((x,y)=>x.date.localeCompare(y.date)||Number(charge(y))-Number(charge(x)))
  const slices:Slice[]=[]
  const history=new Map<string,CardRecord>()
  const pending:{from:string,left:number,record?:CardRecord}[]=[]
  let credits=Math.max(0,a.initial!),after=0,paid=0
  if(credits)pending.push({from:c.since,left:credits})
  if(a.initial!<0&&c.since<=date)slices.push(...installments(c,'',c.since,-a.initial!,1))
  let dirty=false
  function sort(){if(dirty){slices.sort((x,y)=>x.cut.localeCompare(y.cut));dirty=false}}
  // Un saldo a favor se cruza al facturar, sin liquidar por anticipado todo el plan.
  function carry(until:string){
    if(!credits)return
    sort()
    for(const x of slices){
      if(x.cut>until||!credits)break
      while(x.left&&pending.length){
        const item=pending[0]!
        if(item.from>until)return
        const used=Math.min(x.left,item.left)
        item.record?.applied.push({slice:x,cents:used,offset:x.amount-x.left,phase:'Saldo a favor'})
        x.left-=used;credits-=used;item.left-=used
        if(!item.left)pending.shift()
      }
    }
  }
  for(const e of events){
    if(charge(e)){
      const terms=e.terms&&e.terms.from<=date?e.terms:undefined
      slices.push(...dividePlan({...e,terms},installments(c,e.id,terms?.from||e.date,e.cents+(terms?.fee||0),terms?.count||1)))
      dirty=true
      if(e.date>cut)after+=e.cents+(terms?.commission??0)
      continue
    }
    sort()
    const closed=lastCut(c,e.date),open=closed===e.date?closed:onDay(closed,c.cut,1)
    carry(closed)
    const mode=e.cardAction??(e.to?'payment':'cashback'),parts:Allocation[]=[]
    let left=e.cents
    for(const x of slices){
      if(!left||mode==='deposit')break
      if(!x.left||x.cut>(mode==='billed'?closed:mode==='advance'?'9999-12-31':open))continue
      const cents=Math.min(x.left,left)
      const phase=x.due<e.date?'Vencido':x.cut<=closed?'Facturado':x.cut<=open?'En curso':'Adelanto'
      parts.push({slice:x,cents,offset:x.amount-x.left,phase})
      if(e.to&&e.date>cut&&x.cut<=cut)paid+=cents
      x.left-=cents;left-=cents
    }
    credits+=left
    const record={entry:e,parts,surplus:left,applied:[]}
    if(left)pending.push({from:onDay(closed,c.cut,1),left,record})
    history.set(e.id,record)
  }
  sort()
  carry(cut)
  let debt=0,billed=0,overdue=0,current=0
  for(const x of slices){
    debt+=x.left
    if(x.cut<=cut)billed+=x.left
    if(x.due<date)overdue+=x.left
    if(x.cut===next)current+=x.left
  }
  const min=c.minimums[cut],net=Math.max(0,debt-credits)
  return {slices,cut,next,due:dueDate(c,cut),debt,net,billed,after,credits,overdue,current,future:debt-billed-current,history,
    available:Math.max(0,c.limit-net),minimum:min===undefined?undefined:Math.min(billed,Math.max(0,min-paid))}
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
function monthlyReduction(b:Book,a:Item,state:ReturnType<typeof statement>,m:string){
  const {slices,history}=state
  if(!slices.length||!b.entries.some(e=>e.account===a.id&&(e.claim||e.parts)))return 0
  const ranges=exposure(b,slices,onDay(m,31))
  const spans=new Map<Slice,Allocation[]>()
  for(const {entry,parts} of history.values())if(entry.to&&month(entry.date)===m){
    for(const part of parts){
      const group=spans.get(part.slice)??[]
      group.push(part);spans.set(part.slice,group)
    }
  }
  let discount=0
  slices.forEach((s,i)=>{
    const r=ranges[i]!
    let eligible=0
    function add(lo:number,hi:number){
      eligible+=Math.max(0,Math.min(hi,r.end)-Math.max(lo,r.start))
    }
    for(const part of spans.get(s)??[])add(part.offset,part.offset+part.cents)
    if(month(s.due)===m)add(s.amount-s.left,s.amount)
    discount+=eligible-Math.round(eligible*r.weight/100)
  })
  return discount
}
// Only forecast a configured fee until the matching charge exists in the ledger.
export function annualFees(b:Book,m:string){
 let total=0
 for(const a of cards(b)){
  const c=a.card!
  if(!c.annual||!c.annualDate||c.status==='Cancelada')continue
  for(const year of [Number(m.slice(0,4))-1,Number(m.slice(0,4))]){
   const date=onDay(year+c.annualDate.slice(4,7),Number(c.annualDate.slice(8)))
   if(date<c.annualDate)continue
   if(month(installments(c,a.id,date,c.annual,1)[0]!.due)!==m)continue
   if(b.entries.some(e=>e.kind==='Gasto'&&e.account===a.id&&month(e.date)===month(date)&&/anualidad/i.test(e.title)))continue
   total+=c.annual
  }
 }
 return total
}
export function cardMonth(b:Book,m:string){
  let paid=0,due=0,debt=0,fees=0,discount=0
  for(const a of cards(b)){
    const s=statement(b,a,onDay(m,31))
    debt+=s.net
    discount+=monthlyReduction(b,a,s,m)
    for(const x of s.slices)if(month(x.due)===m)due+=x.left
    for(const e of b.entries){
      if(e.to===a.id&&e.cardAction!=='deposit'&&month(e.date)===m)paid+=e.cents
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
    assert(c.advances===undefined||typeof c.advances==='boolean','Revisa la autorización de adelantos.')
    if(c.confirmed!==undefined)assert(c.confirmed&&typeof c.confirmed==='object'&&!Array.isArray(c.confirmed)&&Object.entries(c.confirmed).every(([d,v])=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&onDay(d,Number(d.slice(-2)))===d&&valid(v)),'Revisa el corte confirmado.')
    if(c.drawFee!==undefined)assert(c.drawFee&&['fixed','percent'].includes(c.drawFee.unit)&&valid(c.drawFee.value)&&(c.drawFee.unit!=='percent'||c.drawFee.value<=10000),'Revisa la comisión de disposición.')
    assert(valid(c.limit)&&c.limit>0,'Ingresa una línea de crédito positiva.')
    assert([c.cut,c.pay].every(n=>Number.isInteger(n)&&n>=1&&n<=31),'Corte y pago deben estar entre 1 y 31.')
    assert(!c.digits||/^\d{4}$/.test(c.digits),'Usa solo los últimos cuatro dígitos.')
    if(c.annualDate!==undefined)assert(/^\d{4}-\d\d-\d\d$/.test(c.annualDate)&&Number.isFinite(Date.parse(c.annualDate))&&new Date(c.annualDate).toISOString().slice(0,10)===c.annualDate,'Revisa la fecha de anualidad.')
    assert((c.rate===undefined||Number.isFinite(c.rate)&&c.rate>=0)&&(c.annual===undefined||valid(c.annual)),'Revisa tasa y anualidad.')
    for(const e of b.entries){
      if(e.to===a.id)assert(e.kind==='Transferencia'&&own(find(b,e.account)),'El pago requiere una cuenta propia.')
      if(e.account===a.id)assert(!e.loan&&(!e.to||!e.cardAction&&find(b,e.to).nature!=='Crédito'),'Una disposición no puede pagar otra tarjeta.')
    }
    const s=statement(b,a,'9998-12-31')
    assert(s.net<=c.limit,'La operación supera la línea de crédito.')
    assert(!s.net||c.status!=='Cancelada','Liquida la tarjeta antes de cancelarla.')
  }
  for(const e of b.entries)if(e.cardAction!==undefined){
    assert(related(b,e)&&(e.to&&e.kind==='Transferencia'?['payment','billed','advance','deposit']:e.kind==='Ingreso'?['cashback','refund','adjustment']:[]).includes(e.cardAction),'Tipo de abono incompatible.')
  }
  for(const e of b.entries)if(e.terms){
    const t=e.terms
    const draw=e.kind==='Transferencia'&&!!e.to
    if(t.commission!==undefined)assert(draw&&valid(t.commission)&&t.commission<=t.fee,'Comisión de disposición inválida.')
    assert((draw||e.kind==='Gasto')&&find(b,e.account).card&&t.from>=e.date&&valid(t.fee)&&
      Number.isInteger(t.count)&&((draw&&t.count===1&&t.fee>0&&t.fee===t.commission&&t.from===e.date)||t.count>=2&&t.count<=Math.min(120,e.cents)),'Revisa las mensualidades (2 a 120) y el importe.')
  }
}
