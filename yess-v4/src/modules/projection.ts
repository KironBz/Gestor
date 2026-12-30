import {dateLabel} from '../components/format'
import {$,input,pesos,safe} from '../components/ui'
import {today,type Book} from '../core/ledger'
import {last,project,schoolTotal,snapshot,type Day,type Plan,type Scenario} from '../core/projection'
import {month,moveMonth} from '../core/subscriptions'
import {editPlan} from './simForm'
import './projection.css'

const fmt=(d:string)=>dateLabel(d)
const caption=(m:string)=>new Date(m+'-01T12:00:00').toLocaleDateString('es-MX',{month:'short',year:'2-digit'})
const line=(label:string,n:number)=>'<div class="loanLine"><span>'+safe(label)+'</span><strong>'+pesos(n)+'</strong></div>'
const end=(days:Day[])=>days[days.length-1]!.close
function plot(days:Day[],base:number[],other:number[],now:string){
  const values=days.map(d=>d.close)
  const max=Math.max(...base,...values,...other,0),min=Math.min(...base,...values,...other,0)
  const x=(i:number)=>6+308*i/(days.length-1),y=(v:number)=>10+122*(max-v)/(max-min||1)
  const series=(numbers:number[],color:string,offset=0,dash=false)=>{
    if(!numbers.length)return ''
    const points=numbers.map((v,i)=>x(i+offset).toFixed(1)+','+y(v).toFixed(1)).join(' ')
    return '<polyline fill="none" stroke="'+color+'" stroke-width="2" '+(dash?'stroke-dasharray="4 3"':'')+' points="'+points+'"/><circle cx="'+x(numbers.length-1+offset)+'" cy="'+y(numbers.at(-1)!)+'" r="3" fill="'+color+'"/>'
  }
  const split=days.filter(d=>d.date<=now).length
  const offset=Math.max(0,split-1)
  return '<div class="simLegend"><span>● Original</span><span>● Real</span><span>● Recalculado</span>'+(other.length?'<span>● Comparación</span>':'')+'</div>'+
    '<svg role="img" aria-label="Evolución diaria del dinero propio" viewBox="0 0 320 143"><path stroke="var(--line)" d="M6 '+y(0)+'H314"/>'+
    (split&&split<days.length?'<path stroke="var(--muted)" stroke-dasharray="2 4" d="M'+x(split-1)+' 5V138"/>':'')+
    series(other,'#c88ae9',0,true)+series(values.slice(offset),'var(--blue)',offset)+series(base,'#da9946',0,true)+series(values.slice(0,split),'var(--green)')+'</svg>'
}
export function mountProjection(get:()=>Book,temporary:()=>boolean,scope:()=>string){
  const panel=$<HTMLDialogElement>('forecast'),host=$('simReport')
  let saved:Scenario[]=[],key='',previous:string|null=null,compare=''
  function write(next:Scenario[]){
    if(localStorage.getItem(key)!==previous)throw Error('Hay cambios en otra pestaña. Cierra y abre Proyecciones.')
    const json=JSON.stringify(next)
    localStorage.setItem(key,json)
    previous=json
    saved=next
  }
  function select(id?:string){
    const select=$<HTMLSelectElement>('scenario')
    select.replaceChildren(...saved.map(x=>new Option(x.plan.name,x.id)))
    select.hidden=!saved.length
    if(id)select.value=id
    compare=''
    draw()
    panel.querySelector('.fields')!.scrollTop=0
  }
  function edit(s?:Scenario,copy=false){
    editPlan(get(),s&&{...s.plan,name:s.plan.name+(copy?' · copia':'')},!!s&&!copy,(p:Plan)=>{
      if(saved.some(x=>x.plan.name===p.name&&(x.id!==s?.id||copy)))throw Error('Elige un nombre distinto para cada escenario.')
      const next=s&&!copy?{...s,plan:p}:snapshot(get(),p,today())
      write([next,...saved.filter(x=>x.id!==next.id)])
      select(next.id)
    })
  }
  $('forecastHome').onclick=()=>{
    key='yess.sim11.'+scope()+(temporary()?'import':'demo')
    previous=localStorage.getItem(key)
    saved=JSON.parse(previous||'[]')
    panel.showModal()
    select()
  }
  $('scenario').onchange=()=>select(input('scenario').value)
  $('addSim').onclick=()=>edit()
  function draw(){
    const s=saved.find(x=>x.id===input('scenario').value)
    if(!s){
      host.innerHTML='<div class="loanBox"><strong>¿Cuánto tendrás al terminar el semestre?</strong><p>Prueba con $50 diarios, cinco días por semana y 16 semanas. Ajusta tus vacaciones, cobros y compras para comparar resultados.</p><button class="primary" id="simStartNow">Crear mi primer escenario</button></div><em>Simulación local. Ningún supuesto modifica tus cuentas.</em>'
      $('simStartNow').onclick=()=>edit()
      return
    }
    const b=get(),p=s.plan,now=today(),r=project(b,p,now),d=r.days,t=schoolTotal(p,b)
    const actual=d.filter(x=>x.date<=now),i=actual.length-1,low=d.filter(x=>x.date>now&&x.close<0)[0]
    const options=saved.filter(x=>x.id!==s.id&&x.plan.start===p.start&&x.plan.months===p.months)
    const alternative=options.find(x=>x.id===compare)
    const alt=alternative?project(b,alternative.plan,now).days.map(x=>x.close):[]
    const otherName=alternative?.plan.name??(compare?'Cobros al '+compare+' %':'')
    const other=alternative?alt:compare?project(b,p,now,Number(compare)).days.map(x=>x.close):[]
    const original=s.original.at(-1)!
    const without=p.cancellations?.length?project(b,{...p,cancellations:[]},now).days:undefined
    host.innerHTML='<div class="budgetOps"><button id="simEdit">Editar</button><button id="simCopy">Duplicar</button><button id="simDelete">Eliminar</button></div>'+
      '<div class="simHero"><em>Saldo propio al '+fmt(last(p))+'</em><strong id="simClose">'+pesos(end(d))+'</strong><em>'+fmt(d[0]!.date)+' · Cobros al '+p.rate+' %</em></div>'+
      (without?'<div class="loanBox"><strong>Cancelaciones simuladas</strong>'+p.cancellations!.map(x=>'<em>'+safe(x.name)+' · '+fmt(x.from)+'</em>').join('')+line('Saldo si mantienes los servicios',end(without))+line('Diferencia al cierre',end(d)-end(without))+'</div>':'')+
      '<div class="loanBox">'+line('Original al cierre',original)+line('Cambio frente al original',end(d)-original)+
      (i>=0?line('Real al '+fmt(d[i]!.date),d[i]!.close)+line('Diferencia a esa fecha',d[i]!.close-s.original[i]!):'')+
      '<em>Original guardado el '+fmt(s.created)+'. Incluye los movimientos conocidos hasta esa fecha.</em></div>'+
      (r.beyond?'<p class="simWarn">Después de este periodo quedarían '+pesos(r.beyond)+' en cuotas simuladas.</p>':'')+
      (low?'<p class="simWarn">Primer cierre negativo previsto · '+fmt(low.date)+' · '+pesos(low.close)+'</p>':'')+
      '<label>Comparar con<select id="simCompare"></select></label>'+plot(d,s.original,other,now)+
      '<div class="loanLine"><em>'+fmt(d[0]!.date)+'</em><em>'+fmt(last(p))+'</em></div>'+
      (other.length?line(otherName,other.at(-1)!)+line('Diferencia frente al escenario actual',other.at(-1)!-end(d)):'')+
      '<h4>Si me pagan…</h4><div class="loanBox">'+[100,50,0].map(rate=>line(rate+' %',end(project(b,p,now,rate).days))).join('')+
      (r.undated?'<em>'+pesos(r.undated)+' vencidos o sin plazo. '+(p.collection&&p.collection>now?'Cobro supuesto el '+fmt(p.collection):'Sin fecha futura, se excluyen de las tres opciones.')+'</em>':'')+
      (r.overdue?'<em>Pagos vencidos por '+pesos(r.overdue)+' previstos para mañana.</em>':'')+'</div>'+
      '<h4>Mes a mes</h4><em>Abre un mes para revisar sus días y movimientos.</em><div id="simMonthly"></div>'+
      '<details class="loanBox"><summary>Supuestos y cálculo</summary>'+line('Saldo al iniciar',r.opening)+line(t.days+' días programados',t.gross)+line('Tras transporte',t.net)+line('Gastos hormiga por mes',r.small)+
      p.changes.map(x=>'<p>'+safe(x.name||x.kind)+' · '+fmt(x.date)+(x.end?' – '+fmt(x.end):'')+(x.cents?' · '+pesos(x.cents):'')+'</p>').join('')+
      '<em>El cálculo escolar cubre todo el intervalo configurado. El saldo usa movimientos reales hasta hoy y estimaciones desde mañana. Incluye reservas propias y excluye resguardos. Los pagos de tarjeta se reflejan al vencimiento. Los fijos simples se estiman al cierre de mes. Solo se suman pagos dentro del horizonte. Los supuestos nunca generan movimientos.</em></details>'+
      '<em>Escenarios locales independientes del JSON. '+(temporary()?'Las copias importadas comparten esta lista. Se recalcula con la copia abierta.':'Se recalculan al abrir con el libro local.')+'</em>'
    const comparator=$<HTMLSelectElement>('simCompare')
    comparator.add(new Option('Sin comparación',''))
    for(const rate of [100,50,0])comparator.add(new Option('Cobros al '+rate+' %',String(rate)))
    options.forEach(x=>comparator.add(new Option(x.plan.name,x.id)))
    comparator.value=compare
    comparator.onchange=()=>{compare=comparator.value;draw()}
    $('simEdit').onclick=()=>edit(s)
    $('simCopy').onclick=()=>edit(s,true)
    $('simDelete').onclick=()=>{
      if(confirm('¿Eliminar este escenario y su proyección original?')){
        try{write(saved.filter(x=>x!==s));select()}catch(e){alert((e as Error).message)}
      }
    }
    for(let n=0;n<p.months;n++){
      const m=moveMonth(p.start,n),rows=d.filter(x=>month(x.date)===m),j=d.indexOf(rows.at(-1)!)
      const panel=document.createElement('details')
      panel.className='simMonth'
      const planned=rows.flatMap(x=>x.flows).filter(x=>x.kind==='commit').reduce((v,x)=>v-x.cents,0)
      panel.innerHTML='<summary>'+line(caption(m),end(rows))+'</summary>'+line('Cierre original',s.original[j]!)+
        (other.length?line('Comparación',other[j]!):'')+
        (m>=month(now)?line('Compromisos futuros',planned)+(planned>p.limit?'<em class="simWarn">Superan el límite de '+pesos(p.limit)+'</em>':''):'')+
        '<div class="simDays"></div>'
      panel.ontoggle=()=>{
        const days=panel.querySelector('.simDays')!
        if(!panel.open||days.children.length)return
        days.innerHTML=rows.map(x=>'<details><summary>'+line(fmt(x.date),x.close)+'</summary><em>'+(x.date<=now?'Real':'Previsto')+'</em>'+
          (x.flows.map(f=>line(f.label,f.cents)).join('')||'<em>Sin movimientos</em>')+line('Original',s.original[d.indexOf(x)]!)+'</details>').join('')
      }
      $('simMonthly').append(panel)
    }
  }

}
