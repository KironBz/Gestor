import {dateLabel as date} from '../components/format'
import {pesos,safe} from '../components/ui'
import {active,type report,type SavingGoal} from '../core/goals'
import {goalStats,shopping,timing} from '../core/goalInsights'
import {today,type Book} from '../core/ledger'
import type {Scenario} from '../core/projection'
import './goalInsights.css'

const line=(title:string,value:string)=>'<div class="giLine"><span>'+safe(title)+'</span><strong>'+safe(value)+'</strong></div>'
const money=(title:string,n:number)=>line(title,pesos(n))

export function estimate(b:Book,g:SavingGoal,r:ReturnType<typeof report>){
  if(!active(g)||!r.missing)return {brief:'',detail:''}
  const t=timing(b,g,today(),r)
  const brief=t.estimate?(r.estimate?'A tu ritmo · ':'Según reparto · ')+date(t.estimate):
    t.weekly?pesos(t.weekly)+' por semana':'Sin ritmo suficiente'
  const detail='<div class="giCalc">'+
    (r.estimate?line('A tu ritmo',date(r.estimate)):'<small>El cálculo por ritmo necesita avance neto positivo en los últimos 28 días y al menos dos fechas.</small>')+
    (t.planDate?line('Según reparto',date(t.planDate))+'<small>Rondas del 1, 8, 15 y 22. Los meses sin plantilla repiten la última R4. Las marcas solo cuentan una vez.</small>':'')+
    (t.weekly?money('Por semana para llegar a tiempo',t.weekly):t.days!==undefined?money(t.days===0?'Falta para hoy':'Fecha vencida · faltan',r.missing):'')+
    (t.late?'<em>La estimación supera la fecha deseada.</em>':'')+'</div>'
  return {brief,detail}
}
export function priceInfo(g:SavingGoal){
  if(g.type&&g.type!=='Compra')return ''
  const prices=g.prices?.map(x=>x.cents)??[]
  const range=prices.length?money('Mínimo registrado',prices.reduce((x,y)=>Math.min(x,y)))+money('Máximo registrado',prices.reduce((x,y)=>Math.max(x,y))):''
  return (g.buyAt?money('Precio objetivo',g.buyAt):'')+range
}

export function history(box:HTMLElement,g:SavingGoal,r:ReturnType<typeof report>){
  const rows=[
    ...(g.createdOn?[{date:g.createdOn,kind:'Cambios y notas',text:'Registro creado',value:''}]:[]),
    ...r.events.map(x=>({date:x.date,kind:x.cents<0?'Retiros':'Aportaciones',text:x.note||'Movimiento',value:pesos(x.cents)})),
    ...(g.prices??[]).map(x=>({date:x.date,kind:'Precios',text:'Precio registrado',value:pesos(x.cents)})),
    ...(g.changes??[]).map(x=>({date:x.date,kind:'Cambios y notas',text:x.text,value:''})),
    ...(g.finishedOn?[{date:g.finishedOn,kind:'Cumplimiento',text:'Meta cumplida',value:''}]:[])
  ].sort((a,z)=>z.date.localeCompare(a.date))
  if(!rows.length&&!active(g))return
  const panel=document.createElement('details')
  panel.className='giHistory'
  panel.innerHTML='<summary>Historial · '+rows.length+'</summary>'+
    (g.account?money('Saldo inicial con las reglas actuales',r.opening):'')+
    (g.startedOn?line('Inicio',date(g.startedOn)):'')+
    '<select aria-label="Filtrar historial"><option value="">Todo el historial</option></select><div class="giRows"></div>'+
    (g.destination?'<small>Las marcas de ronda usan fechas aproximadas.</small>':'')
  const select=panel.querySelector('select')!
  for(const k of new Set(rows.map(x=>x.kind)))select.add(new Option(k,k))
  select.hidden=select.options.length<3
  function show(){
    panel.querySelector('.giRows')!.innerHTML=rows.filter(x=>!select.value||x.kind===select.value)
      .map(x=>'<small>'+safe(date(x.date))+'</small>'+line(x.text,x.value)).join('')||'<small>Aún sin registros.</small>'
  }
  panel.ontoggle=()=>{if(panel.open)show()}
  select.onchange=show
  box.append(panel)
}

