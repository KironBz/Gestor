import {notices,currentNotices} from '../core/serviceInsights'
import {readPref,dateLabel} from '../components/format'
import {$,input,pesos,safe} from '../components/ui'
import {today,type Book} from '../core/ledger'
import {calendar,totals,type Reminder} from '../core/calendar'
import {shift} from '../core/budgets'
import {month,moveMonth} from '../core/subscriptions'
import {onDay} from '../core/cards'
import './calendar.css'

const labels={notice:'Aviso',pay:'Pago',collect:'Cobro',renew:'Renovación',cut:'Corte',goal:'Meta'}
const local=(d:string)=>new Date(d+'T12:00:00')
const fmt=dateLabel
const relative=(d:string,now:string)=>d===now?'Hoy':d===shift(now,1)?'Mañana':fmt(d)
const amount=(e:Reminder)=>e.cents?pesos(e.cents):''
export function mountCalendar(get:()=>Book,open:(e:Reminder)=>void){
  const panel=$<HTMLDialogElement>('calendar')
  let monthly=false,m=month(today()),selected=''
  function change(mode:boolean,period=month(today())){
    monthly=mode
    m=period
    selected=''
    draw()
    panel.querySelector('.fields')!.scrollTop=0
  }
  $('calendarHome').onclick=()=>{
    input('calFilter').value=''
    panel.showModal()
    change(false)
  }
  $('agendaTab').onclick=()=>change(false)
  $('monthTab').onclick=()=>change(true)
  $('calPrev').onclick=()=>change(true,moveMonth(m,-1))
  $('calNext').onclick=()=>change(true,moveMonth(m,1))
  $('calAll').onclick=()=>change(true,m)
  $('calFilter').onchange=()=>{selected='';draw()}
  function draw(){
    const b=get(),now=today(),end=shift(now,29)
    const agenda=calendar(b,now,end,now,true)
    const previous=agenda.filter(e=>e.date<now)
    const first=agenda.find(e=>e.date>=now)
    const preview=previous.length?previous.length+' pendientes anteriores'+(first?' · '+relative(first.date,now)+' · '+first.title:''):first?
      relative(first.date,now)+' · '+labels[first.kind]+' · '+first.title+(first.cents?' · '+amount(first):''):'Sin eventos en los próximos 30 días'
    $('calendarHome').innerHTML='<span><strong>Calendario financiero</strong><em>'+safe(preview)+'</em></span><span>›</span>'
    if(!panel.open)return
    const filter=input('calFilter').value
    const reminders=monthly?notices(b,m+'-01',onDay(m,31)):[...currentNotices(b,now).map(x=>({...x,date:now})),...notices(b,shift(now,1),end)]
    const alerts=reminders.map(x=>({source:'service' as const,id:x.service.id,date:x.date,title:x.service.name,kind:'notice' as const,cents:0,info:x.label+' · '+fmt(x.due),due:x.due}))
    const entries:Reminder[]=[...(monthly?calendar(b,m+'-01',onDay(m,31),now):agenda),...alerts].filter(e=>!filter||filter===e.kind).sort((a,b)=>a.date.localeCompare(b.date))
    const shown=entries.filter(e=>monthly?!selected||e.date===selected:e.date>=now)
    const overdue=monthly?[]:entries.filter(e=>e.date<now)
    $('agendaTab').setAttribute('aria-pressed',String(!monthly))
    $('monthTab').setAttribute('aria-pressed',String(monthly))
    $('calRange').hidden=$('calGrid').hidden=!monthly
    $('calAll').hidden=!selected
    $('calMonth').textContent=local(m+'-01').toLocaleDateString('es-MX',{month:'long',year:'numeric'})
    $('calPeriod').textContent=monthly?selected?fmt(selected):'Todo el mes':'Próximos 30 días'
    if(monthly){
      const grid=$('calGrid')
      const monday=readPref('weekStart')==='Lunes'
      grid.innerHTML=(monday?'LMMJVSD':'DLMMJVS').split('').map(day=>'<span>'+day+'</span>').join('')
      const offset=(local(m+'-01').getDay()+(monday?6:0))%7
      for(let i=1;i<=Number(onDay(m,31).slice(-2));i++){
        const date=m+'-'+String(i).padStart(2,'0'),button=document.createElement('button')
        const events=entries.filter(e=>e.date===date)
        button.dataset.date=date
        if(i===1)button.style.gridColumnStart=String(offset+1)
        if(date===now)button.setAttribute('aria-current','date')
        button.setAttribute('aria-pressed',String(date===selected))
        button.setAttribute('aria-label',fmt(date)+' · '+events.length+' eventos')
        const dots=new Set(events.map(e=>e.kind==='pay'?'pay':e.kind==='collect'?'collect':'other'))
        button.innerHTML=i+'<span>'+[...dots].map(x=>'<i class="'+x+'"></i>').join('')+'</span>'
        button.onclick=()=>{selected=date===selected?'':date;draw();grid.querySelector<HTMLButtonElement>('[data-date="'+date+'"]')?.focus({preventScroll:true})}
        grid.append(button)
      }
    }
    const summary=totals(shown)
    $('calTotals').innerHTML='<div class="pay">Por pagar<strong>'+pesos(summary.pay)+'</strong></div>'+
      '<div class="collect">Por cobrar<strong>'+pesos(summary.collect)+'</strong></div>'+
      '<div class="other">Renovaciones<strong>'+pesos(summary.renew)+'</strong></div>'
    const list=$('calEvents')
    list.replaceChildren()
    function render(rows:Reminder[],parent:HTMLElement){
      let last=''
      for(const e of rows){
        if(e.date!==last){
          const date=document.createElement('h4')
          date.textContent=relative(e.date,now)
          parent.append(date)
          last=e.date
        }
        const btn=document.createElement('button')
        const late=e.date<now?(e.kind==='renew'?' · Por confirmar':e.kind==='pay'||e.kind==='collect'?' · Vencido':''):''
        btn.className='calEvent'
        btn.dataset.kind=e.kind
        btn.innerHTML='<span><small class="'+(e.kind==='pay'||e.kind==='collect'?e.kind:'other')+'">'+labels[e.kind]+late+'</small><strong>'+safe(e.title)+'</strong><em>'+safe(e.info)+'</em></span><strong>'+amount(e)+' ›</strong>'
        btn.onclick=()=>open(e.kind==='notice'?{...e,date:e.due||e.date}:e)
        parent.append(btn)
      }
    }
    if(overdue.length){
      const box=document.createElement('details')
      box.className='loanBox'
      const past=totals(overdue)
      box.innerHTML='<summary>Fechas anteriores · '+overdue.length+'</summary><em>Fuera del total de los próximos 30 días</em><em>Pagos '+pesos(past.pay)+' · Cobros '+pesos(past.collect)+' · Renovaciones '+pesos(past.renew)+'</em>'
      render(overdue,box)
      list.append(box)
    }
    render(shown,list)
    if(!shown.length){
      const empty=document.createElement('p')
      empty.textContent=selected?'Sin eventos para este día.':'Sin eventos en este periodo con el filtro actual.'
      list.append(empty)
      if(!filter&&!monthly&&!previous.length){
        empty.textContent='Sin eventos en los próximos 30 días. Aquí aparecerán tus compromisos con fecha.'
        const ops=document.createElement('div')
        ops.className='budgetOps'
        for(const [title,id] of [['Préstamos','loanHome'],['Tarjetas','cardHome'],['Suscripciones','serviceHome']] as const){
          const btn=document.createElement('button')
          btn.textContent=title
          btn.onclick=()=>$(id).click()
          ops.append(btn)
        }
        list.append(ops)
      }
    }
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw()})
  return {draw}
}
