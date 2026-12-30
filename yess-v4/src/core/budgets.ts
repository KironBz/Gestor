import {balances,enabled,find,own,validate,type Book,type Item} from './ledger'

// Compatibilidad de lectura con los planes de Alpha 7. La agrupación actual vive en Item.envelope.
export type Plan={id:string,bag:string,start:string,end:string,target:number,accounts:string[]}
export type Budget={weekly:number,plans:Plan[]}
export const budget=(b:Book):Budget=>b.budget??{weekly:25000,plans:[]}
export function shift(date:string,n:number){
  const d=new Date(date+'T12:00:00Z')
  d.setUTCDate(d.getUTCDate()+n)
  return d.toISOString().slice(0,10)
}
export const monday=(date:string)=>shift(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7))
const valid=(d:string)=>/^\d{4}-\d\d-\d\d$/.test(d)&&isFinite(Date.parse(d))&&shift(d,0)===d
const money=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999
export function validateBudget(b:Book){
  const names=new Set<string>()
  for(const t of b.envelopeTargets??[]){
    if(!t.name.trim()||names.has(t.name)||!money(t.cents)||!t.cents)throw Error('Revisa el importe objetivo de cada sobre.')
    names.add(t.name)
  }
  const {plans,weekly}=budget(b)
  if(!money(weekly))throw Error('Revisa el tope semanal.')
  const seen=new Set<string>()
  for(const p of plans){
    if(!p.id||seen.has(p.id)||!p.bag.trim()||!money(p.target)||!p.target||!valid(p.start)||!valid(p.end)||p.end<p.start||p.end>shift(p.start,365))
      throw Error('Revisa el objetivo y las fechas del ciclo (máximo 366 días).')
    seen.add(p.id)
    if(!p.accounts.length||new Set(p.accounts).size!==p.accounts.length||p.accounts.some(id=>{
      const a=find(b,id)
      return a.type!=='account'||!own(a)
    }))throw Error('Referencia de cuenta inválida en un presupuesto anterior.')
    if(plans.some(q=>q!==p&&p.start<=q.end&&q.start<=p.end&&(p.bag===q.bag||p.accounts.some(id=>q.accounts.includes(id)))))
      throw Error('Este sobre ya tiene un presupuesto en esas fechas.')
  }
}
export function configure(b:Book,plans:Plan[],weekly=budget(b).weekly){
  return validate({...b,budget:{weekly,plans},revision:b.revision+1})
}
export const pockets=(b:Book)=>b.items.filter(x=>x.type==='account'&&x.reserved&&own(x)&&enabled(b,x))
export function createBag(b:Book,name:string,parents:string[],existing:string[]){
  const bag=name.trim()
  if(!bag||bag.length>50||(!parents.length&&!existing.length))throw Error('Escribe un nombre y elige dónde guardar el dinero.')
  if(b.items.some(x=>x.envelope?.toLowerCase()===bag.toLowerCase()))throw Error('Ese sobre ya existe. Elígelo en la lista.')
  const items=b.items.map(x=>{
    if(!existing.includes(x.id))return x
    if(x.envelope||!pockets(b).includes(x))throw Error('Elige un apartado reservado sin sobre.')
    return {...x,envelope:bag}
  })
  for(const id of parents){
    const a=find(b,id)
    if(a.type!=='account'||!own(a)||a.parent||a.reserved||!enabled(b,a))throw Error('Elige una cuenta propia disponible.')
    items.push({id:crypto.randomUUID(),type:'account',name:bag,parent:id,initial:0,nature:a.nature,emoji:'✉️',color:a.color,reserved:true,envelope:bag})
  }
  return {...b,items}
}
// El saldo incluye el remanente anterior. Los pases internos no son aportaciones.
export function summary(b:Book,items:Item[],date:string,start:string,end:string){
  const ids=new Set(items.map(a=>a.id))
  const week=monday(date)
  let held=items.reduce((n,a)=>n+a.initial!,0),used=0,weekUsed=0,added=0,weekAdded=0
  for(const e of b.entries){
    if(e.date>date)continue
    const out=ids.has(e.account),into=!!e.to&&ids.has(e.to)
    if(out===into)continue
    const delta=into||e.kind==='Ingreso'?e.cents:-e.cents
    held+=delta
    const spent=out&&delta<0&&(!e.to||!!find(b,e.to).card)
    if(e.date>=week){
      if(spent)weekUsed+=e.cents
      else weekAdded+=delta
    }
    if(e.date<start||e.date>end)continue
    if(spent)used+=e.cents
    else added+=delta
  }
  return {held,used,weekUsed,added,weekAdded}
}
export function status(b:Book,p:Plan,date:string){
  const items=p.accounts.map(id=>find(b,id))
  const asOf=date>p.end?p.end:date
  const stats=summary(b,items,asOf,p.start,p.end)
  const missing=Math.max(0,p.target-stats.held-stats.used)
  const over=Math.max(0,stats.used-p.target)
  const slots:string[]=[]
  if(date<=p.end){
    let d=date<p.start?p.start:date
    while(d<=p.end){
      slots.push(d)
      d=shift(monday(d),7)
    }
  }
  // Repartir la aportación ya hecha esta semana entre los tramos restantes
  // evita volver a pedir la misma cantidad tras un abono parcial.
  const paid=date<p.start?0:Math.max(0,stats.added-summary(b,items,shift(monday(date),-1),p.start,p.end).added)
  const total=missing+paid
  const ahead=slots.length>1&&paid>Math.ceil(total/slots.length)
  const schedule=slots.map((day,i)=>{
    const part=Math.floor(total/slots.length)+(i<total%slots.length?1:0)
    const remaining=slots.length-1
    const cents=i===0?Math.max(0,part-paid):ahead?
      Math.floor(missing/remaining)+(i<=missing%remaining?1:0):part
    return {day,cents}
  })
  return {...stats,missing,over,schedule,suggested:date>=p.start?schedule[0]?.cents??0:0}
}

