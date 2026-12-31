import {$,input,pesos,safe} from '../components/ui'
import {dateLabel as fmt,readPref,savePref} from '../components/format'
import {find,own,today,amount,type Book} from '../core/ledger'
import {insights as serviceStats} from '../core/serviceInsights'
import {month,moveMonth} from '../core/subscriptions'
import {policy} from '../core/loans'
import {onDay} from '../core/cards'
import {calendar} from '../core/calendar'
import {envelopeView,shift} from '../core/budgets'
import {baseSettings,commitment,expected,health,level,options,personal,portfolio,projection,scheduleView,type Settings} from '../core/health'
import {days} from '../core/insights'
import {config} from './insights'
import './health.css'

const money=(n:number)=>pesos(Math.round(n))
const pct=(v:number,d=1)=>d>0?(100*v/d).toFixed(1)+' %':'Sin base'
const help=(s:string)=>'<p class="help">'+safe(s)+'</p>'
const line=(name:string,v:string|number,hint='')=>'<div class="ixLine"><span>'+safe(name)+(hint?'<small>'+safe(hint)+'</small>':'')+'</span><strong>'+safe(typeof v==='number'?money(v):v)+'</strong></div>'
const card=(label:string,s:string)=>'<div><small>'+safe(label)+'</small><strong>'+safe(s)+'</strong></div>'
const cards=(...s:string[])=>'<div class="ixStats">'+s.join('')+'</div>'
const more=(title:string,html:string)=>'<details><summary>'+safe(title)+'</summary>'+html+'</details>'
const bar=(v:number,color='var(--blue)')=>'<div class="hhBar"><div style="--hh:'+color+';width:'+Math.min(100,Math.max(0,v*100))+'%"></div></div>'
const field=(id:string,label:string,n:number)=>'<label>'+label+'<input inputmode="decimal" id="'+id+'" value="'+n/100+'"></label>'
const select=(id:string,name:string,options:string[],i:number)=>'<label>'+name+'<select id="'+id+'">'+options.map((o,j)=>'<option value="'+j+'" '+(i===j?'selected':'')+'>'+safe(o)+'</option>').join('')+'</select></label>'
const cutNames=['Holgado','Controlado','Precaución','Cercano al límite','Excedido']
const colors=['#31bf99','#579def','#e2b640','#ef873f','#ec626b']
const titles=['Resumen','Endeudamiento','Compras a meses','Compromisos','Terceros','Liquidez','Preferencias']
const go=(i:number,s:string)=>'<button data-hh="'+i+'">'+titles[i]+' ›<small>'+safe(s)+'</small></button>'
const sum=(xs:number[])=>xs.reduce((a,b)=>a+b,0)
const label=(m:string)=>new Date(m+'-01T12:00:00').toLocaleDateString('es-MX',{month:'short',year:'numeric'})
const asNumber=(id:string)=>Number(input(id).value)
const readCash=(id:string)=>{const n=amount(input(id).value,true);if(n<0)throw Error('Usa cantidades de cero en adelante.');return n}
export function mountHealth(get:()=>Book,scope:()=>string,commit:(b:Book)=>void){
 const panel=$<HTMLDialogElement>('healthPanel'),root=$('hhBody')
 const key=()=>'health.'+scope()
 function prefs():Settings{
  try{return {...baseSettings(),...JSON.parse(readPref(key())||'{}')}}catch{return baseSettings()}
 }
 function transport(b:Book,d:string){
  const k='yess.transport.v12.'+scope()+b.primary
  let ride:number|undefined,ids=b.items.filter(a=>a.type==='account'&&own(a)&&(a.nature==='Transporte'||/^(monedero|metro( \d+)?|transporte|pasajes)$/i.test(a.name.trim()))).map(a=>a.id)
  try{
   const chosen=JSON.parse(localStorage.getItem(k)??'null')
   if(Array.isArray(chosen))ids=chosen
   const raw=localStorage.getItem(k+'.fixed.'+month(d))
   if(raw)ride=amount(raw,true)
  }catch{}
  return {ids,ride,k}
 }
 function refresh(){
  const b=get(),c=prefs(),mini=$('healthMini'),m=month(today()),p=commitment(b,m)
  const idx=level(p.weighted,p.limit,c.levels)
  const held=sum(envelopeView(b).bags.filter(x=>c.bags.includes(x.name)).map(x=>x.held))
  mini.hidden=c.hidden.includes(0)
  mini.style.setProperty('--hh',colors[idx]!)
  mini.innerHTML='<span><small><i></i>'+cutNames[idx]+'</small>'+money(p.weighted)+' / '+money(p.limit)+'</span><span><small>Margen mensual</small>'+money(p.limit-p.weighted)+'</span><span><small>Pendiente</small>'+money(p.pending)+' ›</span>'
  $('healthBag').textContent=c.bags.length?'Sobres elegidos · '+money(held)+' · Ver cobertura ›':'Elegir sobres para cubrir pagos ›'
 }
 function draw(page=0){
  const b=get(),c=prefs(),now=today(),m=month(now),t=transport(b,now)
  const h=health(b,now,c,t.ride,t.ids,config(scope())),{p,w,base,actualScore:score}=h
  const margin=p.limit-p.weighted,idx=level(p.weighted,p.limit,c.levels)
  const header='<div class="hhHeader"><button data-hh="'+(page?0:6)+'">'+(page?'‹ Resumen':'Personalizar')+'</button><small>'+safe(label(m))+'</small></div>'
  const status='<section class="ixBlock"><div class="hhHeader"><strong>'+cutNames[idx]+'</strong><span>'+pct(p.weighted,p.limit)+'</span></div>'+bar(p.weighted/p.limit,colors[idx])+
   line('Compromiso ponderado',p.weighted)+line('Límite mensual',p.limit)+line(margin<0?'Exceso':'Margen',Math.abs(margin))+
   (p.extra?help('Deudas incluye además '+money(p.extra)+' de fijos manuales. Aquí solo se consideran cuotas y suscripciones.'):'')+'</section>'
  const trio=cards(card('Original del mes',money(p.full)),card('Pagado',money(p.paid)),card('Pendiente',money(p.pending)))
  const ratios=cards(card('Normal',pct(p.full,base)),card('Real',pct(p.full,base-h.fixed)),card('Ponderado',pct(p.weighted,base)))
  const incomeLabel=c.source?'Promedio habitual de hasta tres meses con registros':'Habitual registrado más ingresos previstos'
  const cover=line('Pendiente y vencido',p.pending+h.late)+line('Cubierto por sobres',h.covered)+line('Falta cubrir con dinero libre',p.pending+h.late-h.covered)
  const actions=[go(1,'Ratios y transporte'),go(2,'Plazo y monto máximo'),go(3,'Liberación de cuotas'),go(4,'Préstamos y devoluciones'),go(5,'Vacaciones y cobertura'),go(6,'Límite y criterios')]
  let html=''
  if(page===0){
   const missing=h.after<0?help('Sin cobros ni ingresos nuevos te faltan '+money(-h.after)+' para cubrir lo pendiente.'):help('Sin contar cobros ni ingresos nuevos conservarías '+money(h.after)+' después de pagos.')
   const details=score.parts.map(x=>line(x.name,x.value+' / 100')+bar(x.value/100)).join('')
   html=status+missing+(h.list.spent>h.actual+h.extra?help('El consumo registrado supera los ingresos recibidos en '+money(h.list.spent-h.actual-h.extra)+'.'):'')+
    (h.list.missing?help('Faltantes por explicar · '+money(h.list.missing)):'')+
    (!c.hidden.includes(1)?trio:'')+'<div class="hhGrid">'+actions.join('')+'</div>'+
    (!c.hidden.includes(2)?ratios+help(incomeLabel+' · '+money(base)):'')+
    (!c.hidden.includes(3)?more('Salud · '+score.label+(score.points===undefined?'':' · '+score.points+'/100'),help('Indicador experimental. Media simple de los componentes con datos. En vacaciones se omite el ahorro mensual. Consulta los importes antes de decidir.')+details):'')+
    more('Cierre del mes · sin cobrar préstamos',line('Disponible hoy',w.available)+cover+line('Ingresos por recibir',h.plan.future)+line('Transporte sin cubrir',h.uncovered)+line('Saldo libre estimado',h.close)+help('Antes de nuevas compras y gastos no programados.'))
  }
  if(page===1){
   const history=Array.from({length:12},(_,i)=>moveMonth(m,-1-i)).filter(k=>b.entries.some(e=>month(e.date)===k))
   const same=history.filter(k=>!!b.calendarPlans?.some(x=>x.noSchool&&month(x.date)<=k&&month(x.end)>=k)===h.vacation)
   const refs=[same[0],moveMonth(m,-1),moveMonth(m,-6),moveMonth(m,-12)]
   const ref=refs[c.reference],prior=ref&&history.includes(ref)?commitment(b,ref):undefined
   html=status+trio+ratios+help(incomeLabel)+line('Ingreso base',base)+line('Habitual recibido',h.actual)+line('Esperado adicional',h.plan.future)+line('Media habitual',h.average??'Sin historial')+
    line('Ingreso extraordinario',h.extra)+line('Normal con extraordinarios',pct(p.full,base+h.extra))+
    line('Transporte fijo',h.fixed)+line('Fondo de transporte',h.funds)+line('Real con cobertura',pct(p.full,base-h.adjusted))+
    line('Solo obligaciones propias',pct(personal(b,m),base))+line('Conservador · sin recuperar',pct(p.full,base))+
    help('El normal y el conservador coinciden porque los cobros de préstamos quedan fuera de los ingresos. El real descuenta transporte y el ajustado descuenta solo la parte sin cubrir. Si el denominador es cero o negativo se muestra Sin base.')+
    line('Suscripciones fuera de cuotas',p.services)+line('Anualidades previstas',p.annual)+line('Préstamos y tarjetas',p.debt)+line('Vencido antes de este mes',h.late)+
    (prior?line('Frente a '+label(prior.m),p.weighted-prior.weighted,'Variación del compromiso ponderado'):help('Faltan registros para la referencia elegida.'))+
    more('Ratios futuros · 6 meses',projection(b,now,7).slice(1).map(x=>line(label(x.m),pct(x.full,c.source?h.average??0:expected(b,x.m,now).future),money(x.full))).join(''))+
    '<button class="outline" data-hh="6">Cambiar ingresos y transporte</button>'
  }
  if(page===2){
   html=help('Prueba una compra con el precio total, incluidos los cargos. Se contrasta cada cuota con el margen ponderado. La simulación no registra movimientos.')+
    field('hhCost','Precio total',120000)+'<div class="hhGrid"><label>Meses<input id="hhTerm" type="number" value="6" min="1" max="120"></label>'+
    select('hhStart','Primer pago',Array.from({length:13},(_,i)=>label(moveMonth(m,i))),1)+'</div><button id="hhTry" class="primary">Comparar plazos</button><div id="hhOutput" aria-live="polite"></div>'
  }
  if(page===3){
   const list=projection(b,now,12),peak=Math.max(1,...list.map(x=>x.full))
   html=trio+line('Suscripciones · equivalente anual',sum(serviceStats(b,m,now).summary.map(x=>x.annual)), 'Tarifa actual, incluidas las de tarjeta')+
    line('Anualidades previstas · 12 meses',sum(list.map(x=>x.annual)),'Se usa la fecha de cargo indicada en cada tarjeta.')+
    '<h4>Compromisos por mes</h4>'+list.map((x,i)=>line(label(x.m),x.full,'Margen ponderado '+money(x.limit-x.weighted)+(i&&list[i-1]!.debt>x.debt?' · Se liberan '+money(list[i-1]!.debt-x.debt):''))+bar(x.full/peak)).join('')+
    '<h4>Liquidación de deudas</h4>'+line('Saldo total por liquidar',w.debts)+field('hhAdvance','Simular adelanto hoy',0)+
    '<button class="outline" id="hhPay">Simular adelanto</button>'+help('Se cubre primero lo atrasado y después las cuotas más cercanas. No se recalculan intereses ni se crean pagos.')+'<div id="hhSchedule"></div>'
  }
  if(page===4){
   const people=portfolio(b,now)
   html=line('Por cobrar',w.receivable)+line('Proporción del patrimonio',pct(w.receivable,w.net))+line('Sin cobros tras pagar',h.after)+
    line('Con todos los cobros',h.after+w.receivable,'Escenario hipotético sin fechas garantizadas')+
    help('Cuando te devuelven el total, las cuotas bancarias restantes vuelven a contar al 100 %. La ponderación se hereda por persona y puede modificarse al registrar cada compra.')+
    (people.map(x=>more(x.name+' · '+money(x.outstanding)+' · '+x.active+' activos',line('Prestado',x.lent)+line('Recuperado',x.recovered)+line('Concentración',x.share===undefined?'—':pct(x.share))+
     line('Ponderación para compras nuevas',x.weight+' %')+more('Más detalles',line('Liquidación media',x.duration===undefined?'Sin datos':x.duration.toFixed(1)+' días')+
      line('Mayor préstamo',x.largest)+line('Máximo simultáneo al cierre diario',x.peak)+line('Recuperado del total pactado',x.rate===undefined?'—':pct(x.rate))+
      line('Frecuencia estimada',x.frequency.toFixed(1)+' al mes')+line('Condonado',x.waived)+line('Cuotas vencidas por recuperar',x.covered,'Aproximación al importe que pudiste adelantar por esta persona')+
      line('Compras vinculadas a tarjeta',String(x.linked.length))+x.linked.map(q=>line(q.e.title||'Compra',q.s.remaining)).join('')+
      more('Evolución por día',x.curve.map(y=>line(fmt(y.date),y.running)).join(''))))).join('')||help('Todavía no hay préstamos otorgados.'))
  }
  const bags=envelopeView(b).bags
  if(page===5){
   const target=month(h.until),later=projection(b,now,13).slice(1).filter(x=>x.m<=target)
   const left=h.after-h.uncovered-sum(later.map(x=>x.pending+expected(b,x.m,now).remainingRide))
   const spare=left-c.reserve-c.small-c.flex
   html=line('Disponible hoy',w.available)+line('Libre sin fondos de transporte',h.free)+line('Dinero reservado',pct(w.saved,w.total))+cover+
    line('Después de pagos sin cobros',h.after)+line('Cierre previsto con ingresos',h.close,'Antes de compras nuevas')+
    line('Autonomía con gasto medio',h.daily?Math.floor(Math.max(0,h.free)/h.daily)+' días':'Sin historial','Consumo de los últimos 30 días')+
    '<h4>Vacaciones hasta '+fmt(h.until)+'</h4>'+help('Escenario sin nuevos ingresos ni devoluciones. Se apartan las obligaciones de meses completos hasta la fecha elegida y el transporte previsto. El saldo de sobres se aplica al mes actual.')+
    later.map(x=>line(label(x.m),x.pending)).join('')+
    line('Saldo después de compromisos',left)+line('Pequeños gastos',c.small)+line('Por si acaso',c.reserve)+line('Gastar o prestar',c.flex)+
    line(spare<0?'Falta para cubrir los tres apartados':'Sobra tras los tres apartados',Math.abs(spare))+
    line('Máximo diario para gastos pequeños',money(Math.floor(Math.max(0,Math.min(c.small,left-c.reserve-c.flex))/(days(now,h.until)+1))))+
    help('Estos apartados son referencias de la simulación. No modifican tus cuentas.')+
    '<button data-hh="6" class="outline">Cambiar vacaciones y sobres</button>'
  }
  if(page===6){
   const tick=(id:string,name:string,checked:boolean)=>'<label class="tick"><input type="checkbox" id="'+id+'" '+(checked?'checked':'')+'>'+safe(name)+'</label>'
   html=field('hhLimit','Límite mensual del libro',p.limit)+help('El límite se comparte con Deudas. Las demás preferencias quedan en este navegador para este libro.')+
    select('hhSource','Ingreso base',['Habitual y esperado','Promedio habitual de tres meses'],c.source)+
    select('hhRef','Comparar compromisos con',['Último mes similar','Mes previo','Hace seis meses','Hace un año'],c.reference)+
    field('hhRide','Transporte fijo este mes',h.fixed)+help('Se comparte con Balance general. Las cuentas de transporte se eligen allí.')+
    select('hhSeason','Temporada',['Calendario · '+(h.vacation?'vacaciones':'clases'),'Clases','Vacaciones'],c.season)+
    '<label>Fin de vacaciones<input id="hhUntil" type="date" min="'+now+'" max="'+onDay(now,31,12)+'" value="'+(c.until>=now?c.until:'')+'"></label>'+
    more('Reparto de vacaciones',field('hhReserve','Por si acaso',c.reserve)+field('hhSmall','Pequeños gastos',c.small)+field('hhFlex','Gastar o prestar',c.flex))+
    more('Sobres destinados a obligaciones',help('Elige solo los que usarás para pagar. El dinero de transporte se excluye de la cobertura.')+(bags.map((x,i)=>tick('hhBag'+i,x.name+' · '+money(x.held),c.bags.includes(x.name))).join('')||help('Todavía no hay sobres.')))+
    more('Semáforo en porcentaje',c.levels.map((n,i)=>'<label>'+cutNames[i+1]+(i===3?' por encima de':' desde')+'<input id="hhCut'+i+'" type="number" value="'+n+'"></label>').join(''))+
    more('Bloques visibles',['Minipanel en Balance','Original, pagado y pendiente','Ratios en resumen','Puntuación en resumen'].map((x,i)=>tick('hhShow'+i,x,!c.hidden.includes(i))).join(''))+
    '<p role="alert" id="hhError"></p><button class="primary" id="hhSave">Guardar preferencias</button>'
  }
  $('hhTitle').textContent=page?titles[page]!:'Salud financiera'
  root.innerHTML=header+html
  root.querySelectorAll<HTMLButtonElement>('[data-hh]').forEach(el=>el.onclick=()=>draw(Number(el.dataset.hh)))
  root.scrollTop=0
  if(page===2){
   let series:ReturnType<typeof projection>|undefined
   $('hhTry').onclick=()=>{
    const out=$('hhOutput')
    try{
     const price=amount(input('hhCost').value),term=asNumber('hhTerm'),offset=asNumber('hhStart')
     series??=projection(b,now,132)
     const v=options(series,price,term,offset)
     out.innerHTML='<h4>'+ (v.fits?'Cabe en el límite':'Supera el límite')+'</h4>'+
      line('Plazo mínimo que cabe',v.minimum?v.minimum+' meses':'Ninguno hasta 120')+
      line('Cuota uniforme máxima',v.max)+line('Precio máximo a ese plazo',v.maxPrice)+line('Primer inicio posible',v.start?label(v.start):'Fuera del horizonte')+
      help('Solo considera compromisos registrados o programados. No garantiza que haya efectivo disponible. Horizonte de 132 meses.')+
      v.rows.map(x=>line(label(x.m),x.amount,(x.left<0?'Faltan ':'Quedan ')+money(Math.abs(x.left))+' · Comprometido '+money(x.weighted))).join('')
    }catch(e){out.textContent=(e as Error).message}
   }
   for(const id of ['hhCost','hhTerm','hhStart'])input(id).oninput=()=>{$('hhOutput').textContent=''}
  }
  if(page===3){
   $('hhPay').onclick=()=>{
    const out=$('hhSchedule')
    try{
     const n=readCash('hhAdvance'),v=scheduleView(b,now,n)
     const last=v.final&&v.final>now?v.final:now
     const months=(Number(last.slice(0,4))-Number(m.slice(0,4)))*12+Number(last.slice(5,7))-Number(m.slice(5,7))
     out.innerHTML=line('Disponible tras adelanto',w.available-n)+line('Última cuota programada',v.final?fmt(last):'Sin cuotas pendientes')+
      line('Meses hasta la última cuota',String(months))+(v.unplanned?help('Quedan '+money(v.unplanned)+' sin calendario dentro del horizonte de 120 meses. La fecha cubre solo los pagos programados.'):'')+
      v.grouped.map(([key,value])=>more(label(key)+' · '+money(value),v.remaining.filter(x=>month(x.date<now?now:x.date)===key).map(x=>line(x.title,x.left,fmt(x.date)+' · '+x.info)).join(''))).join('')
    }catch(e){out.textContent=(e as Error).message}
   }
   $('hhPay').click()
   input('hhAdvance').oninput=()=>{$('hhSchedule').textContent=''}
  }
  if(page===6)$('hhSave').onclick=()=>{
   try{
    const limit=amount(input('hhLimit').value),ride=readCash('hhRide'),levels=c.levels.map((_,i)=>asNumber('hhCut'+i))
    if(levels.some((x,i)=>!Number.isInteger(x)||x<1||x>500||i>0&&x<=levels[i-1]!))throw Error('Usa cuatro porcentajes enteros crecientes entre 1 y 500.')
    if(!input('hhUntil').validity.valid)throw Error('Revisa la fecha final de vacaciones.')
    const next:Settings={levels,season:asNumber('hhSeason'),source:asNumber('hhSource'),reference:asNumber('hhRef'),until:input('hhUntil').value,
     reserve:readCash('hhReserve'),small:readCash('hhSmall'),flex:readCash('hhFlex'),
     bags:bags.filter((_,i)=>input('hhBag'+i).checked).map(x=>x.name),hidden:[0,1,2,3].filter(i=>!input('hhShow'+i).checked)}
    if(limit!==p.limit)commit({...b,revision:b.revision+1,policy:{...policy(b),limit}})
    if(ride!==h.fixed) localStorage.setItem(t.k+'.fixed.'+m,String(ride/100))
    savePref(key(),JSON.stringify(next));refresh();draw(0)
   }catch(e){$('hhError').textContent=(e as Error).message}
  }
 }
 function open(page:number){draw(page);panel.showModal();root.scrollTop=0}
 $('healthHome').onclick=$('healthMini').onclick=()=>open(0)
 $('healthLoan').onclick=()=>open(2)
 $('healthBag').onclick=()=>open(5)
 return refresh
}
