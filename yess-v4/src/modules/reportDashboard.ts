import {$,input,pesos,safe} from '../components/ui'
import {dateLabel as fmt,readPref,savePref} from '../components/format'
import {find,own,path,today,type Book,type Item} from '../core/ledger'
import {accountChange,comparisons,compareRanges,difference,inRange,overview,period,periods,yields,type Metric,type Span,type Stats} from '../core/overviewStats'
import {categoryName,type Fact} from '../core/statistics'
import {outlook} from '../core/timeline'
import {month,moveMonth} from '../core/subscriptions'
import {onDay} from '../core/cards'
import {shift} from '../core/budgets'
import {active,report} from '../core/goals'
import './reportDashboard.css'

const titles:Record<Metric,string>={income:'Entradas de dinero',expense:'Salidas de dinero',gained:'Ingresos',consumed:'Gastos',money:'En mis cuentas',available:'Disponible',reserved:'Reservado',saving:'Ahorro',travel:'Transporte',custody:'Dinero ajeno',collect:'Me deben',owe:'Debo',net:'Patrimonio neto',weighted:'Patrimonio ponderado',conservative:'Patrimonio conservador',services:'Suscripciones',earned:'Rendimientos',credit:'Crédito disponible',pending:'Pagos pendientes',free:'Tras compromisos',change:'Cambio patrimonial'}
const first:Metric[]=['income','expense','money','collect','owe','services','available','reserved','travel','saving','custody','net','weighted']
const secondary:Metric[]=['conservative','credit','pending','free','earned','change','gained','consumed']
const all=first.concat(secondary)
const val=(id:string)=>input(id).value
const opt=(id:string,label:string,list:string[],n=0)=>'<label>'+label+'<select id="'+id+'">'+list.map((x,i)=>'<option value="'+i+'" '+(i===n?'selected':'')+'>'+safe(x)+'</option>').join('')+'</select></label>'
const date=(id:string,label:string,d:string)=>'<label>'+label+'<input id="'+id+'" type="date" min="1901-01-01" max="'+today()+'" value="'+d+'"></label>'
const help=(s:string)=>'<p class="help">'+safe(s)+'</p>'
const row=(s:string,v:string|number)=>'<div class="rsRow"><span>'+safe(s)+'</span><strong>'+safe(typeof v==='number'?pesos(v):v)+'</strong></div>'
const percent=(n:number)=>document.documentElement.dataset.amounts==='hidden'?'••':n.toLocaleString('es-MX',{maximumFractionDigits:1})+' %'
const rangeText=(r:Span)=>fmt(r.start)+' – '+fmt(r.end)
const factRows=(b:Book,items:Fact[])=>[...items].sort((x,y)=>y.date.localeCompare(x.date)).map(f=>row(fmt(f.date)+' · '+f.label+(f.account?' · '+path(b,find(b,f.account)):''),f.amount)).join('')||help('Sin movimientos en estas fechas.')
function trend(values:number[]){
 if(values.length<2)return ''
 const min=Math.min(...values),max=Math.max(...values)
 const points=values.map((n,i)=>[(8+284*i/(values.length-1)),72-62*(n-min)/(max-min||1)].join(',')).join(' ')
 return '<svg class="rsTrend" role="img" aria-label="Evolución de saldo por fecha de movimiento" viewBox="0 0 300 82"><polyline fill="none" stroke="var(--blue)" stroke-width="2.5" points="'+points+'"/></svg>'
}
export function dashboard(get:()=>Book,scope:()=>string,commit:(b:Book)=>void,charts:()=>void){
 let root:HTMLElement
 const sheet=$<HTMLDialogElement>('rsSheet'),body=$('rsBody')
 const key=()=> 'analysis.'+scope()
 let travel:string[]=[],stats:Stats,base:Stats[]=[],weight=75,order=all,hidden:Metric[]=[],stars:Metric[]=[],view=0
 let mode=0,now=today()
 const save=()=>savePref(key(),JSON.stringify({weight,order,hidden,stars,view,mode}))
 function show(name:string,html:string){
  $('rsTitle').textContent=name
  body.innerHTML=html
  if(!sheet.open)sheet.showModal()
  body.scrollTop=0
 }
 function open(chosen:string[]){
  root=$('rsDashboard')
  now=today();travel=chosen
  let pref:{order?:Metric[],stars?:Metric[],hidden?:Metric[],weight?:number,view?:number,mode?:number}={}
  try{pref=JSON.parse(readPref(key())||'{}')??{}}catch{}
  const clean=(a?:Metric[])=>Array.isArray(a)?a.filter(x=>all.includes(x)):[]
  order=[...new Set(clean(pref.order).concat(all))];stars=clean(pref.stars);hidden=clean(pref.hidden)
  weight=pref.weight??75;view=pref.view??0;mode=pref.mode??0
  const terms=get().periods?.filter(t=>t.school&&t.start<=now).sort((a,z)=>z.start.localeCompare(a.start))??[]
  root.innerHTML='<details id="rsDates"><summary id="rsLabel"></summary><div class="rsGrid">'+opt('rsPeriod','Periodo',periods,2)+opt('rsCompare','Comparar con',comparisons)+'</div>'+
    '<div id="rsStep"><button id="rsPrev" aria-label="Periodo anterior">‹</button>'+date('rsAnchor','Fecha de referencia',now)+'<button id="rsNext" aria-label="Periodo siguiente">›</button></div>'+
    '<div id="rsSchool" hidden>'+opt('rsTerm','Periodo escolar',terms.map(t=>t.name))+'</div>'+
    '<div class="rsGrid" id="rsCustom" hidden>'+date('rsFrom','Desde',month(now)+'-01')+date('rsTo','Hasta',now)+'</div>'+
    '<div class="rsGrid" id="rsOther" hidden>'+date('rsFrom2','Comparar desde',moveMonth(now,-1)+'-01')+date('rsTo2','Hasta',onDay(now,31,-1))+'</div>'+
    '<div id="rsCaption"></div></details><div class="rsTools">'+opt('rsBasis','Perspectiva',['Flujo de dinero','Consumo','Patrimonio'],mode)+'<button id="rsSettings">Personalizar</button></div>'+
    '<div id="rsCompared"></div><div id="rsCards"></div><details><summary>Otros indicadores</summary><div id="rsExtra"></div></details>'+
    '<div id="rsJump"><button data-jump="rsBanks">Cuentas</button><button data-jump="rsDistribution">Distribución</button><button data-jump="rsGroups">Personas y gastos</button><button data-jump="rsHabits">Hábitos</button><button data-jump="ratioReport">Deudas</button></div>'+
    '<section id="rsBanks" class="loanBox"><div class="rsTools"><h4>Mis cuentas</h4>'+opt('rsView','Vista',['Cuadrícula','Lista','Institución','Naturaleza','Árbol'],view)+'</div><div id="rsAccounts"></div></section>'+
    '<details class="loanBox"><summary>Distribución y rendimientos</summary><div id="rsDistribution"></div></details>'+
    '<details class="loanBox"><summary>Personas, categorías y etiquetas</summary><div id="rsGroups"></div></details>'+
    '<details class="loanBox"><summary>Ahorro, metas y hábitos</summary><div id="rsHabits"></div></details>'+
    '<button id="rsReport" class="outline">Informe del periodo ›</button>'
  for(const id of ['rsPeriod','rsCompare','rsAnchor','rsFrom','rsTo','rsFrom2','rsTo2','rsTerm'])$(id).onchange=draw
  $('rsBasis').onchange=()=>{mode=+val('rsBasis');save();draw()}
  $('rsView').onchange=()=>{view=+val('rsView');save();draw()}
  $('rsSettings').onclick=settings
  root.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach(btn=>btn.onclick=()=>{
   const target=$(btn.dataset.jump!),section=target.closest('details')
   if(section)section.open=true
   ;(section??target).scrollIntoView({block:'start'})
  })
  for(const [id,n] of [['rsPrev',-1],['rsNext',1]] as const)$(id).onclick=()=>{
   const i=+val('rsPeriod'),anchor=val('rsAnchor')||now
   const d=i<2?shift(anchor,n*(i?7:1)):moveMonth(anchor,n*[0,0,1,2,3,6,12][i]!)+'-01'
   input('rsAnchor').value=d>now?now:d;draw()
  }
  draw()
 }
 function draw(){
  const b=get(),i=+val('rsPeriod'),j=+val('rsCompare'),d=val('rsAnchor')||now
  $('rsStep').hidden=i>=7;$('rsSchool').hidden=i!==7;$('rsCustom').hidden=i!==8;$('rsOther').hidden=j!==4
  const term=b.periods?.filter(t=>t.school&&t.start<=now).sort((a,z)=>z.start.localeCompare(a.start))[+val('rsTerm')]
  const r=i===7?{start:term?.start??'',end:term?.end??''}:i===8?{start:val('rsFrom'),end:val('rsTo')}:period(b,i,i===9?now:d,readPref('weekStart')==='Lunes')
  const fullEnd=r.end
  if(r.end>now&&i!==8)r.end=now
  const other={start:val('rsFrom2'),end:val('rsTo2')}
  const valid=(x:Span)=>x.start>='1901-01-01'&&x.start<=x.end&&x.end<=now
  const ok=valid(r)&&(j!==4||valid(other))
  for(const a of Array.from(root.children) as HTMLElement[])if(a.id==='rsJump'||a.id==='rsCompared'||a.id==='rsCards'||a.tagName==='DETAILS'&&a.id!=='rsDates'||a.tagName==='SECTION'||a.id==='rsReport')a.hidden=!ok
  $('rsLabel').textContent=periods[i]+(ok?' · '+rangeText(r):' · Elegir fechas')+' ▾'
  if(!ok){$('rsCaption').textContent=i===7&&!term?'No hay periodos escolares registrados.':'Revisa las fechas. El cierre debe ser hasta hoy.';return}
  $<HTMLButtonElement>('rsNext').disabled=fullEnd>=now
  const comparisons=compareRanges(b,r,j,now,other)
  stats=overview(b,r,travel,weight)
  base=comparisons.map(x=>overview(b,x,travel,weight))
  const old=r.end<now
  $('rsCaption').innerHTML='<strong>'+rangeText(r)+'</strong>'+help(!base.length?'Sin periodo anterior disponible.':(base.length>1?'Media · ':'Comparado con ')+rangeText({start:comparisons.at(-1)!.start,end:comparisons[0]!.end}))+
   ((old||base.length)?help('Histórico estimado con los movimientos, saldos iniciales y clasificación actual. Los meses sin registros pueden estar incompletos.'):'')
  $('rsCompared').textContent=base.length?'Variación · '+(base.length>1?'media de '+base.length+' meses':rangeText(base[0]!.r)):'Sin referencia'
  const primary=mode===0?first:mode===1?['gained','consumed',...first.slice(2)] as Metric[]:['net','weighted','change',...first.slice(0,11)] as Metric[]
  const visible=order.filter(x=>!hidden.includes(x))
  const top=[...new Set([...visible.filter(x=>stars.includes(x)),...primary.filter(x=>visible.includes(x))])]
  if(readPref(key()+'.sorted'))top.sort((a,z)=>Number(stars.includes(z))-Number(stars.includes(a))||order.indexOf(a)-order.indexOf(z))
  function cards(id:string,list:Metric[]){
   $(id).innerHTML=list.map(x=>'<button class="rsMetric" data-stat="'+x+'"><span>'+(stars.includes(x)?'★ ':'')+titles[x]+'</span><strong>'+pesos(stats.values[x])+'</strong>'+variation(x)+'</button>').join('')
  }
  cards('rsCards',top);cards('rsExtra',visible.filter(x=>!top.includes(x)))
  if(r.end===now){
   const close=outlook(b,now,onDay(now,31),now)?.close
   if(close!==undefined)$('rsExtra').insertAdjacentHTML('beforeend','<button class="rsMetric" id="rsForecast"><span>Cierre previsto</span><strong>'+pesos(close)+'</strong></button>')
   if($('rsForecast'))$('rsForecast').onclick=()=>$('lfForecast').click()
  }
  root.querySelectorAll<HTMLButtonElement>('[data-stat]').forEach(btn=>btn.onclick=()=>detail(btn.dataset.stat as Metric))
  accounts();groups()
  $('rsReport').onclick=()=>show('Informe del periodo',help(rangeText(r))+all.map(k=>row(titles[k],stats.values[k])+variation(k)).join(''))
 }
 function variation(k:Metric){
  if(!base.length)return ''
  const avg=Math.round(base.reduce((s,x)=>s+x.values[k],0)/base.length),v=difference(stats.values[k],avg)
  const good=['expense','consumed','owe','pending','services'].includes(k)?v.delta<0:v.delta>0
  return '<small class="'+(!v.delta||k==='custody'?'':good?'plus':'minus')+'">'+(v.delta>0?'↑ ':v.delta<0?'↓ ':'= ')+pesos(Math.abs(v.delta))+(v.percent===null?'':' · '+percent(Math.abs(v.percent)))+'</small>'
 }
 function detail(k:Metric){
  const {w,cut:b,values:v}=stats
  const list=(items:Item[])=>items.map(a=>row(path(b,a),w.balance[a.id]!)).join('')
  const loans=(items:typeof w.due)=>items.map(x=>row(find(b,x.entry.person!).name+' · '+x.entry.title,x.remaining)).join('')
  const labels:Partial<Record<Metric,string>>={income:'Entradas reales a fondos propios, incluidos préstamos y cobros.',expense:'Salidas reales, incluidos abonos y pagos de tarjeta. Se excluyen traslados internos y ajustes.',consumed:'Compras en su fecha de consumo e intereses. El pago de capital queda fuera.',gained:'Ingresos económicos sin capital prestado.',available:'Dinero propio menos reservas. Los pagos de mañana aún no se descuentan.',saving:'Cuentas de ahorro y sus apartados. Puede coincidir con dinero reservado.',pending:'Pagos y renovaciones pendientes al cierre, incluidos vencidos, hasta fin de ese mes.',services:'Gastos propios registrados como renovación durante el intervalo.',weighted:'Se recupera el '+weight+' % de lo que te deben. Esta ponderación es independiente de tu límite de crédito.'}
  let html=''
  if(['income','expense','gained','consumed','services','earned'].includes(k)){
   const rows=k==='services'?stats.services:k==='earned'?stats.earned:(k==='income'||k==='expense'?stats.cash:stats.use).filter(x=>x.income===(k==='income'||k==='gained'))
   html=factRows(b,rows)
  }else if(k==='collect')html=loans(w.claims)
  else if(k==='owe')html=loans(w.due)+w.cards.map(a=>row(a.name,-w.balance[a.id]!)).join('')
  else if(k==='credit')html=stats.credit.map(a=>row(a.name,stats.capacity(a))).join('')
  else if(k==='pending')html=stats.due.map(x=>row(fmt(x.date)+' · '+x.title,x.cents)).join('')
  else if(k==='free')html=row('Disponible',v.available)+row('Pendiente',-v.pending)
  else if(k==='change')html=row('Patrimonio final',w.net)+row('Menos patrimonio inicial',-stats.opening.net)
  else if(['net','weighted','conservative'].includes(k))html=row('Propio',w.total)+row('Saldo a favor en crédito',w.surplus)+row('Cobros considerados',k==='net'?w.receivable:k==='weighted'?Math.round(w.receivable*weight/100):0)+row('Deudas',-w.debts)
  else html=list(k==='money'?stats.ownAccounts:k==='reserved'?w.reserved:k==='available'?w.free:k==='travel'?stats.transport:k==='saving'?stats.saving:w.held)
  const extra=k==='income'?row('Ingresos sin capital prestado',v.gained):k==='expense'?row('Consumo adquirido',v.consumed):k==='gained'?row('Entradas de dinero',v.income):k==='consumed'?row('Salidas de dinero',v.expense):''
  show(titles[k],row('Total',v[k])+extra+help(rangeText(stats.r))+base.map(x=>row(rangeText(x.r),x.values[k])).join('')+variation(k)+help(labels[k]??'Desglose según el libro seleccionado.')+html+
    '<button class="outline" id="rsChart">Gráficas del mes de cierre ›</button><button class="outline" id="rsModule">Abrir módulo ›</button>')
  $('rsChart').onclick=()=>{sheet.close();input('reportMonth').value=month(stats.r.end);charts()}
  $('rsModule').onclick=()=>{sheet.close();$(k==='services'?'serviceHome':k==='collect'||k==='owe'?'loanHome':k==='credit'?'cardHome':k==='saving'?'savingHome':k==='pending'||k==='free'?'calendarHome':'worthHome').click()}
 }
 function accounts(){
  const {w,cut:b}=stats,items=stats.accounts.filter(x=>!x.archived||w.balance[x.id]||stats.opening.balance[x.id]||stats.entries.some(e=>e.account===x.id||e.to===x.id))
  const button=(a:Item)=>'<button class="rsAccount" data-ac="'+items.indexOf(a)+'"><span>'+safe(a.emoji+' '+(view===1||view===3?path(b,a):a.name))+'</span><strong>'+pesos(w.balance[a.id]!)+'</strong><small>'+safe(a.owner?'Resguardo · '+find(b,a.owner).name:a.reserved?'Reservado':a.nature??'')+'</small></button>'
  const area=$('rsAccounts')
  area.classList.toggle('rsGrid',view===0)
  if(view===1)area.innerHTML=items.map(button).join('')
  else if(view===2){
   const names=items.map(a=>a.card?.issuer?.trim()||(a.parent?find(b,a.parent).name:a.name))
   area.innerHTML=[...new Set(names)].map(name=>'<h5>'+safe(name)+'</h5>'+items.filter((_,i)=>names[i]===name).map(button).join('')).join('')
  }
  else if(view===3)area.innerHTML=[...new Set(items.map(x=>x.nature))].map(n=>'<h5>'+safe(n??'Otra')+'</h5>'+items.filter(x=>x.nature===n).map(button).join('')).join('')
  else area.innerHTML=items.filter(a=>!a.parent||!items.some(x=>x.id===a.parent)).map(a=>{
   const children=items.filter(x=>x.parent===a.id)
   const total=[a,...children].filter(own).reduce((s,x)=>s+w.balance[x.id]!,0)
   return '<div class="rsBank">'+button(a)+(children.length?'<details '+' '+'><summary>'+children.length+' apartados · '+pesos(total)+' propios</summary>'+children.map(button).join('')+'</details>':'')+'</div>'
  }).join('')
  area.querySelectorAll<HTMLButtonElement>('[data-ac]').forEach(el=>el.onclick=()=>accountSheet(items[Number(el.dataset.ac)]!))
 }
 function accountSheet(a:Item){
  const {entries,opening,w,r,cut:b}=stats
  const rows=entries.filter(e=>e.account===a.id||e.to===a.id).sort((x,y)=>x.date.localeCompare(y.date))
  const buckets=new Map<string,number>()
  let income=0,expense=0,adjust=0
  for(const e of rows){
   const n=accountChange(e,a.id)
   buckets.set(e.date,(buckets.get(e.date)??0)+n)
   if(e.adjustment||e.cardAction==='adjustment')adjust+=n
   else if(e.kind==='Ingreso')income+=n
   else if(e.kind==='Gasto')expense-=n
  }
  const balances=[opening.balance[a.id]!]
  for(const n of buckets.values())balances.push(balances.at(-1)!+n)
  const checks=(b.checks??[]).filter(x=>x.account===a.id&&inRange(x.date,r))
  const delta=rows.reduce((s,e)=>s+(e.kind==='Transferencia'?accountChange(e,a.id):0),0)
  show(path(b,a),help(rangeText(r)+' · Saldos directos')+row('Saldo inicial',balances[0]!)+row('Ingresos',income)+row('Gastos',-expense)+row('Transferencias netas',delta)+row('Ajustes',adjust)+row('Saldo final',w.balance[a.id]!)+
   (own(a)&&w.total>0?row('Del dinero propio',percent(w.balance[a.id]!*100/w.total)):'')+
   '<h4>Evolución por día con actividad</h4>'+trend(balances)+
   '<details><summary>Movimientos · '+rows.length+'</summary>'+rows.reverse().map(e=>row(fmt(e.date)+' · '+(e.title||e.kind),accountChange(e,a.id))).join('')+'</details>'+
   '<details><summary>Diferencias por conciliación</summary>'+checks.map(x=>row(fmt(x.date)+(x.group?' · grupo':''),x.observed-x.expected)).join('')+rows.filter(e=>e.adjustment).map(e=>row(fmt(e.date)+' · '+e.adjustment!.reason,accountChange(e,a.id))).join('')+(!checks.length&&!rows.some(e=>e.adjustment)?help('Sin conciliaciones registradas.'):'')+'</details>')
 }
 function groups(){
  const {cut:b,w,entries,earned,use,ownAccounts}=stats
  const aggregate=(pairs:[string,number][])=>{
   const sums=new Map<string,number>()
   for(const [k,v] of pairs)sums.set(k,(sums.get(k)??0)+v)
   return [...sums].sort((a,z)=>z[1]-a[1]).map(([k,n])=>row(k,n)).join('')||help('Sin registros.')
  }
  const saved=ownAccounts.map(a=>[a.envelope||(!a.reserved?'Disponible':'Otras reservas'),w.balance[a.id]!] as [string,number])
  const byBank=ownAccounts.map(a=>[a.parent?find(b,a.parent).name:a.name,w.balance[a.id]!] as [string,number])
  $('rsDistribution').innerHTML='<h5>Ubicación · propio</h5>'+aggregate(byBank)+'<h5>Destino y acceso</h5>'+aggregate(saved)+
    '<h5>Titular</h5>'+row('Propio',w.total)+aggregate(w.held.map(a=>[find(b,a.owner!).name,w.balance[a.id]!]))+
    row('Compromisos pendientes',stats.values.pending)+'<h5>Rendimientos registrados por cuenta</h5>'+aggregate(earned.map(x=>[path(b,find(b,x.account)),x.amount]))+
    help('Usa la categoría de ingreso Rendimientos o sus subcategorías. Se ordenan por importe recibido.')+
    (!yields(b).length?'<button class="outline" id="rsYield">Crear categoría Rendimientos</button>':'')
  if($('rsYield'))$('rsYield').onclick=()=>{
   const book=get()
   if(yields(book).length)return
   commit({...book,revision:book.revision+1,items:[...book.items,{id:crypto.randomUUID(),type:'category',emoji:'📈',name:'Rendimientos',scope:'Ingreso',color:'#20b597'}]})
   draw()
  }
  const tags=b.tags??[]
  $('rsGroups').innerHTML='<h5>Por cobrar por persona</h5>'+aggregate(w.claims.map(x=>[find(b,x.entry.person!).name,x.remaining]))+
   '<h5>Por pagar por persona</h5>'+aggregate(w.due.map(x=>[find(b,x.entry.person!).name,x.remaining]))+
   '<h5>Consumo por categoría</h5>'+aggregate(use.filter(x=>!x.income).map(x=>[categoryName(b,x.category),x.amount]))+
   '<h5>Gasto por etiqueta</h5>'+aggregate(use.filter(x=>!x.income).flatMap(x=>(x.tagIds??[]).map(id=>[tags.find(t=>t.id===id)?.name??'Otra',x.amount] as [string,number])))+help('Un gasto con dos etiquetas aparece en ambas.')
  const small=use.filter(x=>!x.income&&x.amount<3000)
  const goals=(get().goals??[]).filter(active)
  $('rsHabits').innerHTML=row('Gastos menores de $30 · '+small.length,small.reduce((s,x)=>s+x.amount,0))+
    row('Días con movimientos propios',String(new Set(entries.filter(e=>e.account&&!find(b,e.account).owner).map(x=>x.date)).size))+
    '<h5>Metas activas hoy</h5>'+goals.map(g=>row(g.name,report(get(),g).saved)).join('')+'<button id="rsGoals" class="outline">Metas y deseos ›</button>'
  $('rsGoals').onclick=()=>$('savingHome').click()
 }
 function settings(){
  let draft=[...order],hide=[...hidden],fav=[...stars],rate=weight,drag=-1
  function list(){
   $('rsOrder').innerHTML=draft.map((k,i)=>'<div class="rsSort" draggable="true"><label class="tick"><input type="checkbox" '+(hide.includes(k)?'':'checked')+'>'+titles[k]+'</label><button aria-label="Favorito" aria-pressed="'+fav.includes(k)+'">'+(fav.includes(k)?'★':'☆')+'</button><button aria-label="Subir">↑</button><button aria-label="Bajar">↓</button></div>').join('')
   function move(i:number,j:number){if(i<0||j<0||j>=draft.length)return;draft.splice(j,0,draft.splice(i,1)[0]!);list()}
   $('rsOrder').querySelectorAll<HTMLElement>('.rsSort').forEach((el,i)=>{
    const k=draft[i]!,buttons=el.querySelectorAll('button')
    el.querySelector('input')!.onchange=()=>{hide=hide.includes(k)?hide.filter(x=>x!==k):[...hide,k]}
    buttons[0]!.onclick=()=>{fav=fav.includes(k)?fav.filter(x=>x!==k):[...fav,k];list()}
    buttons[1]!.onclick=()=>move(i,i-1);buttons[2]!.onclick=()=>move(i,i+1)
    el.ondragstart=()=>{drag=i};el.ondragover=e=>e.preventDefault();el.ondrop=e=>{e.preventDefault();move(drag,i);drag=-1}
   })
  }
  show('Personalizar',help('Marca lo visible. Usa la estrella para fijarlo arriba. Arrastra o usa las flechas para ordenar.')+
   '<label>Recuperación estimada de préstamos (%)<input type="number" id="rsWeight" min="0" max="100" value="'+rate+'"></label><div id="rsOrder"></div><button class="primary" id="rsSave">Guardar</button>')
  list()
  $('rsSave').onclick=()=>{
   if(!val('rsWeight')||!input('rsWeight').reportValidity())return
   weight=Number(val('rsWeight'));order=draft;stars=fav;hidden=hide
   savePref(key()+'.sorted','1');save();sheet.close();draw()
  }
 }
 return {open,update:(ids:string[])=>{travel=ids;draw()},basis:()=>mode}
}
