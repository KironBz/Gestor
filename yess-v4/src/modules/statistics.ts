import {chartPanel} from './chartPanel'
import {dashboard} from './reportDashboard'
import {annualFees,onDay} from '../core/cards'
import {flowFacts,asOf} from '../core/overviewStats'
import {tagOptions,chips} from '../components/tags'
import {matchesTags} from '../core/tags'
import {$,input,pesos,safe} from '../components/ui'
import {amount,own,path,today,type Book} from '../core/ledger'
import {worth} from '../core/netWorth'
import {monthly} from '../core/loans'
import {forecast,month,moveMonth} from '../core/subscriptions'
import {ratios,categoryName,distribution,facts,series,special,type Fact} from '../core/statistics'
import './statistics.css'

const row=(name:string,n:number)=>'<div class="loanLine"><span>'+safe(name)+'</span><strong>'+pesos(n||0)+'</strong></div>'
const metric=(label:string,n:number,cls='')=>'<div class="metric '+cls+'"><em>'+safe(label)+'</em><strong>'+pesos(n||0)+'</strong></div>'
const label=(m:string)=>new Date(m+'-01T12:00:00').toLocaleDateString('es-MX',{month:'short',year:'2-digit'})
const colors=['#589af5','#20b597','#f1ac52','#bb86e8','#f0748b','#62c7df','#a3bf54','#ad8570']
const percent=(a:number,b:number)=>b?(100*a/b).toLocaleString('es-MX',{maximumFractionDigits:1})+' %':'Sin ingresos'
type Months=ReturnType<typeof series>
function bars(months:Months){
  const peak=Math.max(1,...months.flatMap(x=>[x.income,x.expense]))
  return '<div class="monthBars">'+months.map(x=>'<button data-month="'+x.date+'" aria-label="'+label(x.date)+' · ingresos '+pesos(x.income)+' · gastos '+pesos(x.expense)+'"><span><i style="height:'+x.income*100/peak+'%"></i><i style="height:'+x.expense*100/peak+'%"></i></span>'+label(x.date)+'</button>').join('')+'</div>'
}
function trend(months:Months){
  const peak=Math.max(1,...months.map(x=>x.expense))
  const points=months.map((x,i)=>[18+i*56,94-78*x.expense/peak] as const)
  return '<svg class="expenseLine" viewBox="0 0 316 120" role="img" aria-label="Gasto por mes"><path d="M18 94H298 M18 55H298 M18 16H298" stroke="var(--line)"/><polyline fill="none" stroke="var(--expense)" stroke-width="2.5" points="'+points.map(x=>x.join(',')).join(' ')+'"/>'+
    points.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="var(--expense)"><title>'+pesos(months[i]!.expense)+'</title></circle><text x="'+x+'" y="113" text-anchor="middle" fill="currentColor" font-size="10">'+label(months[i]!.date)+'</text>').join('')+'</svg>'
}
function pie(b:Book,rows:Fact[],income:boolean,byChild:boolean){
  const groups=distribution(rows,income,byChild),total=groups.reduce((n,x)=>n+x[1],0)
  if(!total)return '<p class="help">Sin '+(income?'ingresos':'gastos')+' para estos filtros.</p>'
  let offset=0
  const color=(i:number)=>colors[i]??'hsl('+Math.round(i*137.508%360)+' 55% 58%)'
  const segments=groups.map(([,n],i)=>{
    const start=offset
    offset+=100*n/total
    return color(i)+' '+start+'% '+offset+'%'
  })
  return '<div class="pieBody"><div class="pieWheel" role="img" aria-label="Distribución por categoría" style="background:conic-gradient('+segments.join(',')+')"></div><div>'+
    groups.map(([id,n],i)=>'<button class="piePart" data-slice="'+i+'"><i style="background:'+color(i)+'"></i><span>'+safe(categoryName(b,id))+'<em>'+percent(n,total)+'</em></span><strong>'+pesos(n)+'</strong></button>').join('')+'</div></div>'
}
export function mountReports(get:()=>Book,scope:()=>string,commit:(b:Book)=>void){
  const panel=$<HTMLDialogElement>('reports'),category=$<HTMLSelectElement>('reportCategory'),account=$<HTMLSelectElement>('reportAccount')
  const tag=$<HTMLSelectElement>('chartTag'),both=$<HTMLSelectElement>('chartTag2')
  function syncTags(){
    $('secondLabel').hidden=!tag.value||(get().tags?.length??0)<2
    tagOptions(get(),both,tag.value)
    if(!tag.value)both.value=''
  }
  tag.onchange=()=>{both.value='';syncTags();draw()}
  both.onchange=()=>draw()
  let rows:Fact[]=[],income=false
  const graphsPanel=chartPanel(get,scope)
  const dash=dashboard(get,scope,commit,()=>tab(true))
  function tab(charts:boolean){
    $('termReports').hidden=charts
    $('insightsHome').hidden=charts
    $('healthHome').hidden=charts
    $('rpHome').hidden=charts
    if(charts){
      input('rsChartBasis').value=String(dash.basis())
    }
    $('generalTab').setAttribute('aria-pressed',String(!charts))
    $('chartTab').setAttribute('aria-pressed',String(charts))
    $('adjustReportTab').hidden=charts
    $('reportGeneral').hidden=charts
    $('reportCharts').hidden=!charts
    if(charts){draw();graphsPanel()}
    panel.querySelector('.fields')!.scrollTop=0
  }
  $('rsChartBasis').onchange=draw
  $('generalTab').onclick=()=>tab(false)
  $('chartTab').onclick=()=>tab(true)
  $('reportsHome').onclick=()=>{
    const b=get()
    rows=facts(b)
    $('chartTags').hidden=!b.tags?.length
    tagOptions(b,tag)
    tag.value=''
    syncTags()
    income=false
    input('reportMonth').value=month(today())
    category.replaceChildren(new Option('Todas',''))
    for(const c of b.items.filter(x=>x.type==='category'&&!x.parent)){
      category.add(new Option(c.emoji+' '+c.name,'cat:'+c.id))
      for(const x of b.items.filter(a=>a.parent===c.id))category.add(new Option('↳ '+path(b,x),'cat:'+x.id))
    }
    for(const id of [special.fee,special.finance,'loanCash','cardCash'])if([...rows,...flowFacts(b)].some(x=>x.category===id))category.add(new Option(categoryName(b,id),id))
    account.replaceChildren(new Option('Todas',''))
    for(const a of b.items.filter(x=>x.type==='account'&&!x.owner))account.add(new Option(a.emoji+' '+path(b,a),a.id))
    general(b)
    panel.showModal()
    tab(false)
  }
  function general(b:Book){
    const w=worth(b),m=month(today()),state=monthly(b,m)
    const accounts=b.items.filter(a=>a.type==='account'&&(!a.archived||w.balance[a.id]))
    const main=accounts.filter(own)
    const transport=main.filter(a=>a.nature==='Transporte'||a.nature==='Monedero'||/^(monedero|metro( \d+)?|transporte|pasajes)$/i.test(a.name.trim()))
    const services=forecast(b,m).total,payments=state.paid+state.due+services+annualFees(b,m)
    const area=$('reportGeneral')
    area.innerHTML='<div id="rsDashboard"></div><h4>Configuración e indicadores de hoy</h4>'+
      '<section id="transportStats" class="loanBox"><h4>Transporte</h4><div id="transportValue"></div>'+
      '<details><summary>Elegir cuentas de transporte</summary>'+main.map((x,i)=>'<label class="tick"><input type="checkbox" data-travel="'+i+'">'+safe(path(b,x))+'</label>').join('')+'</details></section>'+
      '<div id="ratioReport" class="loanBox"><h4>Endeudamiento · '+label(m)+'</h4>'+
      row('Deudas y crédito · pagado',state.paid)+row('Pendiente del mes',state.due)+row('Suscripciones fuera de cuotas',services)+
      row('Anualidades previstas',annualFees(b,m))+row('Pagos totales',payments)+row('Ingresos registrados',state.income)+
      '<label>Transporte fijo del mes · MXN<input id="fixedRide" inputmode="decimal" placeholder="0 si lo cubre la beca"></label>'+
      '<div id="ratioValues" aria-live="polite"></div><em>Normal = pagos / ingresos. Real = pagos / (ingresos − transporte fijo). Los cargos de tarjeta se incluyen en sus cuotas. Se usa el importe completo, sin ponderar.</em></div>'
    const key='yess.transport.v12.'+scope()+b.primary
    const rideKey=key+'.fixed.'+m
    const fixed=input('fixedRide')
    try{fixed.value=localStorage.getItem(rideKey)??''}catch{fixed.value=''}
    function compute(){
      let cost=null
      if(fixed.value.trim()){
        try{
          cost=amount(fixed.value,true)
          if(cost<0)throw Error()
        }catch{
          $('ratioValues').textContent='Usa un monto positivo o cero con hasta dos decimales.'
          return
        }
      }
      try{if(cost===null)localStorage.removeItem(rideKey)
      else localStorage.setItem(rideKey,fixed.value)}catch{/* Solo en esta vista. */}
      const {normal,real}=ratios(payments,state.income,cost)
      const line=(name:string,value:string)=>'<div class="loanLine"><span>'+name+'</span><strong>'+value+'</strong></div>'
      $('ratioValues').innerHTML=line('Normal',normal===null?'Sin ingresos':percent(normal,1))+
        line('Real',real===null?(cost===null?'Falta transporte':'Sin ingreso libre'):percent(real,1))
    }
    fixed.oninput=compute
    compute()
    let chosen=transport.map(a=>a.id)
    try{const ids=JSON.parse(localStorage.getItem(key)??'null');if(Array.isArray(ids))chosen=ids}catch{/* Usar selección inicial. */}
    const checks=Array.from(area.querySelectorAll<HTMLInputElement>('[data-travel]'))
    const refresh=(save:boolean)=>{
      const items=main.filter((a,i)=>checks[i]!.checked)
      if(save)dash.update(items.map(a=>a.id))
      else dash.open(items.map(a=>a.id))
      if(save)try{localStorage.setItem(key,JSON.stringify(items.map(a=>a.id)))}catch{/* Solo en esta vista. */}
      $('transportValue').innerHTML=items.length?row('Saldo en cuentas elegidas',items.reduce((n,a)=>n+w.balance[a.id]!,0)):'<em>Elige las cuentas que usas para transporte.</em>'
    }
    checks.forEach((el,i)=>{el.checked=chosen.includes(main[i]!.id);el.onchange=()=>refresh(true)})
    refresh(false)
  }
  const move=(step:number)=>{
    const next=moveMonth(input('reportMonth').value||month(today()),step)
    if(!/^\d{4}-\d\d$/.test(next))return
    input('reportMonth').value=next
    draw()
  }
  $('earlier').onclick=()=>move(-1)
  $('later').onclick=()=>move(1)
  category.onchange=account.onchange=input('reportMonth').onchange=()=>draw()
  const valBasis=()=>input('rsChartBasis').value==='1'
  function draw(){
    rows=valBasis()?facts(get()):flowFacts(get())
    const b=get(),m=input('reportMonth').value||month(today())
    const months=series(rows.filter(r=>matchesTags(r,tag.value,both.value)),m,category.value,account.value),current=months[5]!,prior=months[4]!
    const root=$('graphs')
    const wealth=input('rsChartBasis').value==='2'
    category.closest('.reportFilters')!.toggleAttribute('hidden',wealth)
    $('chartTags').hidden=wealth||!b.tags?.length
    if(wealth){
      const history=months.map(x=>{
        const date=onDay(x.date,31),w=worth(asOf(b,date>today()?today():date))
        return {m:x.date,w}
      }).filter(x=>x.m<=month(today()))
      const max=Math.max(1,...history.map(x=>Math.abs(x.w.net)))
      root.innerHTML='<h4>Patrimonio al cierre</h4><p class="help">Reconstrucción estimada de todos los saldos propios, créditos y préstamos. El mes en curso llega hasta hoy.</p>'+history.map(({m,w})=>
        '<details class="loanBox"><summary>'+row(label(m),w.net)+'<span class="rsWealth"><i style="width:'+100*Math.abs(w.net)/max+'%;background:var(--'+(w.net<0?'expense':'green')+')"></i></span></summary>'+
        row('Propio',w.total)+row('A favor en crédito',w.surplus)+row('Por cobrar',w.receivable)+row('Deudas',-w.debts)+'</details>').join('')
      return
    }
    const small=current.rows.filter(r=>!r.income&&r.amount<3000)
    root.innerHTML='<div class="reportMetrics">'+metric('Ingresos',current.income,'plus')+metric('Gastos',current.expense,'minus')+'</div>'+
      row('Diferencia del mes',current.income-current.expense)+
      '<section class="loanBox"><h4>Ingresos y gastos</h4><em><span class="plus">● Ingresos</span> · <span class="minus">● Gastos</span></em>'+bars(months)+'<em>Toca un mes para verlo en detalle.</em></section>'+
      '<section class="loanBox"><div class="loanLine"><h4>Por categoría</h4><select id="pieMode" aria-label="Distribución"><option>Gastos</option><option>Ingresos</option></select></div><div id="reportPie"></div></section>'+
      '<section class="loanBox"><h4>Evolución de gastos</h4>'+trend(months)+'<details><summary>Ver cifras mensuales</summary><table><thead><tr><th>Mes</th><th>Ingresos</th><th>Gastos</th></tr></thead><tbody>'+
      months.map(x=>'<tr><td>'+label(x.date)+'</td><td>'+pesos(x.income)+'</td><td>'+pesos(x.expense)+'</td></tr>').join('')+'</tbody></table></details></section>'+
      '<details class="loanBox"><summary>Observaciones del mes</summary>'+row('Cambio de gastos vs. '+label(prior.date),current.expense-prior.expense)+row(small.length+' importes de gasto menores a $30',small.reduce((v,x)=>v+x.amount,0))+
      '<em>Un mes sin registros figura en cero. Las compras divididas se cuentan por concepto.</em></details>'+
      '<details class="loanBox"><summary>Conceptos del mes · '+current.rows.length+'</summary>'+
      [...current.rows].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>'<div class="loanLine"><span>'+safe(x.label)+'<em>'+safe(x.date)+' · '+safe(categoryName(b,x.category))+'</em>'+chips(b,x.tagIds)+'</span><strong class="'+(x.income?'plus':'minus')+'">'+(x.income?'+':'−')+pesos(x.amount)+'</strong></div>').join('')+'</details>'+
      '<p class="help">La cuenta se filtra por saldo directo. Una categoría incluye sus subcategorías. '+(valBasis()?'Las compras se cuentan al registrarse y los pagos de capital se excluyen.':'Se muestran entradas y salidas de dinero propio. Los pagos de tarjeta se registran cuando salen los fondos.')+'</p>'
    root.querySelectorAll<HTMLButtonElement>('[data-month]').forEach(btn=>btn.onclick=()=>{
      input('reportMonth').value=btn.dataset.month!
      draw()
    })
    const mode=$<HTMLSelectElement>('pieMode')
    function showPie(){
      $('reportPie').innerHTML=pie(b,current.rows,income,!!category.value)
      const groups=distribution(current.rows,income,!!category.value)
      root.querySelectorAll<HTMLButtonElement>('[data-slice]').forEach((btn,i)=>btn.onclick=()=>{
        const id=groups[i]![0]
        category.value=category.value===id?'':id
        draw()
      })
    }
    mode.selectedIndex=income?1:0
    mode.onchange=()=>{income=mode.selectedIndex===1;showPie()}
    showPie()
  }
}
