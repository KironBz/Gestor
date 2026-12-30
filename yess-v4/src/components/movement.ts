import {owners} from '../core/custody'
import {chips} from './tags'
import {find,path,type Book,type Entry} from '../core/ledger'
import {pesos,safe} from './ui'

import {shift} from '../core/budgets'
import {dateLabel} from './format'

export function movement(book:Book,e:Entry,grouped=false){
  const stamp=(grouped?'':' · '+dateLabel(e.date))+(e.time?' · '+safe(e.time):'')
  if(e.loan){
    const l=e.loan
    const action=l.increase?'Ampliación':l.waived?'Condonación':l.pair?'Compensación':l.opening?l.opening.type:e.kind==='Ingreso'?'Cobro':'Abono'
    const who=find(book,e.person!).name
    const target=e.account?path(book,find(book,e.account)):'Sin flujo de efectivo'
    const title=l.shares?e.title+' · '+who:action+' · '+who+(action===e.title?'':' · '+e.title)
    const sign=!e.account?'':e.kind==='Ingreso'?'+':'−'
    return '<button class="row movement"><b>🤝</b><span>'+safe(title)+'<em>'+safe(target)+stamp+'</em>'+chips(book,e.tagIds)+'</span><strong data-kind="Financiamiento">'+sign+pesos(e.cents)+'</strong><i>›</i></button>'
  }
  const category=e.to?undefined:find(book,e.category)
  const label=e.parts?'Compra dividida · '+e.parts.length+' partes':category?path(book,category):find(book,e.account).card?'Disposición de crédito':'Transferencia'
  const account=path(book,find(book,e.account))+(e.to?' → '+path(book,find(book,e.to)):'')
  const sign=e.kind==='Ingreso'?'+':e.kind==='Gasto'?'−':''
  const held=owners(book,e)
  const badge=held.length?'<em class="custodyLabel">Ajeno · '+safe([...new Set(held)].map(id=>find(book,id).name).join(' → '))+'</em>':''
  const link=e.parts?'<em>'+safe(e.parts.map(p=>p.title||find(book,p.category).name).join(' · '))+'</em>':e.review?'<em>Revisar · '+safe(e.review)+'</em>':e.claim?'<em>Para '+safe(find(book,e.person!).name)+' · '+e.claim.weight+' % inicial</em>':''
  const plan=e.terms?.count===1?'<em>Comisión · '+pesos(e.terms.fee)+'</em>':e.terms?'<em>'+e.terms.count+(e.terms.fee?' meses · total '+pesos(e.cents+e.terms.fee):' MSI')+(e.terms.from!==e.date?' · Diferida':'')+'</em>':''
  const context=e.title && e.title!==label?'<em>'+safe(label)+'</em>':''
  return '<button class="row movement"><b aria-hidden="true">'+safe(category?.emoji||'⇄')+'</b>'+
    '<span>'+safe(e.title||label)+badge+context+link+plan+(e.renewal?'<em>Suscripción · '+safe(e.renewal.period)+'</em>':'')+'<em>'+safe(account)+stamp+'</em>'+chips(book,e.tagIds)+'</span>'+
    '<strong data-kind="'+(e.claim?'Financiamiento':e.kind)+'">'+sign+pesos(e.cents)+'</strong><i aria-hidden="true">›</i></button>'
}

const longDay=new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
const monthYear=new Intl.DateTimeFormat('es-MX',{month:'long',year:'numeric',timeZone:'UTC'})
const upper=(s:string)=>s[0]!.toUpperCase()+s.slice(1)
export const monthName=(s:string)=>upper(monthYear.format(new Date(s+'-01T12:00Z')))
export function byDay(book:Book,rows:Entry[],today:string){
  const yesterday=shift(today,-1)
  const days=new Map<string,Entry[]>()
  for(const row of rows){
    if(!days.has(row.date))days.set(row.date,[])
    days.get(row.date)!.push(row)
  }
  return [...days].map(([date,items])=>{
    const label=upper(longDay.format(new Date(date+'T12:00Z')))
    const relative=date===today?'Hoy':date===yesterday?'Ayer':''
    return '<section class="dayGroup"><h4>'+(relative?'<span>'+relative+'</span>':'')+
      '<time datetime="'+date+'">'+safe(label)+'</time></h4><div class="panel">'+
      items.map(e=>movement(book,e,true)).join('')+'</div></section>'
  }).join('')
}