export function summary(host:HTMLElement,b:Book,key:string){
  const day=today(),s=goalStats(b,day)
  host.innerHTML='<div class="giSummary">'+
    money('En cuentas de metas activas',s.cash)+money('Avance manual y por reparto',s.manual)+money('Falta para las metas activas',s.missing)+
    '<small>El avance manual puede estar en tus cuentas. Se muestra aparte.</small>'+
    '<h4>¿Qué puedo comprar hoy?</h4><select aria-label="Escenario para compras" id="wishScenario"><option value="">Solo pagos previstos · sin ingresos futuros</option></select><div id="wishMargin"></div>'+
    '<h4>Metas cumplidas y adquisiciones</h4>'+[...s.years].sort(([a],[z])=>z.localeCompare(a)).map(([year,x])=>{
      const average=x.durations.length?Math.round(x.durations.reduce((a,n)=>a+n,0)/x.durations.length):undefined
      return '<div class="giYear">'+line(year,x.count+' en total')+
        line('Compras de contado',String(x.cash))+line('Compras con crédito',String(x.credit))+line('Regalos',String(x.gifts))+
        (x.count>x.cash+x.credit+x.gifts?line('Otros logros',String(x.count-x.cash-x.credit-x.gifts)):'')+
        money('Ahorro frente a lo previsto',x.savings)+
        line('Desde activación hasta logro',average===undefined?'Sin fechas suficientes':average+' días en promedio ('+x.durations.length+')')+'</div>'
    }).join('')+(s.undated?line('Cumplidas sin fecha',String(s.undated)):'')+
    (!s.undated&&!s.years.size?'<small>Aún sin logros registrados.</small>':'')+
    line('Sin avance registrado en 60 días',String(s.idle.length))+'<small>'+safe(s.idle.join(' · '))+'</small>'+
    line('Descartadas',String(s.discarded.length))+'<small>'+safe(s.discarded.join(' · '))+'</small></div>'
  const select=host.querySelector<HTMLSelectElement>('#wishScenario')!,out=host.querySelector<HTMLElement>('#wishMargin')!
  let scenarios:Scenario[]=[]
  try{
    const saved=JSON.parse(localStorage.getItem(key)??'[]')
    if(Array.isArray(saved))scenarios=saved.filter(x=>x?.plan?.name)
  }catch{}
  scenarios.forEach((x,i)=>select.add(new Option(x.plan.name,String(i))))
  select.hidden=!scenarios.length
  function show(){
    try{
      const p=shopping(b,day,select.value?scenarios[Number(select.value)]?.plan:undefined)
      out.innerHTML=money('Sin reservar ni asignar',p.startCash)+money('Pagos previstos',p.commitments)+
        (p.pending?'<small>Incluye '+pesos(p.pending)+' de renovaciones del mes sin registrar hasta hoy.</small>':'')+
        money('Margen mínimo hasta '+date(p.end),p.margin)+
        '<small>'+(select.value?'Con los supuestos del escenario seleccionado. ':'Sin contar ingresos ni cobros futuros. ')+
        'Cada deseo se evalúa por separado. No descuenta ahorro manual, gastos imprevistos ni deudas sin fecha.</small>'+
        (p.wishes.length?p.wishes.map(g=>money(g.name,g.target)).join('') :'<p>Ningún deseo con precio cabe en este margen.</p>')+
        (p.opportunities.length?'<details class="giHistory"><summary>¿Cuándo podría cubrir cada meta?</summary><small>Se revisa cada meta por separado hasta el fin del siguiente mes. Con cuentas vinculadas se compara el faltante. Para el ahorro manual se exige el precio completo para evitar contar dos veces ese dinero.</small>'+
          p.opportunities.map(x=>line(x.name+' · '+pesos(x.required),x.date?x.date===day?'Hoy':date(x.date):'Fuera del margen')).join('')+'</details>':'')
    }catch(e){out.textContent=(e as Error).message}
  }
  select.onchange=show
  show()
}
