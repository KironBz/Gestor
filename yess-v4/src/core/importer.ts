import {balances,validate,amount,find,own,type Book,type Item,type Entry} from './ledger'
import {schedule} from './loans'
import {preview} from './preview'
import schema from './book.schema.json' with {type:'json'}

type RecordRow=Record<string,unknown>
type Shape={type:string,properties?:Record<string,Shape>,items?:Shape,required?:string[],additionalProperties?:Shape|boolean,pattern?:string,minimum?:number,maximum?:number,enum?:unknown[]}
function check(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg)}
function shape(value:unknown,s:Shape,path:string){
  const error='Campo inválido en '+path
  if(s.type==='object'){
    check(value&&typeof value==='object'&&!Array.isArray(value),error)
    for(const k of s.required||[])check(Object.hasOwn(value,k),'Falta '+path+'.'+k)
    for(const [key,v] of Object.entries(value)){
      const field=s.properties&&Object.hasOwn(s.properties,key)?s.properties[key]:s.additionalProperties
      check(field&&typeof field==='object'&&(!s.additionalProperties||/^\d{4}-\d\d-\d\d$/.test(key)),'Campo desconocido en '+path+'.'+key)
      shape(v,field,path+'.'+key)
    }
  }else if(s.type==='array'){
    check(Array.isArray(value),error)
    value.forEach((v,i)=>shape(v,s.items!,path+'['+i+']'))
  }else{
    check(s.type==='integer'?Number.isSafeInteger(value):typeof value===s.type,error)
    if(s.pattern)check(new RegExp(s.pattern).test(String(value)),error)
    if(s.enum)check(s.enum.includes(value),error)
    if(typeof value==='number')check(Number.isFinite(value)&&value>=(s.minimum??-Infinity)&&value<=(s.maximum??Infinity),error)
  }
}
export function native(data:unknown){
  shape(data,schema as Shape,'libro')
  const b=data as Book
  const ids=new Set(b.items.map(a=>a.id))
  for(const [i,e] of b.entries.entries()){
    for(const id of [e.account,e.to,e.person,e.loan||e.to?undefined:e.category])if(id)check(ids.has(id),'Referencia inexistente en entries['+i+'] · '+id)
    if(e.loan)check(!e.loan.opening||!e.loan.waived,'Origen de préstamo inválido en '+e.id)
    if(e.review)check(!e.loan&&!e.claim&&!e.terms&&!e.parts&&!e.to,'Revisión incompatible en '+e.id)
    if(e.terms)check(!e.to&&!e.loan&&isDate(e.terms.from),'Plan inválido en '+e.id)
    if(e.loan?.opening?.purchase)check(e.loan.opening.purchase.trim(),'Falta la compra vinculada.')
  }
  for(const a of b.items){
    if(a.type==='account')check(a.initial!==undefined&&a.nature,'Falta initial o nature en '+a.id)
    if(a.type==='category')check(a.scope,'Falta scope en '+a.id)
  }
  for(const a of b.items)if(a.card)check(isDate(a.card.since)&&Object.keys(a.card.minimums).every(isDate),'Revisa las fechas de '+a.name)
  return validate(b)
}
function isDate(d:string){return Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d}
const str=(x:unknown)=>typeof x==='string'?x.trim():''
const money=(x:unknown)=>amount(String(x),true)
const addGroup=(map:Map<string,RecordRow[]>,key:string,r:RecordRow)=>map.set(key,[...(map.get(key)||[]),r])
export function parseBook(text:string){
  const json=text.replace(/^\uFEFF/,'')
  const d=JSON.parse(json)
  const warnings:string[]=[]
  if(d?.version===4)return {book:native(d),warnings,legacy:false}
  const audit=preview(json)
  const items:Item[]=[],entries:Entry[]=[]
  const rows=(key:string):RecordRow[]=>d[key]
  const aid=(x:unknown)=>'a-'+String(x),pid=(x:unknown)=>'p-'+String(x),cid=(x:unknown)=>'c-'+String(x)
  const names=new Set<string>()
  function add(type:Item['type'],id:string,name:string,emoji:string,extra:Partial<Item>,color?:unknown){
    let label=name||id,k=2
    while(names.has(type+':'+label.toLowerCase()))label=(name||id)+' ('+(k++)+')'
    if(label!==name)warnings.push('Nombre ajustado · '+label)
    names.add(type+':'+label.toLowerCase())
    const a:Item={id,type,name:label,emoji,color:/^#[0-9a-f]{6}$/i.test(str(color))?str(color):'#689bd8',...extra}
    items.push(a)
    return a
  }
  for(const p of rows('personas'))add('person',pid(p.id),str(p.nombre),'👤',{role:str(p.tipo)||'Ambos'})
  for(const c of rows('categorias'))add('category',cid(c.id),str(c.nombre),'🏷️',{scope:c.tipoPermitido==='Egreso'?'Gasto':c.tipoPermitido==='Ingreso'?'Ingreso':'Ambos'})
  for(const a of rows('cuentas')){
    const initial=money(a.saldoInicial),vis=a.visibilidad
    const owner=vis==='Ajeno'?'custody-'+a.id:undefined
    if(owner){
      add('person',owner,'Por identificar · '+str(a.nombre),'👤',{role:'Ninguno'})
      warnings.push('Resguardo sin titular confirmado · '+str(a.nombre))
    }
    add('account',aid(a.id),str(a.nombre),'💳',{nature:vis==='Ahorro'?'Ahorro':vis==='Transporte'?'Transporte':'Otra',hidden:vis==='Oculto',initial,owner},a.color)
  }
  const first=items.find(a=>a.type==='account'&&own(a)&&!a.hidden)||items.find(a=>a.type==='account'&&own(a))
  check(first,'No hay una cuenta propia para usar como principal.')
  for(const name of ['Transporte','Otro'])if(!items.some(x=>x.type==='category'&&x.name===name))add('category','default-'+name,name,name==='Otro'?'🏷️':'🚇',{scope:'Ambos'})
  const transfers=new Map<string,RecordRow[]>(),loans=new Map<string,RecordRow[]>()
  const acct=(m:RecordRow)=>items.find(x=>x.id===aid(m.cuentaId))!
  const person=(m:RecordRow)=>items.find(x=>x.id===pid(m.personaId))?.id
  function base(m:RecordRow):Entry{
    return {id:'m-'+m.id,kind:m.tipo==='Egreso'?'Gasto':'Ingreso',date:str(m.fechaOcurrido).slice(0,10),account:aid(m.cuentaId),cents:money(m.monto),
      category:'Financiamiento',title:str(m.descripcion),note:[str(m.referenciaAuto),m.metaId?'Meta '+m.metaId:''].filter(Boolean).join(' · '),person:person(m)}
  }
  function ordinary(m:RecordRow,reason=''){
    const e=base(m)
    let cat=items.find(x=>x.id===cid(m.categoriaId))||items.find(x=>x.type==='category'&&x.name===str(m.categoria))
    if(!cat)cat=add('category','fallback-'+items.length,str(m.categoria)||'Sin categoría','🏷️',{scope:'Ambos'})
    if(cat.scope!==e.kind&&cat.scope!=='Ambos'){warnings.push('Categoría habilitada para ambos tipos · '+cat.name);cat.scope='Ambos'}
    e.category=cat.id
    if(reason){
      e.review=reason
      e.note=[e.note,m.montoFinal?'Total v2 '+m.montoFinal:'',m.plazos?'Plazos v2 '+m.plazos:''].filter(Boolean).join(' · ')
      warnings.push(e.id+' · '+reason+' · '+e.note)
    }
    if(m.personaId&&!e.person)warnings.push(e.id+' · Persona ausente '+m.personaId)
    if(m.categoriaId&&!items.some(i=>i.id===cid(m.categoriaId)))warnings.push(e.id+' · Categoría resuelta por nombre '+cat.name)
    entries.push(e)
  }
  for(const m of rows('movimientos')){
    const cat=str(m.categoria)
    if(cat==='Transferencia')addGroup(transfers,str(m.fechaOcurrido).slice(0,10)+'/'+money(m.monto),m)
    else if(['Préstamo','Pago','Cargo','Abono'].includes(cat)){
      if((m.tipo==='Ingreso')!==['Préstamo','Abono'].includes(cat)){ordinary(m,'Sentido de deuda incompatible');continue}
      const ref=str(m.referenciaAuto)
      if(!ref||!person(m))ordinary(m,'Deuda sin persona o referencia')
      else addGroup(loans,JSON.stringify([['Préstamo','Pago'].includes(cat),ref,person(m)]),m)
    }else ordinary(m)
  }
  for(const group of transfers.values()){
    const from=group.find(m=>m.tipo==='Egreso'),to=group.find(m=>m.tipo==='Ingreso')
    if(group.length!==2||!from||!to||acct(from)===acct(to)||acct(from).owner!==acct(to).owner){
      group.forEach(m=>ordinary(m,'Transferencia sin pareja inequívoca'));continue
    }
    entries.push({...base(from),kind:'Transferencia',to:aid(to.cuentaId),category:'Transferencia',note:[base(from).note,'Destino v2 '+to.id].join(' · ')})
  }
  for(const group of loans.values()){
    const origins=group.filter(m=>m.categoria==='Préstamo'||m.categoria==='Cargo')
    const m=origins[0],payments=group.filter(x=>x!==m).sort((x,y)=>str(x.fechaOcurrido).localeCompare(str(y.fechaOcurrido)))
    const total=m?money(m.montoFinal??m.monto):0
    if(!m||origins.length!==1||group.some(x=>!own(acct(x)))||total<money(m.monto)||payments.some(x=>base(x).date<base(m).date)||payments.reduce((n,x)=>n+money(x.monto),0)>total){
      group.forEach(x=>ordinary(x,'Deuda con vínculo o importe por revisar'));continue
    }
    const start=base(m),count=Number(m.plazos||0)
    const plan=count>0&&count<=600&&Number.isInteger(count)&&count<=total?schedule(total,count,start.date,'Mensual'):[]
    if(count&&!plan.length)warnings.push(start.id+' · Plazos no válidos, cobro libre.')
    const id=start.id
    start.loan={id,fee:0,opening:{type:m.categoria==='Préstamo'?'Me prestaron':'Yo presté',final:total,plan}}
    entries.push(start)
    let left=total,fees=total-start.cents
    for(const x of payments){
      const e=base(x),fee=Math.round(fees*e.cents/left)
      e.loan={id,fee}
      entries.push(e)
      left-=e.cents;fees-=fee
    }
  }
  if(d.metas.length)warnings.push(d.metas.length+' metas conservadas. Las pendientes se muestran en Deseos.')
  const goals=rows('metas').map(g=>({id:str(g.id),name:str(g.nombre),target:money(g.montoObjetivo??0),priority:Number(g.prioridad||0),completed:g.completada===true,archived:g.archivada===true}))
  entries.reverse().sort((a,b)=>b.date.localeCompare(a.date))
  const book=native(JSON.parse(JSON.stringify({version:4,revision:0,items,entries,primary:first.id,goals})))
  const {balance}=balances(book)
  rows('cuentas').forEach((a,i)=>check(balance[aid(a.id)]===audit.accounts[i]!.cents,'Saldo distinto en '+a.nombre))
  return {book,warnings,legacy:true}
}
