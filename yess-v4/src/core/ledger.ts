import {checkTerms,type Term} from './periods'
import {checkCalendarPlans,type CalendarPlan} from './calendarPlans'
import {validateTemplates,type Template} from './templates'
import {validateTags,type Tag} from './tags'
import {validateLoans,type Link,type Policy} from './loans'
import {validateCards,type Card,type Terms} from './cards'
import {validateParts} from './split'
import {validateClaims} from './thirdParty'
import {validateServices,type Service,type Renewal} from './subscriptions'
import {validateChecks,type Checkpoint} from './netWorth'
import {validateGoals,type SavingGoal} from './goals'
import {validateRounds,type Cycle} from './rounds'
import {validateBudget,type Budget} from './budgets'
export type Account=string
export type Entity='account'|'category'|'person'
export const nature=['Efectivo','Débito','Transporte','Ahorro','Inversión','Crédito','Otra']
export interface Item {
  favorite?:boolean
  description?:string
  relation?:string
  hideHistory?:boolean
  archivedBy?:string
  weight?:number
  card?:Card
  id:string
  type:Entity
  name:string
  emoji:string
  color:string
  parent?:string
  archived?:boolean
  hidden?:boolean
  nature?:string
  initial?:number
  owner?:string
  reserved?:boolean
  envelope?:string
  role?:string
  alias?:string
  scope?:string
}
export const kinds = ['Ingreso','Gasto','Transferencia'] as const
export type Kind = typeof kinds[number]
export interface Entry {
  extraordinary?:boolean
  cardAction?:import('./cards').CardAction
  adjustment?:import('./adjustments').Adjustment
  batch?:string
  batchName?:string
  time?:string
  tagIds?:string[]
  renewal?:Renewal
  review?:string
  parts?:import("./split").Part[]
  claim?:{id:string,weight:number}
  terms?:Terms
  loan?:Link
  id: string
  kind: Kind
  date: string
  account: Account
  to?: Account
  cents: number
  category: string
  title: string
  person?: string
  note: string
}
export interface Book {
  reports?:import("./reports").Saved[]
  investigations?:{id:string,date:string,account:string,delta:number,status:string,note:string,link:string}[]
  antRules?:{mode:string,key:string,include:boolean}[]
  bundles?:import('./templates').Bundle[]
  templates?:Template[]
  tags?:Tag[]
  catalogOrder?:'smart'|'name'|'usage'|'manual'
  checks?:Checkpoint[]
  cycles?:Cycle[]
  envelopeTargets?:{name:string,cents:number}[]
  budget?:Budget
  subscriptions?:Service[]
  calendarPlans?:CalendarPlan[]
  periods?:Term[]
  goals?:SavingGoal[]
  policy?:Policy
  items:Item[]
  version: 4
  revision: number
  primary: Account
  entries: Entry[]
}
export function today() {
  const now = new Date()
  return new Date(now.valueOf()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
export function amount(raw: string, signed = false) {
  const s = raw.trim().replace(',', '.')
  if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(s)) throw Error('Usa un importe con hasta dos decimales.')
  const [whole, fraction = ''] = s.replace('-','').split('.')
  const cents = (Number(whole)*100 + Number(fraction.padEnd(2,'0'))) * (s.startsWith('-') ? -1 : 1)
  if (!signed && cents <= 0) throw Error('El importe debe ser mayor a cero.')
  return cents
}

export function demo():Book{
  const items:Item[]=[]
  function add(type:Entity,id:string,name:string,emoji:string,color:string,props:Partial<Item>={}){
    items.push({type,id,name,emoji,color,...props})
  }
  add('account','mp','Mercado Pago','💳','#45b7fa',{initial:6500,nature:'Débito'})
  add('account','Efectivo','Efectivo','💵','#28b498',{initial:10000,nature:'Efectivo'})
  add('account','Metro','Metro','🚇','#fc9743',{initial:0,nature:'Transporte'})
  add('account','Metro 2','Metro 2','🚆','#ef767a',{initial:0,nature:'Transporte'})
  for(const [id,name,emoji] of [['debt','Deudas','📩'],['subs','Suscripciones','🎬'],['spare','Reserva','🛟']] as const)
    add('account',id,name,emoji,'#739af3',{parent:'mp',nature:'Débito',reserved:true,initial:0,envelope:id==='debt'?'Sobre 120':''})
  add('account','cashbag','Sobre físico','✉️','#5fbaa4',{parent:'Efectivo',nature:'Efectivo',reserved:true,initial:0,envelope:'Sobre 120'})
  add('person','mom','Mamá','🌸','#ec93bc',{role:'Ambos'})
  add('account','held','Resguardo','🌸','#ec93bc',{parent:'mp',owner:'mom',nature:'Débito',initial:3500})
  add('account','heldCash','Resguardo','🌸','#ec93bc',{parent:'Efectivo',owner:'mom',nature:'Efectivo',initial:0})
  for(const [name,emoji] of [['Transporte','🚇'],['Comida','🍴'],['Educación','📚'],['Ocio','🎟️'],['Teléfono','📱'],['Otro','🏷️']] as const)
    add('category',name,name,emoji,'#629af7',{scope:'Ambos'})
  for(const [id,name,emoji] of [['mobile1','Papá','🧢'],['mobile2','Mamá','🌸'],['mobile3','Mío','📱']] as const)
    add('category',id,name,emoji,'#75b1ea',{scope:'Gasto',parent:'Teléfono'})
  add('category','coffee','Cafetería','☕','#bf8357',{scope:'Gasto',parent:'Comida'})
  return {version:4,revision:0,primary:'Efectivo',items,entries:[]}
}
export function find(book:Book,id:string){
  const item=book.items.find(x=>x.id===id)
  if(!item)throw Error('Registro inexistente.')
  return item
}
export function path(book:Book,a:Item){
  return (a.parent?find(book,a.parent).name+' › ':'')+a.name+(a.owner?' · '+find(book,a.owner).name:'')
}
export function enabled(book:Book,a:Item){
  return !a.archived && (!a.parent || !find(book,a.parent).archived)
}
export function adjustable(a:Item){
  return a.type==='account'&&a.nature!=='Crédito'&&!a.card
}
export function own(a:Item){
  return !a.owner && a.nature!=='Crédito'
}
// Movement of own funds, including reserves. Credit and custody are separate.
export function cashDelta(b:Book,e:Entry){
  const from=e.account&&own(find(b,e.account))
  const to=e.to&&own(find(b,e.to))
  return (from?(e.kind==='Ingreso'?e.cents:-e.cents):0)+(to?e.cents:0)
}
export function balances(book:Book){
  const accounts=book.items.filter(a=>a.type==='account')
  const balance:Record<string,number>=Object.create(null)
  const add=(a:number,b:number)=>{
    if(!Number.isSafeInteger(a+b))throw Error('Saldo fuera de rango.')
    return a+b
  }
  for(const a of accounts)balance[a.id]=a.initial!
  for(const e of book.entries){
    if(!e.account&&e.loan)continue
    balance[e.account]=add(balance[e.account]!,e.kind==='Ingreso'?e.cents:-e.cents-(e.terms?.fee||0))
    if(e.to)balance[e.to]=add(balance[e.to]!,e.cents)
  }
  const sum=(list:Item[])=>list.reduce((n,a)=>add(n,balance[a.id]!),0)
  const personal=accounts.filter(own)
  return {balance,sum,total:sum(personal),available:sum(personal.filter(a=>!a.reserved))}
}
export function validate(book:Book){
  function check(ok:unknown,text='Libro incompatible. Se conservó la copia existente.'):asserts ok{
    if(!ok)throw Error(text)
  }
  check(book.version===4 && Number.isSafeInteger(book.revision) && book.revision>=0 && Array.isArray(book.items) && Array.isArray(book.entries))
  check(!book.catalogOrder||['smart','name','usage','manual'].includes(book.catalogOrder))
  const names=new Set<string>(), ids=new Set<string>()
  for(const a of book.items){
    check(typeof a.id==='string' && a.id && !ids.has(a.id) && ['person','category','account'].includes(a.type))
    ids.add(a.id)
    check(typeof a.name==='string' && a.name.trim() && typeof a.emoji==='string' && /^#[a-f0-9]{6}$/i.test(a.color),'Revisa nombre, emoji y color.')
    check([a.favorite,a.hideHistory].every(v=>v===undefined||typeof v==='boolean'))
    check([a.description,a.relation].every(v=>v===undefined||typeof v==='string'&&v.length<=180))
    check(!a.archivedBy||a.archived&&a.parent===a.archivedBy)
    const signature=JSON.stringify([a.type,a.parent,a.owner,a.name.trim().toLowerCase()])
    check(!names.has(signature),'Ya existe ese nombre en este grupo.')
    names.add(signature)
    if(a.parent){
      const p=find(book,a.parent)
      check(p.type===a.type && !p.parent && !p.owner && a.type!=='person' && (!p.archived||a.archived),'Grupo no válido o archivado.')
    }
    if(a.type==='account'){
      check(Number.isSafeInteger(a.initial) && (a.nature==='Monedero'||nature.includes(a.nature!)))
      if(a.owner)check(a.nature!=='Crédito','El resguardo requiere una cuenta de fondos, no crédito.')
      if(a.owner)check(find(book,a.owner).type==='person' && !find(book,a.owner).archived,'Conserva la persona vinculada al resguardo.')
      if(a.envelope)check(a.reserved && own(a),'Los sobres requieren ahorro propio reservado.')
    }
    if(a.type==='category')check(['Ingreso','Gasto','Ambos'].includes(a.scope!))
  }
  const primary=find(book,book.primary)
  check(primary.type==='account' && own(primary) && enabled(book,primary),'Elige otra cuenta principal antes de continuar.')
  ids.clear()
  for(const e of book.entries){
    check(typeof e.id==='string' && e.id && !ids.has(e.id) && (e.account?find(book,e.account).type==='account':!!e.loan)
      && kinds.includes(e.kind) && Number.isSafeInteger(e.cents) && e.cents>0 && e.cents<=999999999999
      && [e.title,e.note,e.category,e.date].every(x=>typeof x==='string')
      && /^\d{4}-\d\d-\d\d$/.test(e.date) && new Date(e.date).toISOString().slice(0,10)===e.date)
    if(e.adjustment!==undefined){
      const x=e.adjustment
      check(x&&Number.isSafeInteger(x.before)&&Number.isSafeInteger(x.after)&&
        ['real','add','subtract'].includes(x.mode)&&['Desconocido','Apertura','Corrección'].includes(x.reason)&&
        adjustable(find(book,e.account))&&!e.to&&!e.loan&&!e.claim&&!e.parts&&!e.review&&!e.terms&&!e.renewal&&!e.batch&&!e.person&&
        (e.kind==='Ingreso'?x.mode!=='subtract':e.kind==='Gasto'&&x.mode!=='add')&&
        x.after-x.before===(e.kind==='Ingreso'?e.cents:-e.cents),'Ajuste de saldo incompatible.')
    }
    if(e.batch!==undefined||e.batchName!==undefined)check(typeof e.batch==='string'&&!!e.batch&&typeof e.batchName==='string'&&!!e.batchName.trim(),'Grupo de movimientos inválido.')
    if(e.time!==undefined)check(typeof e.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time),'Hora incorrecta.')
    if(e.person)check(find(book,e.person).type==='person')
    if(e.loan){check(e.kind!=='Transferencia')}else if(e.kind==='Transferencia'){
      check(e.to && e.to!==e.account && find(book,e.to).type==='account','Selecciona dos cuentas distintas.')
      const from=find(book,e.account),to=find(book,e.to)
      check(!(from.owner&&to.nature==='Crédito'||to.owner&&from.nature==='Crédito'&&!from.card),'Los pagos de crédito requieren fondos propios.')
    }else{
      check(!e.to)
      const cat=find(book,e.category)
      check(cat.type==='category' && (cat.scope==='Ambos'||cat.scope===e.kind),'Categoría incompatible con el movimiento.')
    }
    ids.add(e.id)
  }
  validateTags(book)
  validateTemplates(book)
  validateLoans(book)
  validateCards(book)
  validateServices(book)
  validateBudget(book)
  validateRounds(book)
  checkCalendarPlans(book)
  checkTerms(book)
  validateGoals(book)
  validateChecks(book)
  if(book.reports){
    const ids=new Set<string>()
    for(const r of book.reports){
      if(!r.id||ids.has(r.id)||r.start>r.end||r.mode<0||r.mode>8||r.remark.length>240||r.points.some(x=>!/^\d{4}-(0[1-9]|1[0-2])$/.test(x.m))||r.findings.some(x=>x.rule<0||x.rule>17)||r.lines.some(x=>x.chapter<0||x.chapter>14))throw Error("Informe inválido.")
      ids.add(r.id)
    }
  }
  for(const r of book.antRules??[])if(!["item","title","category","contains"].includes(r.mode)||!r.key.trim()||typeof r.include!=="boolean")throw Error("Regla de gasto inválida.")
  for(const c of book.investigations??[])if(!c.id||!Number.isSafeInteger(c.delta)||!c.delta||!["Abierto","Explicado","Convertido","Vinculado"].includes(c.status)||c.note.length>240)throw Error("Investigación inválida.")
  validateParts(book)
  validateClaims(book)
  const {balance}=balances(book)
  for(const a of book.items)if(a.type==='account'){
    if(a.archived)check(balance[a.id]===0,'Antes de archivar, deja el saldo en cero.')
    if(a.reserved&&!a.owner)check(balance[a.id]!>=0,'El apartado no tiene saldo suficiente.')
  }
  return book
}
export function update(book:Book, id:string, entry?:Entry) {
  if(entry?.parts||book.entries.find(e=>e.id===id)?.parts)throw Error('Abre la compra dividida.')
  if(entry?.claim||book.entries.find(e=>e.id===id)?.claim)throw Error('Gestiona la compra desde su cuenta por cobrar.')
  if(entry?.loan||book.entries.find(x=>x.id===id)?.loan)throw Error('Abre el préstamo para modificar sus movimientos.')
  if (entry && [entry.account,entry.to,entry.person,entry.kind!=='Transferencia'?entry.category:undefined].some(id=>id && !enabled(book,find(book,id))))throw Error('Reactiva el registro archivado para editar.')
  if (entry && entry.id!==id) throw Error('Identidad incorrecta.')
  if(entry){
    if(entry.cardAction==='advance'&&entry.to&&!find(book,entry.to).card?.advances&&
      !book.entries.some(x=>x.id===entry.id&&x.to===entry.to&&x.cardAction==='advance'))throw Error('Esta tarjeta no tiene habilitados los adelantos.')
    const c=find(book,entry.account).card
    if(c&&entry.kind!=='Ingreso'&&c.status!=='Activa')throw Error('Activa la tarjeta para registrar compras o disposiciones.')
    if((c||entry.to&&find(book,entry.to).card)&&entry.date>today())throw Error('La operación de tarjeta no puede ser futura.')
  }
  const exists = book.entries.some(e=>e.id===id)
  const entries = !entry ? book.entries.filter(e=>e.id!==id) : exists ?
    book.entries.map(e=>e.id===id ? entry : e) : [entry,...book.entries]
  return validate({...book,revision:book.revision+1,entries})
}


// Distribuye la base de apertura sin crear ingresos ni simular un préstamo.
export function splitOpening(b:Book,item:Item){
  if(!item.parent || item.type!=='account' || item.nature==='Crédito' || item.initial===undefined || item.initial<0)
    throw Error('Revisa el importe y la cuenta de origen.')
  const source=find(b,item.parent)
  if(!own(source)||source.initial!<item.initial || balances(b).balance[source.id]!<item.initial)
    throw Error('El importe supera el saldo inicial o directo. Inicia en cero para transferir después.')
  const initial=source.initial!-item.initial
  return b.items.map(i=>i===source?{...i,initial}:i)
}
