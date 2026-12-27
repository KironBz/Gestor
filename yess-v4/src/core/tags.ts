import type {Book,Entry} from './ledger'
export type Tag={id:string,name:string,emoji:string,color:string,archived?:boolean}
export function validateTags(b:Book){
  if(b.tags!==undefined&&!Array.isArray(b.tags))throw Error('Catálogo de etiquetas inválido.')
  const names=new Set<string>(),ids=new Set<string>()
  for(const t of b.tags??[]){
    if(!t||typeof t.id!=='string'||!t.id.trim()||ids.has(t.id)||typeof t.name!=='string'||!t.name.trim()||t.name.length>45||
      typeof t.emoji!=='string'||!t.emoji.trim()||t.emoji.length>12||typeof t.color!=='string'||!/^#[a-f0-9]{6}$/i.test(t.color)||
      t.archived!==undefined&&typeof t.archived!=='boolean')throw Error('Revisa el nombre, emoji y color de la etiqueta.')
    const key=t.name.trim().normalize().toLowerCase()
    if(names.has(key))throw Error('Ese nombre ya existe. Revisa también las archivadas.')
    names.add(key)
    ids.add(t.id)
  }
  for(const e of b.entries)if(e.tagIds!==undefined&&(!Array.isArray(e.tagIds)||e.tagIds.length>2||
    new Set(e.tagIds).size!==e.tagIds.length||e.tagIds.some(id=>!ids.has(id))))
    throw Error('Usa como máximo dos etiquetas distintas del catálogo.')
}
export function saveTag(b:Book,tag:Tag,position?:number){
  const tags=b.tags??[]
  const next={...b,tags:tags.some(x=>x.id===tag.id)?tags.map(x=>x.id===tag.id?tag:x):[...tags,tag],revision:b.revision+1}
  if(position!==undefined){
    const index=next.tags.indexOf(tag)
    next.tags.splice(index,1)
    next.tags.splice(position,0,tag)
  }
  validateTags(next)
  return next
}
export function assignTags(b:Book,entry:Entry,ids:string[]){
  if(!b.entries.includes(entry))throw Error('Vuelve a abrir el movimiento.')
  const next={...b,revision:b.revision+1,entries:b.entries.map(e=>e===entry?{...e,tagIds:[...ids]}:e)}
  validateTags(next)
  return next
}
export function matchesTags(e:{tagIds?:string[]},first='',second=''){
  return (!first||!!e.tagIds?.includes(first))&&(!second||!!e.tagIds?.includes(second))
}
