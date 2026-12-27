import {amount,enabled,find,own,today,update,validate,type Book,type Entry} from './ledger'
import {installments,onDay} from './cards'
import {purchaseFor,weightFor} from './thirdParty'
import {policy} from './loans'

export type Service={
  id:string,name:string,cents:number,start:string,end?:string,every:number,
  account:string,category:string,person?:string,benefits:string[],skips:string[]
}
export type Renewal={service:string,period:string}
export const month=(date:string)=>date.slice(0,7)
export const moveMonth=(m:string,n:number)=>month(onDay(m,1,n))
const index=(m:string)=>Number(m.slice(0,4))*12+Number(m.slice(5,7))
const validMonth=(m:string)=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m)
const validDate=(d:string)=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
function check(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg)}
export function scheduleDate(s:Service,m:string){
  const delta=index(m)-index(s.start)
  if(delta<0||delta%s.every!==0||s.end&&m>s.end)return ''
  return onDay(m,Number(s.start.slice(-2)))
}
export function receipt(b:Book,s:Service,m:string){
  return b.entries.find(e=>e.renewal?.service===s.id&&e.renewal.period===m)
}
export function validateServices(b:Book){
  const services=new Map<string,Service>()
  for(const s of b.subscriptions||[]){
    check(s.id&&!services.has(s.id)&&s.name.trim()&&validDate(s.start),'Revisa el nombre y la primera fecha de cobro.')
    check(!s.end||validMonth(s.end)&&s.end>=month(s.start),'El último mes debe incluir el primer cobro.')
    check([1,2,3,6,12].includes(s.every)&&Number.isSafeInteger(s.cents)&&s.cents>0&&s.cents<=999999999999,'Revisa la frecuencia y el importe.')
    const a=find(b,s.account),c=find(b,s.category)
    check(a.type==='account'&&(own(a)||a.card)&&c.type==='category'&&c.scope!=='Ingreso','Revisa la cuenta y la categoría del servicio.')
    if(s.person)check(find(b,s.person).type==='person','Responsable no válido.')
    check(s.skips.every(m=>validMonth(m)&&scheduleDate(s,m)),'Hay una omisión fuera de vigencia.')
    services.set(s.id,s)
  }
  const keys=new Set<string>()
  for(const e of b.entries){
    if(!e.renewal)continue
    const {service,period}=e.renewal,s=services.get(service),key=JSON.stringify([service,period])
    check(s&&validMonth(period)&&scheduleDate(s,period)&&!s.skips.includes(period),'Hay un pago fuera de vigencia. Conserva su periodo.')
    check(!keys.has(key),'Ya registraste el cargo de ese periodo.')
    check(e.kind==='Gasto'&&!e.loan&&!e.review&&!e.parts&&!e.terms&&!find(b,e.account).owner,'Movimiento incompatible con una renovación.')
    keys.add(key)
  }
}
function revise(b:Book,list:Service[]){
  return validate({...b,subscriptions:list,revision:b.revision+1})
}
export function saveService(b:Book,draft:Service,previous?:Service,fixed?:number){
  const m=month(draft.start)
  const active=(id:string)=>enabled(b,find(b,id))
  check(active(draft.account)&&active(draft.category)&&(!draft.person||active(draft.person)),'Elige registros activos.')
  const list=(b.subscriptions||[]).filter(s=>s.id!==previous?.id)
  if(previous){
    check(m>=month(previous.start),'El cambio debe empezar dentro de la vigencia del servicio.')
    check(!b.entries.some(e=>e.renewal?.service===previous.id&&e.renewal.period>=m),'Ya hay cobros registrados. Aplica los cambios después del último cobro.')
    draft={...draft,skips:previous.skips.filter(x=>x>=m&&scheduleDate(draft,x))}
    if(m>month(previous.start))list.push({...previous,end:moveMonth(m,-1),skips:previous.skips.filter(x=>x<m)})
  }
  const name=draft.name.toLocaleLowerCase().trim()
  check(!list.some(s=>s.name.toLocaleLowerCase().trim()===name&&(!s.end||s.end>=m)&&(!draft.end||draft.end>=month(s.start))),'Ya hay un servicio con ese nombre en ese periodo.')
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
export function omit(b:Book,s:Service,m:string){
  check(!receipt(b,s,m),'Ya hay un cargo registrado.')
  const skips=s.skips.includes(m)?s.skips.filter(x=>x!==m):[...s.skips,m]
  return revise(b,b.subscriptions!.map(x=>x.id===s.id?{...s,skips}:x))
}
export function stopService(b:Book,s:Service,m:string){
  check(!b.entries.some(e=>e.renewal?.service===s.id&&e.renewal.period>=m),'Ya hay un cargo en ese periodo. Elige un mes posterior.')
  const end=moveMonth(m,-1)
  return revise(b,b.subscriptions!.flatMap(x=>x.id!==s.id?[x]:end<month(s.start)?[]:[{...s,end,skips:s.skips.filter(y=>y<=end)}]))
}
export function register(b:Book,s:Service,m:string,date:string,price:string,account:string,person?:string,existing?:string){
  check(!receipt(b,s,m),'Ya registraste el cargo de ese periodo.')
  check(validDate(date)&&date<=today(),'Solo puedes registrar cargos realizados hasta hoy.')
  const a=find(b,account)
  check(enabled(b,a)&&a.type==='account'&&(own(a)||a.card),'Elige una cuenta propia o una tarjeta.')
  const e:Entry={id:crypto.randomUUID(),kind:'Gasto',account,date,person,cents:amount(price),category:s.category,title:s.name,note:'',renewal:{service:s.id,period:m}}
  if(existing){
    const prev=b.entries.find(x=>x.id===existing)
    check(prev&&!prev.renewal&&!prev.claim&&!prev.person&&!person&&prev.account===account&&prev.cents===e.cents&&prev.date===date,'El movimiento no corresponde al cargo.')
    return validate({...b,revision:b.revision+1,entries:b.entries.map(x=>x===prev?{...x,renewal:e.renewal}:x)})
  }
  if(person)return purchaseFor(b,e,{mode:a.card?'inherit':'free'})
  return update(b,e.id,e)
}
export function plannedMonth(b:Book,s:Service,date:string){
  const card=find(b,s.account).card
  return card?month(installments(card,s.id,date,s.cents,1)[0]!.due):month(date)
}
export function forecast(b:Book,m:string){
  let total=0,discount=0
  if(!b.subscriptions?.length)return {total,discount}
  for(const s of b.subscriptions){
    for(const offset of [0,-1,-2]){
      const period=moveMonth(m,offset),date=scheduleDate(s,period)
      if(!date||s.skips.includes(period)||plannedMonth(b,s,date)!==m||receipt(b,s,period))continue
      total+=s.cents
      if(s.person&&find(b,s.account).card)discount+=s.cents-Math.round(s.cents*weightFor(b,s.person)/100)
    }
  }
  for(const e of b.entries)if(e.renewal&&month(e.date)===m&&!find(b,e.account).card)total+=e.cents
  return {total,discount}
}
