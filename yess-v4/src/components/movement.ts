import {chips} from './tags'
import {find,path,type Book,type Entry} from '../core/ledger'
import {pesos,safe} from './ui'

const dateFormat=new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric'})

export function movement(book:Book,e:Entry){
  if(e.loan){
    const l=e.loan
    const action=l.waived?'Condonación':l.pair?'Compensación':l.opening?l.opening.type:e.kind==='Ingreso'?'Cobro':'Abono'
    const who=find(book,e.person!).name
    const target=e.account?path(book,find(book,e.account)):'Sin flujo de efectivo'
    const title=action+' · '+who+(action===e.title?'':' · '+e.title)
    const sign=!e.account?'':e.kind==='Ingreso'?'+':'−'
    return '<button class="row movement"><b>🤝</b><span>'+safe(title)+'<em>'+safe(target)+' · '+dateFormat.format(new Date(e.date+'T12:00:00'))+'</em>'+chips(book,e.tagIds)+'</span><strong data-kind="Financiamiento">'+sign+pesos(e.cents)+'</strong><i>›</i></button>'
  }
  const category=e.to?undefined:find(book,e.category)
  const label=e.parts?'Compra dividida · '+e.parts.length+' partes':category?path(book,category):'Transferencia'
  const account=path(book,find(book,e.account))+(e.to?' → '+path(book,find(book,e.to)):'')
  const date=dateFormat.format(new Date(e.date+'T12:00:00'))
  const sign=e.kind==='Ingreso'?'+':e.kind==='Gasto'?'−':''
  const link=e.parts?'<em>'+safe(e.parts.map(p=>p.title||find(book,p.category).name).join(' · '))+'</em>':e.review?'<em>Revisar · '+safe(e.review)+'</em>':e.claim?'<em>Para '+safe(find(book,e.person!).name)+' · '+e.claim.weight+' % inicial</em>':''
  const plan=e.terms?'<em>'+e.terms.count+(e.terms.fee?' meses · total '+pesos(e.cents+e.terms.fee):' MSI')+(e.terms.from!==e.date?' · Diferida':'')+'</em>':''
  const context=e.title && e.title!==label?'<em>'+safe(label)+'</em>':''
  return '<button class="row movement"><b aria-hidden="true">'+safe(category?.emoji||'⇄')+'</b>'+
    '<span>'+safe(e.title||label)+context+link+plan+(e.renewal?'<em>Suscripción · '+safe(e.renewal.period)+'</em>':'')+'<em>'+safe(account)+' · '+date+'</em>'+chips(book,e.tagIds)+'</span>'+
    '<strong data-kind="'+(e.claim?'Financiamiento':e.kind)+'">'+sign+pesos(e.cents)+'</strong><i aria-hidden="true">›</i></button>'
}
