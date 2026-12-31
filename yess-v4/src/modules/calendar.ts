import {readPref,dateLabel as fmt} from '../components/format'
import {$,input,pesos,safe} from '../components/ui'
import {today,path,find,type Book} from '../core/ledger'
import {calendar,type Reminder} from '../core/calendar'
import {dayBalance,outlook,range,timeline,totalsFor,type Row,type View} from '../core/timeline'
import {monthly,policy} from '../core/loans'
import {shift} from '../core/budgets'
import {month,moveMonth} from '../core/subscriptions'
import {onDay} from '../core/cards'
import {dayActions,planForm,type Actions} from './calendarActions'
import './calendar.css'

const labels:Record<string,string>={notice:'Aviso',pay:'Pago',collect:'Cobro',renew:'Renovación',cut:'Corte',goal:'Meta',in:'Ingreso',out:'Gasto',transfer:'Transferencia',loan:'Préstamo',payment:'Abono',expectedIn:'Ingreso',expectedOut:'Gasto',event:'Evento'}
const local=(d:string)=>new Date(d+'T12:00:00')
const caption=(d:string)=>local(d).toLocaleDateString('es-MX',{month:'long',year:'numeric'})
const val=(id:string)=>input(id).value
const el=(id:string)=>$<HTMLSelectElement>(id)
const line=(title:string,value:string,tone='')=>'<div class="'+tone+'">'+safe(title)+'<strong>'+safe(value)+'</strong></div>'
const terse=(n:number)=>n>=100000?+(n/100000).toFixed(1)+'k':String(+(n/100).toFixed(2))
const norm=(x:string)=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const fields=['calFilter','calAccount','calCategory','calPerson','calTag','calState','calQuery','calMin','calMax']
function matches(b:Book,r:Row){
  const e=r.entry,category=val('calCategory'),account=val('calAccount'),person=val('calPerson')
  const under=(id:string|undefined,parent:string)=>id===parent||!!id&&b.items.some(x=>x.id===id&&x.parent===parent)
  if(val('calFilter')&&val('calFilter')!==r.kind||val('calState')&&val('calState')!==r.state||input('calHide').checked&&r.state==='done')return false
  if(account&&!under(r.account,account)&&!under(e?.to,account))return false
  if(category&&!under(r.category,category)&&!e?.parts?.some(p=>under(p.category,category)))return false
  if(person&&person!==r.person&&!e?.parts?.some(p=>p.person===person))return false
  if(val('calTag')&&!e?.tagIds?.includes(val('calTag')))return false
  if(val('calMin')&&r.cents<Math.round(+val('calMin')*100)||val('calMax')&&r.cents>Math.round(+val('calMax')*100))return false
  return norm(r.title+' '+r.info).includes(norm(val('calQuery').trim()))
}
export function mountCalendar(get:()=>Book,open:(e:Reminder)=>void,actions:Actions){
  const panel=$<HTMLDialogElement>('calendar'),sheet=$<HTMLDialogElement>('calDay'),grid=$('calGrid')
  let view:View='month',anchor=today(),selected=''
  const monday=()=>readPref('weekStart')==='Lunes'
  function go(day:string,mode:View=view){
    if(!/^\d{4}-\d\d-\d\d$/.test(day)||day<'1900-01-01'||day>'2199-12-31')return
    anchor=day;view=mode;selected=''
    $('calPicker').hidden=true
    draw()
    panel.querySelector('.fields')!.scrollTop=0
  }
  function step(n:number){go(view==='week'?shift(anchor,7*n):moveMonth(anchor,n*(view==='month'?1:view==='half'?6:12))+'-01')}
  function clear(){fields.forEach(id=>input(id).value='');input('calHide').checked=false}
  $('calendarHome').onclick=()=>{
    clear()
    $('calOptions').hidden=true
    panel.showModal()
    go(today(),'month')
  }
  function filters(b:Book){
    for(const [id,title,type] of [['calAccount','Cuenta','account'],['calCategory','Categoría','category'],['calPerson','Persona','person'],['calTag','Etiqueta','tag']] as const){
      const select=el(id),old=select.value
      select.replaceChildren(new Option(title,''))
      if(type==='tag')for(const t of b.tags??[])select.add(new Option(t.name,t.id))
      else for(const a of b.items)if(a.type===type&&!a.owner)select.add(new Option(path(b,a),a.id))
      select.value=old
      if(select.selectedIndex<0)select.selectedIndex=0
    }
  }
  $('calFilters').onclick=()=>{$('calOptions').hidden=!$('calOptions').hidden}
  $('calClear').onclick=()=>{clear();draw()}
  for(const id of [...fields,'calHide'])$(id).oninput=draw
  $('calTabs').querySelectorAll('button').forEach(btn=>btn.onclick=()=>go(anchor,btn.dataset.view as View))
  $('calPrev').onclick=()=>step(-1)
  $('calNext').onclick=()=>step(1)
  $('calToday').onclick=()=>go(today())
  function pick(type:string){
    const field=input('calDate')
    $('calPicker').hidden=false
    field.type=type;field.value=type==='date'?anchor:month(anchor)
    field.min=type==='date'?'1900-01-01':'1900-01';field.max=type==='date'?'2199-12-31':'2199-12'
    field.focus()
  }
  $('calMonth').onclick=()=>pick('month')
  $('calJump').onclick=()=>pick('date')
  $('calGo').onclick=()=>{
    const field=input('calDate')
    if(!field.value||!field.reportValidity())return
    if(field.type==='month')go(field.value+'-01','month')
    else{go(field.value,'month');showDay(field.value)}
  }
  let startX=0,startY=0,skipClick=false
  grid.ontouchstart=e=>{startX=e.touches[0]!.clientX;startY=e.touches[0]!.clientY;skipClick=false}
  grid.ontouchend=e=>{
    const dx=e.changedTouches[0]!.clientX-startX,dy=e.changedTouches[0]!.clientY-startY
    if(Math.abs(dx)>48&&Math.abs(dx)>1.6*Math.abs(dy)){
      skipClick=true;step(dx<0?1:-1);setTimeout(()=>skipClick=false,350)
    }
  }
  $('calAll').onclick=()=>sheet.close()
  sheet.onclose=()=>{if(sheet.open)return;$('calRows').replaceChildren();selected='';if(panel.open)draw()}
  function showDay(d:string){
    selected=d
    anchor=d
    if(!sheet.open)sheet.showModal()
    draw()
    sheet.querySelector('.fields')!.scrollTop=0
  }
  function render(rows:Row[],host:HTMLElement){
    let last=''
    for(const r of rows){
      if(last!==r.date&&host.id!=='calRows'){
        const h=document.createElement('h4')
        h.textContent=r.date===today()?'Hoy':fmt(r.date);host.append(h);last=r.date
      }
      const btn=document.createElement('button')
      const status=r.state==='done'?r.info==='Omitido'?'Omitido':'Cubierto':r.state==='late'?'Pendiente anterior':r.state==='plan'?'Previsto':'Registrado'
      btn.className='calEvent';btn.dataset.kind=r.kind;btn.dataset.state=r.state
      btn.innerHTML='<span><small class="'+r.tone+'">'+labels[r.kind]+' · '+status+'</small><strong>'+safe(r.title)+'</strong><em>'+safe(r.info)+'</em></span><strong class="'+r.tone+'">'+(r.cents?pesos(r.cents):'')+' ›</strong>'
      btn.onclick=()=>{
        if(r.term)actions.period(r.term,r.date)
        else if(r.entry)actions.entry(r.entry.kind,r.date,r.entry)
        else if(r.plan)planForm(get(),r.date,actions,r.plan)
        else if(r.reminder)open(r.reminder.kind==='notice'?{...r.reminder,date:r.reminder.due||r.date}:r.reminder)
      }
      host.append(btn)
    }
  }
  function draw(){
    const b=get(),now=today(),upcoming=calendar(b,now,shift(now,29),now,true)
    const previous=upcoming.filter(e=>e.date<now),next=upcoming.find(e=>e.date>=now)
    $('calendarHome').innerHTML='<span><strong>Calendario financiero</strong><em>'+safe((previous.length?previous.length+' anteriores · ':'')+(next?fmt(next.date)+' · '+next.title:'Ver movimientos y previsiones'))+'</em></span><span>›</span>'
    if(!panel.open)return
    filters(b)
    const {start,end}=range(anchor,view,monday()),all=timeline(b,start,end,now),rows=all.filter(r=>matches(b,r))
    const filtered=fields.some(id=>val(id))||input('calHide').checked
    $('calFilters').textContent=filtered?'Filtros •':'Filtros'
    $('calTabs').querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.view===view)))
    $('calMonth').textContent=view==='week'?fmt(start)+' – '+fmt(end):view==='month'?caption(start):view==='year'?start.slice(0,4):(start.endsWith('01-01')?'Enero – junio ':'Julio – diciembre ')+start.slice(0,4)
    $('calPeriod').textContent=rows.length+' eventos'
    const late=$('calLate')
    const past=previous.map(r=>({reminder:r,...r,state:'late',tone:'pending',person:b.entries.find(x=>x.id===r.id)?.person,
      account:r.source==='card'?r.id:r.source==='service'?b.subscriptions?.find(x=>x.id===r.id)?.account:b.entries.find(x=>x.id===r.id)?.account} as Row))
    for(const p of b.calendarPlans??[])if(!p.entry&&p.date<now&&p.cents)past.push({date:p.date,plan:p,title:p.title,info:'Por confirmar',cents:p.cents,kind:p.kind==='Ingreso'?'expectedIn':p.kind==='Gasto'?'expectedOut':'event',state:'late',tone:'pending'})
    const pending=past.filter(r=>matches(b,r)).sort((a,z)=>a.date.localeCompare(z.date))
    late.replaceChildren()
    if(pending.length){
      const block=document.createElement('details')
      block.innerHTML='<summary>Pendientes anteriores · '+pending.length+'</summary>'
      render(pending,block);late.append(block)
    }
    grid.replaceChildren()
    const wide=view==='half'||view==='year'
    grid.classList.toggle('months',wide)
    if(wide){
      for(let m=month(start);m<=month(end);m=moveMonth(m,1)){
        const btn=document.createElement('button'),bucket=rows.filter(x=>month(x.date)===m),t=totalsFor(bucket)
        btn.dataset.month=m
        btn.innerHTML='<strong>'+caption(m+'-01').split(' ')[0]+'</strong><em>'+bucket.length+' eventos</em><small class="collect">+'+pesos(t.income)+'</small><small class="pay">−'+pesos(t.expense)+'</small><small class="pending">Por pagar '+pesos(t.pay+t.renew)+'</small>'
        btn.onclick=()=>{if(!skipClick)go(m+'-01','month')}
        grid.append(btn)
      }
    }else{
      grid.innerHTML=(monday()?'LMMJVSD':'DLMMJVS').split('').map(day=>'<span>'+day+'</span>').join('')
      for(let d=start;d<=end;d=shift(d,1)){
        const date=d,events=rows.filter(e=>e.date===date),btn=document.createElement('button'),t=totalsFor(events)
        const net=t.income-t.expense
        btn.dataset.date=date
        if(d===start)btn.style.gridColumnStart=String((local(start).getDay()+(monday()?6:0))%7+1)
        if(date===now)btn.setAttribute('aria-current','date')
        btn.setAttribute('aria-pressed',String(date===selected))
        btn.setAttribute('aria-label',fmt(date)+' · '+events.length+' eventos · Neto '+pesos(net))
        btn.innerHTML=String(Number(date.slice(-2)))+
          '<span>'+[...new Set(events.map(e=>e.tone))].map(x=>'<i class="'+x+'"></i>').join('')+'</span>'+
          (t.income||t.expense?'<small class="calNet '+(net<0?'pay':'collect')+'">'+(net<0?'−':net>0?'+':'')+terse(Math.abs(net))+'</small>':'')+
          (t.income?'<small class="calFull collect">+'+pesos(t.income)+'</small>':'')+(t.expense?'<small class="calFull pay">−'+pesos(t.expense)+'</small>':'')
        btn.onclick=()=>{if(!skipClick)showDay(date)}
        grid.append(btn)
      }
    }
    const t=totalsFor(rows),o=outlook(b,start,end,now)
    $('calTotals').innerHTML=line('Ingresos',pesos(t.income),'collect')+line('Gastos',pesos(t.expense),'pay')+line('Neto registrado',pesos(t.income-t.expense))+
      line('Por pagar',pesos(t.pay),'pending')+line('Por cobrar',pesos(t.collect),'collect')+line('Renovaciones',pesos(t.renew),'other')+
      (o?line(end>now?'Cierre previsto':'Saldo al cierre',pesos(o.close))+line('Días en negativo',String(o.negative.length),o.negative.length?'pay':''):'')+
      (o?.negative.length?'<small>'+o.negative.map(d=>fmt(d)).join(' · ')+'</small>':'')
    const first=upcoming.find(x=>x.date>=now&&['pay','renew'].includes(x.kind))
    $('calLimit').innerHTML=line('Próximo pago · 30 días',first?fmt(first.date)+' · '+first.title:'Ninguno')+
      line('Compromisos · '+caption(anchor),pesos(monthly(b,month(anchor)).total)+' / '+pesos(policy(b).limit))+
      '<small>El cierre usa dinero propio y compromisos del libro completo, sin cobros de préstamos futuros. Las transferencias, el crédito y los ajustes pueden hacer que el saldo varíe distinto al neto registrado. Los filtros afectan los eventos, no la proyección.</small>'
    const list=$('calEvents')
    list.replaceChildren()
    if(!rows.length){
      list.innerHTML='<p class="help">Sin eventos para esta selección.</p>'
      if(!filtered){
        const btn=document.createElement('button')
        btn.textContent='Suscripciones';btn.onclick=()=>$('serviceHome').click()
        list.append(btn)
      }
    }
    if(!wide)render(rows,list)
    if(sheet.open&&selected){
      const entries=rows.filter(r=>r.date===selected),real=entries.filter(r=>r.state==='real'),planned=entries.filter(r=>r.state!=='real')
      $('calDayHeading').textContent=fmt(selected)
      const body=$('calRows'),n=totalsFor(real)
      body.replaceChildren()
      $('calNumbers').innerHTML=''
      if(selected<=now){
        const balance=dayBalance(b,selected)
        $('calNumbers').innerHTML=line('Saldo inicial propio',pesos(balance.opening))+line('Ingresos',pesos(n.income),'collect')+line('Gastos',pesos(n.expense),'pay')+
          line('Transferencias',pesos(n.transfer),'other')+line('Saldo final propio',pesos(balance.close))+
          (balance.accounts.length?'<details><summary>Cuentas utilizadas · saldo final</summary>'+balance.accounts.map(x=>line(x.name,pesos(x.cents))).join('')+'</details>':'')
      }
      dayActions(b,selected,actions)
      if(selected>now){const projection=outlook(b,selected,selected,now);if(projection)$('calNumbers').innerHTML=line('Saldo propio previsto al cierre',pesos(projection.close))}
      if(real.length){body.insertAdjacentHTML('beforeend','<h4>Registrado</h4>');render(real,body)}
      if(planned.length){body.insertAdjacentHTML('beforeend','<h4>Calendario</h4>');render(planned,body)}
      if(!entries.length)body.textContent='Sin eventos para este día.'
    }
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw()})
  return {draw}
}
