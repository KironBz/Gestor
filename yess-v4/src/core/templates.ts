import {habits,type Memory} from './habits'
import {balances,enabled,find,kinds,own,today,update,type Book,type Entry} from './ledger'
export type Bundle={id:string,title:string,pin:boolean,lines:{ref:string,include:boolean}[]}
export const ruleNames={amount:'Importe',account:'Cuenta',category:'Categoría',to:'Destino',person:'Persona',tags:'Etiquetas',note:'Notas',title:'Título'}
export type Field=keyof typeof ruleNames
export type Rules=Partial<Record<Field,'ask'|'auto'|'empty'|'fixed'>>
export type Template=Pick<Entry,'kind'|'account'|'category'|'to'|'person'|'tagIds'|'id'|'title'|'cents'> & {pin:boolean,instant:boolean,complete?:boolean,rules?:Rules,note?:string}
export function templates(b:Book):Template[]{
  if(b.templates)return b.templates
  const result:Template[]=[]
  for(const kind of ['Ingreso','Gasto'] as const){
    const list=b.items.filter(x=>x.type==='category'&&enabled(b,x)&&(x.scope==='Ambos'||x.scope===kind))
    const category=list.find(x=>x.name==='Transporte')??list.find(x=>x.name==='Otro')??list[0]
    if(category)result.push({id:kind==='Ingreso'?'income':'expense',account:b.primary,kind,category:category.id,cents:kind==='Ingreso'?5000:1000,title:category.name,pin:true,instant:false})
  }
  return result
}
export function validateTemplates(b:Book){
  if(b.bundles!==undefined){
    if(!Array.isArray(b.bundles))throw Error('Grupos inválidos.')
    const seen=new Set<string>()
    for(const g of b.bundles){
      if(!g||!g.id||typeof g.id!=='string'||seen.has(g.id)||typeof g.title!=='string'||!g.title.trim()||g.title.length>70||typeof g.pin!=='boolean'||!Array.isArray(g.lines)||g.lines.length<2||
         g.lines.some(l=>!l||typeof l.include!=='boolean'||!b.templates?.some(t=>t.id===l.ref)))
        throw Error('Revisa el grupo y sus plantillas vinculadas.')
      seen.add(g.id)
    }
  }
  if(b.templates===undefined)return
  if(!Array.isArray(b.templates))throw Error('Plantillas inválidas.')
  const ids=new Set<string>()
  for(const t of b.templates){
    if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id)||!kinds.includes(t.kind)||typeof t.title!=='string'||!t.title.trim()||t.title.length>100||
       !Number.isSafeInteger(t.cents)||t.cents<0||t.cents>999999999999||typeof t.pin!=='boolean'||typeof t.instant!=='boolean'||t.instant&&!t.cents)
      throw Error('Revisa nombre, importe y modo de la plantilla.')
    if(t.complete!==undefined&&typeof t.complete!=='boolean'||t.note!==undefined&&(typeof t.note!=='string'||t.note.length>350)||t.instant&&t.complete)throw Error('Revisa el modo de registro.')
    for(const [key,mode] of Object.entries(t.rules??{})){
      if(!Object.hasOwn(ruleNames,key)||!['fixed','auto','ask','empty'].includes(mode)||
        mode==='empty'&&!['title','person','tags','note'].includes(key)||
        mode==='auto'&&(t.kind==='Transferencia'||['note','title','to'].includes(key))||
        t.instant&&(mode==='ask'||mode==='auto'))throw Error('La plantilla instantánea requiere datos definidos. Revisa los campos.')
    }
    ids.add(t.id)
    const account=find(b,t.account)
    if(account.type!=='account'||!own(account)||account.card)throw Error('Selecciona una cuenta propia sin crédito.')
    if(t.kind==='Transferencia'){
      const dest=find(b,t.to!)
      if(t.to===t.account||dest.type!=='account'||!own(dest)||dest.card||t.person||t.category!=='Transferencia')throw Error('Selecciona otro destino propio.')
    }else if(t.to||find(b,t.category).type!=='category'||t.person&&find(b,t.person).type!=='person')throw Error('Verifica la categoría o persona.')
    if(t.tagIds!==undefined&&(!Array.isArray(t.tagIds)||new Set(t.tagIds).size!==t.tagIds.length||t.tagIds.length>2||t.tagIds.some((id:string)=>!b.tags?.some(x=>x.id===id))))throw Error('Elige hasta dos etiquetas.')
  }
}
export function draft(b:Book,t:Template):Entry{
  validateTemplates({...b,bundles:undefined,templates:[t]})
  if([t.account,t.to??t.category,t.person].some(id=>id&&!enabled(b,find(b,id)))||t.tagIds?.some(id=>b.tags?.find(x=>x.id===id)?.archived))throw Error('Edita la plantilla para sustituir elementos archivados.')
  if(!t.to&&!['Ambos',t.kind].includes(find(b,t.category).scope??''))throw Error('Actualiza la categoría de la plantilla.')
  return {id:crypto.randomUUID(),date:today(),account:t.account,category:t.category,kind:t.kind,cents:t.cents,title:t.rules?.title==='empty'?'':t.title,note:t.rules?.note==='empty'?'':t.note??'',to:t.to,person:t.rules?.person==='empty'?undefined:t.person,tagIds:t.rules?.tags==='empty'?[]:t.tagIds}
}
export function instant(b:Book,t:Template){
  if(!t.instant||!t.cents)throw Error('Completa el formulario.')
  const e=draft(b,t)
  return {book:post(b,[e]),id:e.id}
}

export function resolve(b:Book,t:Template,memory:Memory){
  const e=draft(b,t),ask=new Set<Field>()
  const h=Object.values(t.rules??{}).includes('auto')?habits(b,t.kind,t.title,memory,today()):undefined
  for(const [field,mode] of Object.entries(t.rules??{}) as [Field,string][]){
    if(mode==='ask')ask.add(field)
    if(mode!=='auto')continue
    const value=h?.advice.find(a=>a.field===field&&a.auto)?.value
    if(field==='tags'&&h&&h.count>=3&&h.choices.every(p=>JSON.stringify(p.entry.tagIds??[])===JSON.stringify(h.choices[0]?.entry.tagIds??[])))
      e.tagIds=h.choices[0]?.entry.tagIds??[]
    else if(!value)ask.add(field)
    else if(field==='amount')e.cents=Math.round(Number(value)*100)
    else if(field==='category'||field==='account'||field==='person')e[field]=value
  }
  if(!e.cents)ask.add('amount')
  if(ask.has('amount'))e.cents=0
  if(ask.has('person'))delete e.person
  if(ask.has('tags'))e.tagIds=[]
  if(ask.has('note'))e.note=''
  if(ask.has('title'))e.title=''
  return {e,ask}
}

// Valida una copia de trabajo completa antes de publicar un solo cambio.
export function post(b:Book,rows:Entry[],name?:string){
  if(!rows.length)throw Error('Elige al menos una operación.')
  let next=b
  const batch=name?crypto.randomUUID():undefined
  for(const row of rows){
    if(next.entries.some(x=>x.id===row.id))throw Error('Esta operación ya está registrada.')
    const e=batch?{...row,batch,batchName:name}:row
    if(e.to&&find(next,e.to).envelope&&!find(next,e.account).reserved&&e.cents>balances(next).balance[e.account]!)
      throw Error('Saldo insuficiente para transferir al sobre.')
    next=update(next,e.id,e)
  }
  return {...next,revision:b.revision+1}
}
