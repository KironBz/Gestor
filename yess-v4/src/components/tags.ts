import {safe} from './ui'
import type {Book} from '../core/ledger'
import type {Tag} from '../core/tags'
export function chip(t:Tag){
  return '<small class="tagChip" style="--ink:'+t.color+'">'+safe(t.emoji+' '+t.name)+'</small>'
}
export function chips(b:Book,ids?:string[]){
  return (ids??[]).map(id=>b.tags?.find(t=>t.id===id)).map(t=>t?chip(t):'').join('')
}
export function tagOptions(b:Book,el:HTMLSelectElement,except=''){
  const prev=el.value
  const tags=(b.tags??[]).filter(t=>t.id!==except)
  el.replaceChildren(new Option(except?'Cualquiera':'Todas',''),...tags.map(t=>new Option(t.emoji+' '+t.name+(t.archived?' · Archivada':''),t.id)))
  if(tags.some(t=>t.id===prev))el.value=prev
}
