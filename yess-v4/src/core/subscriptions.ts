import {amount,enabled,find,own,today,update,validate,type Book,type Entry} from './ledger'
import {installments,onDay} from './cards'
import {purchaseFor,weightFor} from './thirdParty'
import {splitPurchase} from './split'
import {portions,validateSharing,type Sharing} from './serviceShares'
import {createLoan,policy} from './loans'

export const actions=['Preparar para confirmar','Solo recordar','Registrar automáticamente'] as const
export const reasons=['Omitido','Pagado externamente','Periodo gratuito o bonificado'] as const
export type Exception={period:string,reason:typeof reasons[number],note:string}
export type Service={
  logo?:string,noticeDays?:number,cancelDays?:number[]
  sharing?:Sharing
  action?:typeof actions[number],autoFrom?:string,exceptions?:Exception[],holds?:string[]
  id:string,name:string,cents:number,start:string,end?:string,every:number,
  account:string,category:string,person?:string,benefits:string[],skips:string[]
  type?:typeof types[number],state?:typeof states[number],mode?:typeof modes[number]
  finish?:string,days?:number,anchor?:number,series?:string,until?:string,since?:string,trial?:string,cancel?:string
  prices?:{from:string,cents:number}[],notes?:string,link?:string,emoji?:string,color?:string
}
export type Renewal={service:string,period:string}
export const month=(date:string)=>date.slice(0,7)
export const moveMonth=(m:string,n:number)=>month(onDay(m,1,n))
const index=(m:string)=>Number(m.slice(0,4))*12+Number(m.slice(5,7))
const validMonth=(m:string)=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m)
const validDate=(d:string)=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
function check(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg)}
export const types=['Suscripción','Servicio','Membresía','Gasto recurrente','Ingreso recurrente'] as const
export const states=['Activa','Pausada','Cancelada','Finalizada','Pendiente de cancelar'] as const
export const modes=['Fijo','Manual','Último importe','Promedio'] as const
export const income=(s:Service)=>s.type==='Ingreso recurrente'
export const chain=(s:Service)=>s.series||s.id
export function price(s:Service,date:string){
  let n=s.cents
  for(const p of s.prices||[])if(p.from<=date)n=p.cents
  return n
}
export function suggested(b:Book,s:Service,date:string){
  if(!s.mode||s.mode==='Fijo'||s.mode==='Manual')return price(s,date)
  const ids=new Set(b.subscriptions?.filter(x=>chain(x)===chain(s)).map(x=>x.id))
  const rows=b.entries.filter(e=>e.renewal&&ids.has(e.renewal.service)&&e.renewal.period<=date).sort((a,b)=>b.date.localeCompare(a.date))
  if(!rows.length)return price(s,date)
  return s.mode==='Promedio'?Math.round(rows.reduce((sum,e)=>sum+e.cents,0)/rows.length):rows[0]!.cents
}
export function status(s:Service,d:string){
  if(s.end&&month(d)>s.end||s.until&&d>=s.until)return 'Finalizada'
  if(s.state&&s.state!=='Activa'&&s.state!=='Pendiente de cancelar')return s.state
  if(s.trial&&s.trial>=d)return 'En prueba'
  if((s.since||s.start)>d)return 'Programada'
  return s.state||'Activa'
}
const day=86400000
export function periods(s:Service,m:string){
  if(m<month(s.start)||s.end&&m>s.end||s.state&&['Cancelada','Finalizada','Pausada'].includes(s.state))return []
  const valid=(d:string)=>d>=s.start&&(!s.until||d<s.until)&&(!s.trial||d>s.trial)
  if(!s.days){
    if((index(m)-index(s.start))%s.every)return []
    const date=onDay(m,s.anchor||Number(s.start.slice(-2)))
    return valid(date)?[{period:m,date}]:[]
  }
  const rows:{period:string,date:string}[]=[]
  const base=Date.parse(s.start),step=s.days*day
  const first=base+Math.max(0,Math.ceil((Date.parse(m+'-01')-base)/step))*step
  for(let t=first;t<=Date.parse(onDay(m,31));t+=step){
    const date=new Date(t).toISOString().slice(0,10)
    if(valid(date))rows.push({period:date,date})
  }
  return rows
}
export function scheduleDate(s:Service,m:string){
  return periods(s,month(m)).find(x=>m.length===7||m===x.period)?.date||''
}
function scheduled(s:Service,p:string){
  return (s.days?validDate(p):validMonth(p))&&scheduleDate(s,p)
}
export function nextDue(s:Service,from:string){
  const active={...s,state:'Activa' as const,end:undefined,until:undefined,trial:undefined}
  const start=month(from<s.start?s.start:from)
  for(let i=0;i<=Math.max(1,s.every,Math.ceil((s.days||0)/28)+1);i++){
    const d=periods(active,moveMonth(start,i)).find(x=>x.date>=from)
    if(d)return d.date
  }
  return ''
}
export function receipt(b:Book,s:Service,m:string){
  return b.entries.find(e=>e.renewal?.service===s.id&&e.renewal.period===m)
}
export function validateServices(b:Book){
  const services=new Map<string,Service>()
  for(const s of b.subscriptions||[]){
    check(s.id&&!services.has(s.id)&&s.name.trim()&&validDate(s.start),'Revisa el nombre y la primera fecha de cobro.')
    check(!s.end||validMonth(s.end)&&s.end>=month(s.start),'El último mes debe incluir el primer cobro.')
    check(Number.isInteger(s.every)&&s.every>0&&s.every<=120&&Number.isSafeInteger(s.cents)&&s.cents>0&&s.cents<=999999999999,'Revisa la frecuencia y el importe.')
    check((!s.type||types.includes(s.type))&&(!s.state||states.includes(s.state))&&(!s.mode||modes.includes(s.mode)),'Revisa el tipo y el estado.')
    check(s.days===undefined||Number.isInteger(s.days)&&s.days>=1&&s.days<=3650,'Usa entre 1 y 3650 días.')
    check(s.anchor===undefined||Number.isInteger(s.anchor)&&s.anchor>=1&&s.anchor<=31,'Día no válido.')
    for(const d of [s.since,s.trial,s.cancel,s.until])check(!d||validDate(d),'Revisa las fechas del servicio.')
    check(!s.since||s.since<=s.start,'El inicio debe ser anterior o igual al primer cobro.')
    check(!s.link||URL.canParse(s.link)&&/^https:\/\/[^ /]+/i.test(s.link),'Usa un enlace https válido.')
    check(!s.finish||['Cancelar manualmente','Fin automático','Último mes de pago'].includes(s.finish),'Fin de servicio no válido.')
    check(!s.color||/^#[a-f0-9]{6}$/i.test(s.color),'Color no válido.')
    check(!s.prices||Array.isArray(s.prices)&&s.prices.every((p,i)=>validDate(p.from)&&p.cents>0&&Number.isSafeInteger(p.cents)&&p.cents<=999999999999&&(!i||s.prices![i-1]!.from<p.from)),'Revisa las fechas y montos de los precios.')
    const a=find(b,s.account),c=find(b,s.category)
    check(a.type==='account'&&(own(a)||a.card&&!income(s))&&c.type==='category'&&c.scope!==(income(s)?'Gasto':'Ingreso'),'Revisa la cuenta y la categoría del servicio.')
    if(s.person)check(find(b,s.person).type==='person','Responsable no válido.')
    check(s.skips.every(m=>scheduled(s,m)),'Hay una omisión fuera de vigencia.')
    check(!s.action||actions.includes(s.action),'Modo de registro no válido.')
    check(!s.autoFrom||validDate(s.autoFrom),'Revisa el inicio automático.')
    check(s.action!==actions[2]||s.autoFrom&&(!s.mode||s.mode==='Fijo'),'El registro automático requiere importe fijo y fecha de activación.')
    check(!s.exceptions||s.exceptions.every(x=>s.skips.includes(x.period)&&reasons.includes(x.reason)&&typeof x.note==='string'&&x.note.length<=300)&&new Set(s.exceptions.map(x=>x.period)).size===s.exceptions.length,'Revisa los periodos omitidos.')
    check(!s.holds||s.holds.every(p=>scheduled(s,p)),'Revisa las renovaciones manuales.')
    check(s.noticeDays===undefined||Number.isInteger(s.noticeDays)&&s.noticeDays>=-1&&s.noticeDays<=30,'Configura el aviso entre 0 y 30 días.')
    check(!s.cancelDays||s.cancelDays.every(n=>Number.isInteger(n)&&n>=0&&n<=30)&&new Set(s.cancelDays).size===s.cancelDays.length,'Elige días de cancelación entre 0 y 30.')
    validateSharing(b,s)
    services.set(s.id,s)
  }
  const keys=new Set<string>()
  for(const e of b.entries){
    if(!e.renewal)continue
    const {service,period}=e.renewal,s=services.get(service),key=JSON.stringify([service,period])
    check(s&&scheduled(s,period)&&!s.skips.includes(period),'Hay un pago fuera de vigencia. Conserva su periodo.')
    check(!keys.has(key),'Ya registraste el cargo de ese periodo.')
    if(s.sharing?.mode==='owed'){
      check(e.loan?.opening?.type==='Pagaron por mí'&&e.person===s.sharing.people[0]!.person,'Deuda de renovación no válida.')
      keys.add(key)
      continue
    }
    check(e.kind===(income(s)?'Ingreso':'Gasto')&&!e.loan&&!e.review&&(!e.parts||s.sharing?.mode==='fixed'||s.sharing?.mode==='percent')&&!e.terms&&!find(b,e.account).owner,'Movimiento incompatible con una renovación.')
    keys.add(key)
  }
}
function revise(b:Book,list:Service[]){
  return validate({...b,subscriptions:list,revision:b.revision+1})
}
export function saveService(b:Book,draft:Service,previous?:Service,fixed?:number,effective=draft.start){
  check(validDate(draft.start),'Elige la fecha de renovación.')
  const m=month(draft.start)
  const active=(id:string)=>enabled(b,find(b,id))
  check(active(draft.account)&&active(draft.category)&&(!draft.person||active(draft.person)),'Elige registros activos.')
  const list=(b.subscriptions||[]).filter(s=>s.id!==previous?.id)
  if(previous){
    const cut=effective<draft.start?effective:draft.start
    check(!list.some(x=>chain(x)===chain(previous)&&x.until&&x.until>cut),'Hay una versión anterior en esa fecha. Elige una renovación posterior.')
    const prior=(p:string)=>scheduleDate(previous,p)<cut
    check(!b.entries.some(e=>e.renewal?.service===previous.id&&!prior(e.renewal.period)),'Hay pagos registrados. Elige una fecha posterior al último pago.')
    draft={...draft,series:chain(previous),skips:previous.skips.filter(x=>!prior(x)&&scheduled(draft,x))}
    draft.exceptions=previous.exceptions?.filter(x=>draft.skips.includes(x.period))
    draft.holds=previous.holds?.filter(p=>!prior(p)&&scheduled(draft,p))
    if(cut>previous.start){
      const end=cut.endsWith('-01')?moveMonth(cut,-1):month(cut)
      list.push({...previous,until:cut,end:previous.end&&previous.end<end?previous.end:end,skips:previous.skips.filter(prior),exceptions:previous.exceptions?.filter(x=>prior(x.period)),holds:previous.holds?.filter(prior)})
    }
  }
  const name=draft.name.toLocaleLowerCase().trim()
  check(!list.some(s=>chain(s)!==chain(draft)&&s.name.toLocaleLowerCase().trim()===name&&(!s.end||s.end>=m)&&(!draft.end||draft.end>=month(s.start))),'Ya hay un servicio con ese nombre en ese periodo.')
  const p=policy(b)
  if(fixed!==undefined){
    const rule=p.rules[fixed]
    check(rule&&m>=rule.start&&(!rule.end||m<=rule.end),'Selecciona un mes vigente del fijo.')
    const rules=p.rules.flatMap((r,i)=>i!==fixed?[r]:r.start===m?[]:[{...r,end:moveMonth(m,-1)}])
    b={...b,policy:{...p,rules}}
  }
  check(!policy(b).rules.some(r=>r.name.trim().toLocaleLowerCase()===name&&(!r.end||r.end>=m)&&(!draft.end||draft.end>=r.start)),'Ya existe como fijo. Usa «Convertir fijo» para evitar duplicarlo.')
  return revise(b,[...list,draft])
}
export function omit(b:Book,s:Service,m:string,reason:Exception['reason']='Omitido',note=''){
  check(!receipt(b,s,m),'Ya hay un cargo registrado.')
  const skips=s.skips.includes(m)?s.skips.filter(x=>x!==m):[...s.skips,m]
  const exceptions=(s.exceptions||[]).filter(x=>x.period!==m)
  if(skips.includes(m))exceptions.push({period:m,reason,note:note.trim()})
  return revise(b,b.subscriptions!.map(x=>x.id===s.id?{...s,skips,exceptions}:x))
}
export function stopService(b:Book,s:Service,m:string){
  check(!b.entries.some(e=>e.renewal?.service===s.id&&e.renewal.period>=m),'Ya hay un cargo en ese periodo. Elige un mes posterior.')
  const end=moveMonth(m,-1)
  return revise(b,b.subscriptions!.flatMap(x=>x.id!==s.id?[x]:end<month(s.start)?[]:[{...s,end,skips:s.skips.filter(y=>month(y)<=end),exceptions:s.exceptions?.filter(x=>month(x.period)<=end),holds:s.holds?.filter(p=>month(p)<=end)}]))
}
export function register(b:Book,s:Service,m:string,date:string,price:string,account:string,person?:string,existing?:string){
  check(!receipt(b,s,m),'Ya registraste el cargo de ese periodo.')
  check(validDate(date)&&date<=today(),'Solo puedes registrar cargos realizados hasta hoy.')
  const a=find(b,account)
  check(enabled(b,a)&&a.type==='account'&&(own(a)||a.card),'Elige una cuenta propia o una tarjeta.')
  check(!income(s)||own(a),'Elige una cuenta propia para el ingreso.')
  const e:Entry={id:crypto.randomUUID(),kind:income(s)?'Ingreso':'Gasto',account,date,person,cents:amount(price),category:s.category,title:s.name,note:'',renewal:{service:s.id,period:m}}
  if(s.sharing){
    const cfg=s.sharing
    check(!existing&&!person&&cfg.people.every(x=>enabled(b,find(b,x.person))),'Revisa los participantes del servicio.')
    const payer=cfg.people[0]!.person
    if(cfg.mode==='owed'){
      const next=createLoan(b,{type:'Pagaron por mí',final:e.cents,plan:[{date,cents:e.cents}]},payer,date,e.cents,'',s.name)
      next.entries[0]!.renewal=e.renewal
      return validate(next)
    }
    if(cfg.mode==='direct')return update(b,e.id,{...e,person:payer})
    const {mine,others}=portions(b,s,e.cents)
    return splitPurchase(b,e,[{title:s.name,category:s.category,cents:mine},...others])
  }
  if(existing){
    const prev=b.entries.find(x=>x.id===existing)
    check(prev&&prev.kind===e.kind&&!prev.adjustment&&!prev.batch&&!prev.cardAction&&!prev.renewal&&!prev.claim&&!prev.person&&!person&&prev.account===account&&prev.cents===e.cents&&prev.date===date,'El movimiento no corresponde al cargo.')
    return validate({...b,revision:b.revision+1,entries:b.entries.map(x=>x===prev?{...x,renewal:e.renewal}:x)})
  }
  if(person&&!income(s))return purchaseFor(b,e,{mode:a.card?'inherit':'free'})
  return update(b,e.id,e)
}
export function plannedMonth(b:Book,s:Service,date:string){
  const card=s.sharing?.mode==='owed'?undefined:find(b,s.account).card
  return card?month(installments(card,s.id,date,s.cents,1)[0]!.due):month(date)
}
export function forecast(b:Book,m:string){
  let total=0,discount=0
  if(!b.subscriptions?.length)return {total,discount}
  for(const s of b.subscriptions){
    if(income(s))continue
    for(const offset of [0,-1,-2])for(const {date,period} of periods(s,moveMonth(m,offset))){
      if(s.skips.includes(period)||plannedMonth(b,s,date)!==m||receipt(b,s,period))continue
      const n=suggested(b,s,date)
      const part=portions(b,s,n)
      const card=find(b,s.account).card
      total+=card?n:part.mine
      if(card)discount+=n-part.weighted
      if(s.person&&find(b,s.account).card)discount+=n-Math.round(n*weightFor(b,s.person)/100)
    }
  }
  for(const e of b.entries)if(e.kind==='Gasto'&&e.renewal&&month(e.date)===m&&!find(b,e.account).card)total+=e.parts?e.parts.reduce((sum,x)=>sum+(x.person?0:x.cents),0):e.cents
  return {total,discount}
}
