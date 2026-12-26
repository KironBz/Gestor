import {find,path,type Book,type Entry} from '../core/ledger'
import {pesos,safe} from './ui'

const dateFormat=new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric'})

export function movement(book:Book,e:Entry){
  const category=e.to?undefined:find(book,e.category)
  const label=category?path(book,category):'Transferencia'
  const account=path(book,find(book,e.account))+(e.to?' → '+path(book,find(book,e.to)):'')
  const date=dateFormat.format(new Date(e.date+'T12:00:00'))
  const sign=e.kind==='Ingreso'?'+':e.kind==='Gasto'?'−':''
  const context=e.title && e.title!==label?'<em>'+safe(label)+'</em>':''
  return '<button class="row movement"><b aria-hidden="true">'+safe(category?.emoji||'⇄')+'</b>'+
    '<span>'+safe(e.title||label)+context+'<em>'+safe(account)+' · '+date+'</em></span>'+
    '<strong data-kind="'+e.kind+'">'+sign+pesos(e.cents)+'</strong><i aria-hidden="true">›</i></button>'
}