// Cambiar el grupo nunca modifica el saldo ni el estado de reserva.
export function groupAccounts(b:Book,previous:string|undefined,name:string,parents:string[],members:string[],target?:number){
  const source=previous?{...b,items:b.items.map(x=>x.envelope===previous?{...x,envelope:undefined}:x)}:b
  if(members.some(id=>!pockets(source).some(a=>a.id===id&&!a.envelope)))throw Error('Elige apartados reservados sin otro sobre.')
  const next=previous&&!name&&!parents.length&&!members.length?source:createBag(source,name,parents,members)
  const goals=(b.envelopeTargets??[]).filter(x=>x.name!==previous&&x.name!==name.trim())
  const cents=target??b.envelopeTargets?.find(x=>x.name===previous)?.cents
  if(name.trim()&&cents)goals.push({name:name.trim(),cents})
  return validate({...next,envelopeTargets:goals.length?goals:undefined,revision:b.revision+1})
}

// El tipo del lugar físico o digital se toma de la cuenta principal.
export function envelopeView(b:Book){
  const {balance,sum}=balances(b)
  const items=pockets(b).filter(a=>a.envelope)
  const cash=(a:Item)=>(a.parent?find(b,a.parent):a).nature==='Efectivo'
  const split=(group:Item[])=>{
    const held=sum(group),physical=sum(group.filter(cash))
    return {held,physical,digital:held-physical}
  }
  const bags=Array.from(new Set(items.map(a=>a.envelope!)),name=>{
    const members=items.filter(x=>x.envelope===name)
    const totals=split(members)
    const target=b.envelopeTargets?.find(x=>x.name===name)?.cents
    return {...totals,name,members,target,difference:target===undefined?undefined:totals.held-target}
  })
  return {...split(items),items,balance,bags}
}
