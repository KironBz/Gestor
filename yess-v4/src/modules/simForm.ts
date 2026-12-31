import {$,input,pesos,safe} from '../components/ui'
import {amount,today,type Book} from '../core/ledger'
import {activeSeries} from '../core/serviceInsights'
import {chain,month,moveMonth} from '../core/subscriptions'
import {onDay} from '../core/cards'
import {shift} from '../core/budgets'
import {historic,kinds,last,schoolTotal,type Plan,type WhatIf} from '../core/projection'

const val=(id:string)=>input(id).value.trim()
const raw=(n:number)=>(n/100).toFixed(2)
const cash=(s:string)=>{const n=amount(s||'0',true);if(n<0)throw Error('Usa cantidades positivas.');return n}
const field=(id:string,label:string,type:string,value:string)=>'<label>'+label+'<input id="'+id+'" '+(type==='money'?'inputmode="decimal"':'type="'+type+'"')+' value="'+value+'"></label>'
const opts=(items:readonly string[])=>items.map(x=>'<option>'+x+'</option>').join('')
function dates(start:string,months:number){
  const begin=start+'-01',end=onDay(start,31,months-1)
  return {begin,end:months===6?shift(begin,111):end}
}
function defaults(b:Book):Plan{
  const now=today(),n=Number(now.slice(5,7))
  const start=n===12?moveMonth(now,1):moveMonth(now,n<=6?1-n:7-n)
  return {name:'Semestre '+start,start,months:6,daily:5000,travel:0,weekdays:[1,2,3,4,5],...dates(start,6),
    rate:100,collection:'',small:0,useHistory:false,limit:b.policy?.limit??50000,changes:[]}
}
export function editPlan(b:Book,source:Plan|undefined,locked:boolean,save:(p:Plan)=>void){
  const p=source?structuredClone(source):defaults(b)
  const terms=b.periods?.some(t=>!t.closed)
  if(!source&&terms){
    p.daily=0;p.travel=0;p.weekdays=[];p.end=last(p)
  }
  const modal=$<HTMLDialogElement>('simDialog')
  $('simTitle').textContent=locked?'Editar escenario':'Nuevo escenario'
  $('simError').textContent=''
  $('simFields').innerHTML='<label>Nombre<input id="scenarioName" maxlength="60"></label>'+
    '<div class="simPair"><label>Periodo<select id="simMonths"><option value="1">Mes</option><option value="6">Semestre</option><option value="12">Año</option></select></label>'+
    field('simStart','Primer mes','month',p.start)+'</div>'+
    (locked?'<em>Duplica para cambiar el periodo y guardar otra previsión inicial.</em>':'')+
    (terms?'<label>Fuente de ingresos<select id="simSource"><option value="book">Periodos del calendario</option><option value="mixed">Periodos y días adicionales</option><option value="manual">Solo simulación manual</option></select></label><em id="simHint"></em>':'')+
    '<div id="simManual"><h4>Ingreso habitual</h4><div class="simPair">'+field('simDaily','Ingreso por día','money',raw(p.daily))+field('simTravel','Gasto de transporte','money',raw(p.travel))+'</div>'+
    '<div id="simWeek">'+['L','M','X','J','V','S','D'].map((day,i)=>'<button type="button" aria-pressed="'+p.weekdays.includes((i+1)%7)+'">'+day+'</button>').join('')+'</div>'+
    '<div class="simPair">'+field('simBegin','Desde','date',p.begin)+field('simEnd','Hasta','date',p.end)+'</div>'+
    '<div class="budgetOps"><button type="button" id="sixteen">16 semanas</button><button type="button" id="fullTerm">Todo el periodo</button></div></div><div id="simCalc"></div>'+
    '<h4>Cobros y gastos</h4><label>Cuánto me pagarán<select id="simRate"><option value="100">Todo · 100 %</option><option value="50">La mitad · 50 %</option><option value="0">Nada · 0 %</option></select></label>'+
    field('simCollection','Cobro de vencidos y sin plazo (opcional)','date',p.collection)+
    '<label>Gastos hormiga<select id="simMode"><option value="manual">Importe mensual</option><option value="history">Promedio histórico · '+pesos(historic(b,today()))+'</option></select></label>'+
    field('simSmall','Al mes','money',raw(p.small))+
    '<em>Histórico de tres meses completos. Gastos simples de hasta $50 con dinero propio, excepto transporte, cuotas, préstamos y suscripciones.</em>'+
    field('simLimit','Límite mensual de compromisos','money',raw(p.limit))+
    '<h4>¿Qué pasaría si…?</h4><div id="simOps"></div><button type="button" class="outline" id="newOp">+ Añadir supuesto</button><p class="help">Solo se proyectan flujos posteriores a hoy. Los supuestos nunca generan movimientos.</p>'
  const cancel=document.createElement('details')
  cancel.className='loanBox'
  cancel.id='simCancel'
  cancel.innerHTML='<summary>Simular cancelaciones</summary><em>Se excluyen renovaciones desde la fecha elegida. Se conservan pagos registrados y deudas de tarjeta.</em>'
  const choices=activeSeries(b).map(s=>{
    const id=chain(s),existing=p.cancellations?.find(x=>x.id===id)
    const label=document.createElement('label'),check=document.createElement('input'),date=document.createElement('input')
    label.className='cancelChoice'
    check.type='checkbox'
    check.checked=!!existing
    label.append(check,s.name)
    date.type='date'
    date.setAttribute('aria-label','Cancelar '+s.name+' desde')
    date.value=existing?.from||shift(today(),1)
    date.hidden=!check.checked
    check.onchange=()=>{date.hidden=!check.checked}
    cancel.append(label,date)
    return {check,date,id,name:s.name}
  })
  cancel.hidden=!choices.length
  cancel.open=!!p.cancellations?.length
  $('simOps').before(cancel)
  if(terms)input('simSource').value=p.source??(source?'mixed':'book')
  input('scenarioName').value=p.name
  input('simMonths').value=String(p.months)
  input('simStart').disabled=input('simMonths').disabled=locked
  input('simRate').value=String(p.rate)
  input('simMode').value=p.useHistory?'history':'manual'
  function change(c?:WhatIf){
    const el=document.createElement('section')
    el.className='loanBox'
    const start=val('simStart')+'-01'
    const d=c?.date??(start>today()?start:shift(today(),1))
    el.innerHTML='<div class="loanLine"><select aria-label="Supuesto">'+opts(kinds)+'</select><button type="button" aria-label="Quitar supuesto">×</button></div>'+
      '<label>Concepto<input maxlength="60" class="opName"></label><label>Inicio<input type="date" class="opDate" value="'+d+'"></label>'+
      '<label><span>Importe</span><input class="opCash" inputmode="decimal" value="'+(c?raw(c.cents):'')+'"></label>'+
      '<label>Hasta<input class="opEnd" type="date" value="'+(c?.end??'')+'"></label>'+
      '<label>Total a pagar (opcional)<input class="opFinal" inputmode="decimal" value="'+(c?.final?raw(c.final):'')+'"></label>'+
      '<label>Mensualidades<input class="opCount" type="number" min="1" max="600" value="'+(c?.count||3)+'"></label>'+
      '<label>Primer pago<input class="opFirst" type="date" value="'+(c?.first||onDay(d,Number(d.slice(-2)),1))+'"></label>'
    const pick=el.querySelector('select')!,fields=el.querySelectorAll('label')
    el.querySelector<HTMLInputElement>('.opName')!.value=c?.name??''
    pick.value=c?.kind??kinds[1]
    const goals=b.goals?.filter(g=>!g.acquisition&&!g.archived&&!g.completed&&g.target)??[]
    const goal=document.createElement('select')
    goal.setAttribute('aria-label','Tomar precio de una meta')
    goal.add(new Option('Usar precio de una meta…',''))
    goals.forEach(g=>goal.add(new Option(g.name+' · '+pesos(g.target),g.id)))
    goal.onchange=()=>{
      const g=goals.find(x=>x.id===goal.value)
      if(!g)return
      el.querySelector<HTMLInputElement>('.opName')!.value=g.name
      el.querySelector<HTMLInputElement>('.opCash')!.value=raw(g.target)
      calc()
    }
    fields[0]!.before(goal)
    function toggle(){
      const i=pick.selectedIndex
      goal.hidden=!goals.length||i>1
      fields[2]!.hidden=i===4
      fields[2]!.querySelector('span')!.textContent=i===5?'Nuevo ingreso diario':i===3?'Importe mensual':'Importe'
      fields[3]!.hidden=i!==3&&i!==4
      for(const j of [4,5,6])fields[j]!.hidden=i!==1&&i!==2
    }
    pick.onchange=()=>{toggle();calc()}
    el.querySelector<HTMLInputElement>('.opDate')!.onchange=ev=>{
      const value=(ev.target as HTMLInputElement).value
      if(value)el.querySelector<HTMLInputElement>('.opFirst')!.value=onDay(value,Number(value.slice(-2)),1)
    }
    toggle()
    el.querySelector('button')!.onclick=()=>{el.remove();calc()}
    $('simOps').append(el)
    if(!c)el.scrollIntoView({block:'nearest'})
  }
  function read(){
    const start=val('simStart'),months=Number(val('simMonths')),begin=val('simBegin'),end=val('simEnd')
    if(!/^20\d\d-\d\d$/.test(start)||!begin||!end||begin<start+'-01'||end>onDay(start,31,months-1)||end<begin)throw Error('Elige fechas de ingreso dentro del periodo.')
    const weekdays=Array.from($('simWeek').children).flatMap((x,i)=>x.getAttribute('aria-pressed')==='true'?[(i+1)%7]:[])
    const changes=Array.from($('simOps').children).map(el=>{
      const v=(cls:string)=>el.querySelector<HTMLInputElement>('.op'+cls)!.value.trim()
      const pick=el.querySelector('select')!,i=pick.selectedIndex
      const date=v('Date'),until=i===4||i===3?v('End'):'',first=v('First'),count=Number(v('Count'))
      if(!date||date<start+'-01'||date>onDay(start,31,months-1)||i===4&&!until||until&&until<date)throw Error('Revisa las fechas de los supuestos.')
      const cents=i===4?0:cash(v('Cash')),final=i===1||i===2?cash(v('Final')):0
      if(!cents&&i<4)throw Error('Falta el importe del supuesto.')
      if((i===1||i===2)&&(!first||first<date||!Number.isInteger(count)||count<1||count>600||final&&final<cents))throw Error('Revisa las mensualidades, el total y el primer pago.')
      return {kind:kinds[i]!,name:v('Name'),date,end:until,cents,count,final,first}
    })
    const cancellations=choices.filter(x=>x.check.checked).map(x=>{
      if(!x.date.value)throw Error('Elige desde cuándo simular la baja de '+x.name+'.')
      return {id:x.id,from:x.date.value,name:x.name}
    })
    const mode=terms?val('simSource') as Plan['source']:p.source==='book'?'book':undefined
    return {...p,source:mode,cancellations,name:val('scenarioName'),start,months,begin:mode==='book'?start+'-01':begin,end:mode==='book'?onDay(start,31,months-1):end,weekdays,changes,daily:cash(val('simDaily')),travel:cash(val('simTravel')),
      rate:Number(val('simRate')),small:cash(val('simSmall')),useHistory:val('simMode')==='history',limit:cash(val('simLimit')),collection:val('simCollection')}
  }
  function calc(){
    input('simSmall').parentElement!.hidden=val('simMode')==='history'
    try{
      if(terms){
        $('simManual').hidden=val('simSource')==='book'
        $('simHint').textContent=val('simSource')==='book'?'Usa los días pendientes de los periodos activos, con excepciones y adelantos.':val('simSource')==='mixed'?'En fechas escolares manda el calendario. Los periodos generales se suman.':'Sustituye los periodos recurrentes solo en este escenario.'
      }
      const plan=read(),t=schoolTotal(plan,b)
      $('simCalc').textContent=t.days+' días · '+pesos(t.gross)+' de ingreso · '+pesos(t.net)+' tras transporte'
    }catch{$('simCalc').textContent='Completa las fechas e importes para calcular.'}
  }
  $('newOp').onclick=()=>change()
  for(const btn of $('simWeek').querySelectorAll('button'))btn.onclick=()=>{btn.setAttribute('aria-pressed',String(btn.getAttribute('aria-pressed')!=='true'));calc()}
  $('simFields').oninput=calc
  $('simMonths').onchange=$('simStart').onchange=()=>{
    if(!val('simStart'))return
    if(!source)input('scenarioName').value=['Mes','Semestre','Año'][$<HTMLSelectElement>('simMonths').selectedIndex]+' '+val('simStart')
    const range=dates(val('simStart'),Number(val('simMonths')))
    input('simBegin').value=range.begin
    input('simEnd').value=range.end
    calc()
  }
  $('sixteen').onclick=()=>{if(val('simBegin'))input('simEnd').value=shift(val('simBegin'),111);calc()}
  $('fullTerm').onclick=()=>{
    if(!val('simStart'))return
    input('simBegin').value=val('simStart')+'-01'
    input('simEnd').value=onDay(val('simStart'),31,Number(val('simMonths'))-1)
    calc()
  }
  p.changes.forEach(change)
  calc()
  $('simForm').onsubmit=ev=>{
    ev.preventDefault()
    try{
      const next=read()
      if(!next.name)throw Error('Escribe un nombre para el escenario.')
      if(next.collection&&(next.collection<=today()||next.collection>last(next)))throw Error('Usa una fecha futura para los cobros pendientes dentro del horizonte.')
      save(next)
      modal.close()
    }catch(e){$('simError').textContent=(e as Error).message}
  }
  modal.showModal()
  $('simFields').scrollTop=0
}
