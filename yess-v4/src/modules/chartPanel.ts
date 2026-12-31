import {$,input,pesos,safe} from '../components/ui'
import {readPref,savePref,dateLabel as fmt} from '../components/format'
import {today,find,path,own,type Book} from '../core/ledger'
import {asOf,period,periods,months,inRange,compareRanges,type Span} from '../core/overviewStats'
import {month,moveMonth} from '../core/subscriptions'
import {onDay} from '../core/cards'
import {shift} from '../core/budgets'
import {amountOf,group,nameOf,place,dataset,selected,scale,units,types,clearFilters,sums,buckets,categories,heat,waterfall,projected,balanceSeries,type Point,type Filters,type Datum} from '../core/chartData'
import {graphic,thermal,sankey,colors} from './chartSvg'
import './chartPanel.css'

const tabs=['Ingresos y gastos','Categorías','Mapa de calor','Evolución','Recorrido del dinero','Cascada','Comparar','Real y proyectado']
const metrics=['Gastos','Ingresos','Balance neto','Días sin gasto','Actividad de cuenta']
const lines=['Propio','Disponible','Reservado','Ahorro','Patrimonio','Ponderado','Debo','Me deben','Cuenta','Transporte','Resguardos']
const dims=['Cuentas','Categorías','Personas','Periodos','Semestres escolares']
const sel=(id:string,label:string,opts:string[],i=0)=>'<label>'+label+'<select id="'+id+'">'+opts.map((o,k)=>'<option value="'+k+'" '+(k===i?'selected':'')+'>'+safe(o)+'</option>').join('')+'</select></label>'
const dt=(id:string,label:string,d:string)=>'<label>'+label+'<input type="date" min="1901-01-01" max="2199-12-31" id="'+id+'" value="'+d+'"></label>'
const check=(id:string,title:string,on=false)=>'<label class="tick"><input type="checkbox" id="'+id+'" '+(on?'checked':'')+'>'+safe(title)+'</label>'
const hint=(x:string)=>'<p class="help">'+safe(x)+'</p>'
const row=(a:string,v:string)=>'<div class="cxRow"><span>'+safe(a)+'</span><strong>'+safe(v)+'</strong></div>'
const value=(id:string)=>input(id).value
const num=(id:string)=>Number(value(id))
const pair=(s:string)=>'<div class="cxPair">'+s+'</div>'
const button=(id:string,title:string)=>'<button id="'+id+'">'+safe(title)+'</button>'
const spanText=(r:Span)=>fmt(r.start)+' – '+fmt(r.end)
type Saved={name:string,filters:Filters,period:number,date:string,from:string,to:string,term?:string,basis:number,scale:number}
export function chartPanel(get:()=>Book,scope:()=>string){
 const wrap=$('cxPanel'),dialog=$<HTMLDialogElement>('cxDialog'),details=$<HTMLDialogElement>('cxDetail')
 let b:Book,now='',tab=0,anchor='',threshold=5,parent='',off:number[]=[],chart='',points:Point[]=[],labels:string[]=[],range:Span,all:Datum[]=[],rows:Datum[]=[],f=clearFilters()
 let saved:Saved[]=[],chosen=[0,1,4],layout=1,visible=tabs.map((_,i)=>i),primary=0,source=0
 let options:Record<keyof Filters,string[][]>,terms:NonNullable<Book['periods']>=[]
 const pref=()=> 'chartPanel.'+scope()
 const save=()=>savePref(pref(),JSON.stringify({saved,threshold,primary,visible,chosen,source}))
 const on=(id:string,cb:()=>void)=>{$(id).onclick=cb}
 const hidden=()=>document.documentElement.dataset.amounts==='hidden'||input('cxHide').checked
 const money=(n:number)=>!Number.isFinite(n)?'—':hidden()?'••••':pesos(n)
 const display=(n:number)=>tab===2&&num('cxHeat')===3?(n?'Sin gasto':'Con gasto'):money(n)
 const monday=()=>readPref('weekStart')==='Lunes'
 function open(){
  b=get();now=anchor=today();terms=(b.periods??[]).filter(t=>t.school)
  let p:any={}
  try{p=JSON.parse(readPref(pref())||'{}')}catch{}
  saved=p.saved??[];primary=p.primary??0;visible=p.visible?.length?p.visible:tabs.map((_,i)=>i);chosen=p.chosen??[0,1,4]
  threshold=p.threshold??5;source=num('rsChartBasis')===1?1:0
  tab=primary;parent='';off=[];f=clearFilters()
  const items=(type:string)=>b.items.filter(a=>a.type===type&&!a.owner).map(a=>[a.id,path(b,a)])
  options={accounts:items('account'),categories:items('category').map(([id,name])=>['cat:'+id,name!]),people:items('person'),kinds:types.map(t=>[t,t])}
  wrap.innerHTML='<div class="cxBar">'+button('cxFilter','Filtros')+button('cxSetup','Panel')+button('cxExpand','Ampliar')+'</div>'+
    '<div id="cxPrefs" hidden>'+sel('cxPrimary','Principal',tabs,primary)+tabs.map((t,i)=>check('cxTab'+i,t,visible.includes(i))).join('')+button('cxApply','Guardar panel')+'</div>'+
    '<div id="cxFilters" hidden>'+pair(sel('cxSource','Datos',['Flujo de dinero','Consumo'],source)+sel('cxScale','Escala',units))+
    '<div id="cxChoices"></div><div id="cxSaved"></div><label>Nombre del filtro<input id="cxName" maxlength="60"></label><div class="cxBar">'+button('cxKeep','Guardar favorito')+button('cxReset','Limpiar')+'</div></div>'+
    '<div id="cxTabs"></div><div id="cxNav">'+button('cxPrev','‹')+sel('cxPeriod','Periodo',periods,2)+button('cxNext','›')+'</div>'+
    '<div id="cxAnchor">'+dt('cxDate','Fecha de referencia',now)+'</div><div id="cxTermWrap">'+sel('cxTerm','Semestre escolar',terms.map(t=>t.name))+'</div>'+
    '<div id="cxCustom">'+pair(dt('cxFrom','Desde',month(now)+'-01')+dt('cxTo','Hasta',now))+'</div>'+
    '<button id="cxCaption"></button><div id="cxControls"></div><div id="cxSummary"></div><div id="cxLegend"></div>'+
    '<div id="cxPlot"></div><div id="cxNote"></div><div class="cxBar">'+check('cxHide','Ocultar montos')+button('cxExport','Imagen SVG')+'</div>'+
    '<details id="cxTable"><summary>Tabla de datos</summary><div id="cxRows"></div></details>'
  $('cxAnchor').hidden=true
  on('cxCaption',()=>{if(num('cxPeriod')<7)$('cxAnchor').hidden=!$('cxAnchor').hidden})
  on('cxFilter',()=>{$('cxFilters').hidden=!$('cxFilters').hidden})
  on('cxSetup',()=>{$('cxPrefs').hidden=!$('cxPrefs').hidden})
  on('cxExpand',()=>{
   if(dialog.open){dialog.close();return}
   $('cxWide').append(wrap);dialog.showModal();$('cxExpand').textContent='Reducir'
  })
  dialog.onclose=()=>{$('cxSlot').append(wrap);$('cxExpand').textContent='Ampliar'}
  on('cxApply',()=>{
   primary=num('cxPrimary');visible=tabs.map((_,i)=>i).filter(i=>i===primary||input('cxTab'+i).checked)
   input('cxTab'+primary).checked=true;save();$('cxPrefs').hidden=true;switchTo(primary)
  })
  on('cxReset',()=>{f=clearFilters();choices();parent='';draw()})
  on('cxKeep',()=>{
   const name=value('cxName').trim()
   if(!name){input('cxName').focus();return}
   saved=[{name,filters:structuredClone(f),period:num('cxPeriod'),date:anchor,from:value('cxFrom'),to:value('cxTo'),term:terms[num('cxTerm')]?.id,basis:source,scale:num('cxScale')},...saved.filter(s=>s.name!==name)]
   input('cxName').value='';save();favorites()
  })
  for(const id of ['cxTerm','cxDate','cxFrom','cxTo','cxPeriod','cxSource','cxScale','cxHide'])$(id).onchange=()=>{
   if(id==='cxPeriod'&&tab===2)input('cxLayout').value=String(num(id)===2?0:num(id)===5?1:num(id)===6?2:3)
   source=num('cxSource');anchor=value('cxDate')||now;parent='';draw()
  }
  on('cxPrev',()=>move(-1));on('cxNext',()=>move(1));on('cxExport',download)
  let startX=0,startY=0
  $('cxCaption').ontouchstart=e=>{startX=e.touches[0]!.clientX;startY=e.touches[0]!.clientY}
  $('cxCaption').ontouchend=e=>{const dx=e.changedTouches[0]!.clientX-startX;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(e.changedTouches[0]!.clientY-startY)*1.6)move(dx<0?1:-1)}
  choices();favorites();switchTo(tab)
 }
 function choices(){
  const keys=Object.keys(options) as (keyof Filters)[]
  $('cxChoices').innerHTML=keys.map((key,i)=>'<details><summary>'+['Cuentas','Categorías','Personas','Tipos'][i]+'</summary>'+options[key].map(([id,name],j)=>check('cf'+key+j,name!,f[key].includes(id!))).join('')+'</details>').join('')
  for(const key of keys)options[key].forEach((_,i)=>$('cf'+key+i).onchange=()=>{
   f[key]=options[key].filter((_,j)=>input('cf'+key+j).checked).map(a=>a[0]!)
   parent='';draw()
  })
 }
 function favorites(){
  $('cxSaved').innerHTML=saved.map((s,i)=>'<div class="cxBar">'+button('cv'+i,s.name)+button('cd'+i,'Eliminar')+'</div>').join('')
  saved.forEach((s,i)=>{
   on('cd'+i,()=>{saved.splice(i,1);save();favorites()})
   on('cv'+i,()=>{
    f=structuredClone(s.filters);parent='';anchor=s.date;source=s.basis
    for(const [id,v] of Object.entries({cxSource:source,cxPeriod:s.period,cxDate:anchor,cxFrom:s.from,cxTo:s.to,cxScale:s.scale,cxTerm:terms.findIndex(t=>t.id===s.term)}))input(id).value=String(v)
    if(tab===2)input('cxLayout').value=String(s.period===2?0:s.period===5?1:s.period===6?2:3)
    choices();$('cxFilters').hidden=true;draw()
   })
  })
 }
 function move(n:number){
  const i=num('cxPeriod')
  if(i>=7)return
  const d=i<2?shift(anchor,n*(i?7:1)):moveMonth(anchor,n*months[i]!)+'-01'
  if(d<'1901-01-01'||d>'2199-12-31')return
  anchor=d;input('cxDate').value=d;draw()
 }
 function switchTo(n:number){
  tab=n;off=[];parent=''
  $('cxTabs').innerHTML=[primary,...visible.filter(x=>x!==primary)].map(i=>'<button id="cxGo'+i+'" aria-pressed="'+(i===tab)+'">'+tabs[i]+'</button>').join('')
  visible.forEach(i=>on('cxGo'+i,()=>switchTo(i)))
  $('cxGo'+n).scrollIntoView({block:'nearest',inline:'nearest'})
  const style=(list:string[])=>sel('cxStyle','Visualización',list)
  const ac=sel('cxAccount','Cuenta',options.accounts.map(x=>x[1]!))
  const controls=[
   style(['Barras','Líneas','Área']),
   pair(style(['Horizontales','Pastel','Radar'])+sel('cxDir','Medir',['Gastos','Ingresos']))+check('cxFlat','Vista plana')+
    '<label>Otros · menos del <output id="cxPct">'+threshold+'</output> %<input id="cxThreshold" type="range" min="0" max="20" step="1" value="'+threshold+'"></label><div id="cxBack"></div>',
   pair(sel('cxHeat','Medir',metrics)+sel('cxLayout','Formato',['Mes','Semestre','Año','Meses agrupados'],1))+'<div id="cxActivity">'+ac+'</div>',
   style(['Líneas','Área'])+'<details><summary>Elegir hasta tres líneas</summary>'+lines.map((x,i)=>check('cl'+i,x,chosen.includes(i))).join('')+ac+'</details>',
   sel('cxRoute','Recorrido',['Ingresos → categorías','Ingresos → cuentas → categorías','Ingresos → compromisos y remanente']),
   sel('cxGroup','Agrupar por',['Tipo de movimiento','Categoría','Cuenta']),
   sel('cxCompare','Comparar',dims)+'<div id="cxCompareFields"></div>',
   hint('Saldo propio real y cierres previstos con recuperación de préstamos del 0 % y 100 %. Los tramos futuros son discontinuos.')
  ]
  $('cxControls').innerHTML=controls[n]!
  if(n===2||n===7){input('cxPeriod').value='5';layout=1}
  if(n===7&&period(b,5,anchor).end<=now){
   input('cxPeriod').value='8'
   input('cxFrom').value=moveMonth(now,-2)+'-01'
   input('cxTo').value=onDay(now,31,3)
  }
  if(n===6)compareFields()
  $('cxControls').onchange=e=>{
   const id=(e.target as HTMLElement).id
   if(id==='cxCompare')compareFields()
   if(id==='cxFlat'||id==='cxDir')parent=''
   if(id==='cxLayout'){layout=num(id);input('cxPeriod').value=String([2,5,6,6][layout])}
   if(/^cl\d+$/.test(id)){
    let next=lines.map((_,i)=>i).filter(i=>input('cl'+i).checked)
    if(id==='cl10'&&input(id).checked)next=[10]
    else if(id!=='cl10')next=next.filter(i=>i!==10)
    if(next.length&&next.length<=3)chosen=next
    lines.forEach((_,i)=>input('cl'+i).checked=chosen.includes(i));save()
   }
   off=[];draw()
  }
  if(n===1)$('cxThreshold').oninput=()=>{threshold=num('cxThreshold');$('cxPct').textContent=String(threshold);save();draw()}
  draw()
 }
 function compareFields(){
  const i=num('cxCompare'),list=[options.accounts,options.categories,options.people,[],terms.map(t=>[t.id,t.name])][i]!.map(x=>x[1]!)
  const r=period(b,2,now),prev=compareRanges(b,r,0,now,r)[0]!
  $('cxCompareFields').innerHTML=i===3?pair(dt('cxA','Otro inicio',prev.start)+dt('cxB','Otro cierre',prev.end)):pair(sel('cxA','Primero',list)+sel('cxB','Segundo',list,1))
 }
 function draw(){
  const i=num('cxPeriod'),term=terms[num('cxTerm')]
  $('cxTermWrap').hidden=i!==7;$('cxCustom').hidden=i!==8
  $('cxPrev').hidden=$('cxNext').hidden=i>=7
  if(i>=7)$('cxAnchor').hidden=true
  const span=i===7?{start:term?.start??'',end:term?.end??''}:i===8?{start:value('cxFrom'),end:value('cxTo')}:period(b,i,anchor,monday())
  range={...span}
  $('cxCaption').textContent=span.start?spanText(span)+(i<7?' ▾':''):'Elige un periodo'
  const count=Object.values(f).flat().length
  $('cxFilter').textContent='Filtros'+(count?' · '+count:'')
  $('cxSummary').innerHTML=$('cxLegend').innerHTML=$('cxNote').innerHTML=$('cxRows').innerHTML=$('cxPlot').innerHTML=''
  chart='';labels=[];points=[]
  try{
   if(!span.start||span.start<'1901-01-01'||span.end> '2199-12-31'||span.end<span.start)throw Error('Selecciona un intervalo válido o registra un periodo escolar.')
   const unit=num('cxScale')||scale(i)
   const data=dataset(b,source===1).filter(x=>x.date<=now)
   all=selected(b,data,f);rows=all.filter(x=>inRange(x.date,span))
   const actual={start:span.start,end:span.end>now?now:span.end}
   let note='',style='',ignore=false
   const totals=['Ingresos','Gastos','Neto']
   if(tab===0){
    points=buckets(rows,actual,unit,monday());labels=totals;style=['Barras','Líneas','Área'][num('cxStyle')]!
    if(unit===1&&i!==0)note='Horas agrupadas entre todos los días del intervalo.'
   }
   if(tab===1){
    style=['Horizontales','Pastel','Radar'][num('cxStyle')]!
    const inc=!!num('cxDir')
    const sourceRows=rows.filter(x=>x.income===inc)
    labels=[inc?'Ingresos':'Gastos']
    points=categories(b,sourceRows,parent,input('cxFlat').checked,threshold)
    $('cxBack').innerHTML=parent?button('cxUp','‹ '+nameOf(b,parent)):''
    if(parent)on('cxUp',()=>{parent='';draw()})
    note='Pulsa una categoría para ver su desglose. Otros reúne los importes inferiores al umbral.'+(style==='Radar'?' El radar muestra hasta diez grupos.':'')
   }
   if(tab===2){
    const k=num('cxHeat'),id=options.accounts[num('cxAccount')]?.[0]
    $('cxActivity').hidden=k!==4
    layout=num('cxLayout')
    if(layout!==3&&i!==[2,5,6][layout]){layout=i===2?0:i===5?1:i===6?2:3;input('cxLayout').value=String(layout)}
    if(Date.parse(span.end)-Date.parse(span.start)>366*86400000)throw Error('Para el mapa elige un intervalo de hasta un año.')
    if(k===4){
     rows=b.entries.filter(e=>(e.account===id||e.to===id)&&inRange(e.date,span)&&e.date<=now&&!e.review&&!e.adjustment)
      .map(e=>({e,id:e.id,category:e.category,parent:e.category,account:id!,date:e.date,income:e.to===id||e.kind==='Ingreso',amount:e.cents,label:e.title||e.kind}))
     rows=selected(b,rows.map(x=>({...x,category:'cat:'+x.category,parent:'cat:'+(b.items.find(a=>a.id===x.category)?.parent??x.category)})),f)
    }
    points=heat(rows,span,k,now);labels=[metrics[k]!]
    chart=thermal(points,layout,k,monday(),document.documentElement.dataset.style==='walnut'?'#d99551':'#669fff')
    note=(k===3?points.filter(x=>x.values[0]).length+' días sin gasto. Incluye días sin registros. ':k===4?'Volumen de la cuenta directa, con transferencias. ':'Más intensidad indica un importe mayor. ')+ 'Toca un día para abrir sus movimientos. Las fechas futuras se omiten.'
   }
   if(tab===3){
    ignore=true
    const travelKey='yess.transport.v12.'+scope()+b.primary
    const fallback=b.items.filter(a=>a.nature==='Transporte'||/^(monedero|metro( \d+)?|transporte|pasajes)$/i.test(a.name)).map(a=>a.id)
    const travel=JSON.parse(localStorage.getItem(travelKey)??'null')??fallback
    const weight=JSON.parse(readPref('analysis.'+scope())||'{}').weight??75
    const id=options.accounts[num('cxAccount')]?.[0]??''
    labels=chosen.map(x=>lines[x]!)
    points=balanceSeries(b,buckets(rows,actual,Math.max(2,unit),monday()),labels,travel,weight,id)
    if(labels.includes('Cuenta')&&id)labels[labels.indexOf('Cuenta')]=place(b,id)
    style=num('cxStyle')?'Área':'Líneas'
    note='Saldos reconstruidos al cierre de cada intervalo. Resguardos se muestra por separado.'
   }
   if(tab===4){
    const result=sankey(b,rows,num('cxRoute'),!hidden())
    chart=result.svg;points=result.nodes;labels=['Monto']
    note='Distribución estimada proporcional al importe. La cuenta corresponde a la salida registrada. El origen exacto del dinero no se puede deducir. Compromisos agrupa préstamos, tarjetas y suscripciones.'
   }
   if(tab===5){
    const whole=!count&&!source
    points=waterfall(asOf(b,actual.end),rows,span.start,num('cxGroup'),whole)
    labels=['Importe'];style='Cascada'
    note=whole?'Parte del saldo inicial propio. Los ajustes y diferencias se presentan por separado.':'Cambio neto de la selección desde cero.'
   }
   if(tab===6){
    labels=totals;style='Barras'
    const k=num('cxCompare')
    if(k===3){
     const other={start:value('cxA'),end:value('cxB')}
     if(!other.start||other.end<other.start)throw Error('Revisa el segundo intervalo.')
     points=[span,other].map(r=>{const part=all.filter(x=>inRange(x.date,r));return {label:spanText(r),values:sums(part),rows:part}})
    }else{
     const field=(['accounts','categories','people'] as const)[k]
     if((field?options[field]:terms).length<2||num('cxA')===num('cxB'))throw Error('Elige dos elementos distintos de esta lista.')
     points=['cxA','cxB'].map(id=>{
      const term=terms[num(id)]
      const option=field?options[field][num(id)]!:undefined
      const part=field?selected(b,rows,{...clearFilters(),[field]:[option![0]]}):all.filter(x=>inRange(x.date,term!))
      return {label:option?.[1]??term!.name,values:sums(part),rows:part}
     })
    }
    note=points.map(p=>p.label+' · '+money(p.values[2]!)).join('  /  ')
   }
   if(tab===7){
    if(Date.parse(span.end)-Date.parse(span.start)>1096*86400000)throw Error('Elige hasta tres años para la curva diaria.')
    ignore=true;labels=['Real','Nada','Todo'];style='Futuro'
    points=projected(b,span,now)
    note='Proyección con los periodos y compromisos del libro. Los cobros sin fecha no se suponen. '+(span.end<=now?'Elige un intervalo que incluya fechas futuras.':'')
   }
   if(tab===7)for(const point of points)if(point.date!<=now)point.rows=data.filter(x=>x.date===point.date)
   if(tab===0&&!rows.length){$('cxPlot').innerHTML=hint('Sin movimientos para este intervalo.');return}
   if(style)chart=graphic(points,style,labels,off,!hidden())
   if(!points.length||!chart){$('cxPlot').innerHTML=hint('Sin registros para esta selección.');return}
   const toggle=['Barras','Líneas','Área','Futuro'].includes(style)
   const numbers=tab===0?sums(rows):tab===3||tab===7?points.at(-1)!.values:[]
   $('cxLegend').innerHTML=labels.map((l,j)=>'<button data-cx-series="'+j+'" aria-pressed="'+!off.includes(j)+'" '+(toggle?'':'disabled')+'><i style="background:'+colors[j]+'"></i>'+safe(l)+(numbers.length?'<strong>'+display(numbers[j]!)+'</strong>':'')+'</button>').join('')
   if(toggle)$('cxLegend').querySelectorAll('button').forEach((btn,k)=>btn.onclick=()=>{
    if(off.includes(k))off=off.filter(x=>x!==k)
    else if(off.length<labels.length-1)off.push(k)
    draw()
   })
   $('cxNote').innerHTML=hint((ignore?'Libro completo · sin filtros de movimientos. ':source?'Consumo · ':'Flujo de dinero · ')+note)
   const host=$('cxPlot')
   host.innerHTML=chart
   const svg=host.querySelector('svg')!
   if((svg.width.baseVal.value>550&&tab!==7&&points.length>35)||tab===4)svg.style.minWidth=svg.width.baseVal.value+'px'
   if(tab===2&&layout===1)svg.style.minWidth='440px'
   if(tab===7&&svg.width.baseVal.value>650)svg.style.minWidth='650px'
   host.scrollLeft=0;host.scrollTop=0
   host.querySelectorAll<SVGGElement>('[data-point]').forEach(el=>{
    el.onclick=()=>detail(points[Number(el.dataset.point)]!)
    el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();detail(points[Number(el.dataset.point)]!)}}
   })
   $('cxRows').innerHTML=points.map((x,i)=>'<button data-idx="'+i+'">'+row(x.label,x.values.map((v,j)=>labels[j]+' '+display(v)).join(' · '))+'</button>').join('')
   $('cxRows').querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>detail(points[i]!))
  }catch(e){$('cxPlot').textContent=(e as Error).message}
 }
 function detail(p:Point){
  const items=p.rows
  let html=p.values.map((n,i)=>row(labels[i]!,display(n))).join('')
  function listing(list:Datum[]){return [...list].sort((a,z)=>z.date.localeCompare(a.date)).map(x=>row(fmt(x.date)+' · '+x.label+' · '+place(b,x.account),(x.income?'+':'−')+money(x.amount))).join('')}
  const grouped=(key:(x:Datum)=>string)=>group(items,key).sort((a,z)=>amountOf(z[1])-amountOf(a[1])).map(([name,list])=>row(name,money(amountOf(list)))).join('')
  if(tab===1){
   const share=amountOf(items)/Math.max(1,points.reduce((n,x)=>n+x.values[0]!,0))
   const names=group(items,x=>x.label).sort((a,z)=>z[1].length-a[1].length)
   html+=row('Participación',hidden()?'••':(share*100).toFixed(1)+' %')+row('Más frecuente',names[0]![0]+' × '+names[0]![1].length)
   if(p.other)html+=grouped(x=>nameOf(b,parent||input('cxFlat').checked?x.category:x.parent))+button('cxReveal','Mostrar sin agrupar')
   if(!parent&&!input('cxFlat').checked&&p.key&&items.some(x=>x.category!==p.key))html+=button('cxChildren','Ver subcategorías ›')
   const prev=compareRanges(b,range,0,now,range)[0]!
   const keys=new Set(items.map(x=>parent||input('cxFlat').checked?x.category:x.parent))
   const series=all.filter(x=>x.income===!!num('cxDir')&&keys.has(parent||input('cxFlat').checked?x.category:x.parent))
   html+=row('Periodo anterior',money(amountOf(series.filter(x=>inRange(x.date,prev)))))+'<details><summary>Evolución mensual</summary>'+group(series,x=>month(x.date)).sort(([a],[z])=>z.localeCompare(a)).map(([m,l])=>row(m,money(amountOf(l)))).join('')+'</details><details><summary>Por cuenta</summary>'+grouped(x=>place(b,x.account))+'</details><details><summary>Por persona</summary>'+grouped(x=>x.e.person?find(b,x.e.person).name:'Sin persona')+'</details>'
  }
  if(tab===2){
   const day=rows.filter(x=>x.date===p.date)
   html+=sums(day).map((v,i)=>row(['Ingresos','Gastos','Neto'][i]!,money(v))).join('')+button('cxCalendar','Abrir día en Calendario ›')
  }
  if(tab===3&&chosen.includes(10))html+=hint('Resguardos fuera del patrimonio propio.')
  else if(tab===7&&p.date&&p.date>now)html+=hint('Saldo proyectado al cierre. No modifica tus cuentas.')
  else html+='<details open><summary>Movimientos · '+items.length+'</summary>'+listing(items)+'</details>'
  $('cxDetailTitle').textContent=p.label
  $('cxDetailBody').innerHTML=html
  if($('cxReveal'))on('cxReveal',()=>{threshold=0;input('cxThreshold').value='0';$('cxPct').textContent='0';save();details.close();draw()})
  if($('cxChildren'))on('cxChildren',()=>{parent=p.key!;details.close();draw()})
  if($('cxCalendar'))on('cxCalendar',()=>{details.close();$('calendarHome').click();$('calJump').click();input('calDate').value=p.date!;$('calGo').click()})
  details.showModal();$('cxDetailBody').scrollTop=0
 }
 function download(){
  if(!chart)return
  const el=$('cxPlot').querySelector('svg')!.cloneNode(true) as SVGSVGElement
  const dark=document.documentElement.dataset.theme==='dark'
  el.style.color=dark?'#e8eff7':'#142239'
  const box=el.viewBox.baseVal,h=box.height,w=Math.max(450,box.width)
  el.setAttribute('viewBox','0 -65 '+w+' '+(h+70));el.setAttribute('width',String(w));el.setAttribute('height',String(h+70))
  const sheet='<rect x="0" y="-65" width="'+w+'" height="'+(h+70)+'" fill="'+(dark?'#101c2d':'white')+'"/><text x="12" y="-40" font-size="15" fill="currentColor">'+safe(tabs[tab]+' · '+spanText(range))+'</text>'
  el.insertAdjacentHTML('afterbegin',sheet+labels.map((l,i)=>off.includes(i)?'':'<text x="'+(12+i*140)+'" y="-15" font-size="12" fill="'+colors[i]+'">'+safe(l.slice(0,18))+'</text>').join(''))
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(el)],{type:'image/svg+xml'}))
  a.download='YESS-'+tabs[tab]+'-'+anchor+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 return open
}
