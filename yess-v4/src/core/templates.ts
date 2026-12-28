import {enabled,find,kinds,own,today,update,type Book,type Entry} from './ledger'
export type Template=Pick<Entry,'kind'|'account'|'category'|'to'|'person'|'tagIds'|'id'|'title'|'cents'> & {pin:boolean,instant:boolean}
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
  if(b.templates===undefined)return
  if(!Array.isArray(b.templates))throw Error('Plantillas inválidas.')
  const ids=new Set<string>()
  for(const t of b.templates){
    if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id)||!kinds.includes(t.kind)||typeof t.title!=='string'||!t.title.trim()||t.title.length>100||
       !Number.isSafeInteger(t.cents)||t.cents<0||t.cents>999999999999||typeof t.pin!=='boolean'||typeof t.instant!=='boolean'||t.instant&&!t.cents)
      throw Error('Revisa nombre, importe y modo de la plantilla.')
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
  validateTemplates({...b,templates:[t]})
  if([t.account,t.to??t.category,t.person].some(id=>id&&!enabled(b,find(b,id)))||t.tagIds?.some(id=>b.tags?.find(x=>x.id===id)?.archived))throw Error('Edita la plantilla para sustituir elementos archivados.')
  if(!t.to&&!['Ambos',t.kind].includes(find(b,t.category).scope??''))throw Error('Actualiza la categoría de la plantilla.')
  return {id:crypto.randomUUID(),date:today(),account:t.account,category:t.category,kind:t.kind,cents:t.cents,title:t.title,note:'',to:t.to,person:t.person,tagIds:t.tagIds}
}
export function instant(b:Book,t:Template){
  if(!t.instant||!t.cents)throw Error('Completa el formulario.')
  const e=draft(b,t)
  return {book:update(b,e.id,e),id:e.id}
}
