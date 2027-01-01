import {$,input,pesos as money,safe} from '../components/ui'
import {readPref,savePref,dateLabel as fmt} from '../components/format'
import {today,find,path,amount,enabled,balances,type Book,type Entry} from '../core/ledger'
import {templates} from '../core/templates'
import {shift} from '../core/budgets'
import {onDay} from '../core/cards'
import {place,nameOf,type Datum} from '../core/chartData'
import {defaults,inspect,normal,itemKey,ant,resolve,patterns,group,clues,exclusions,alerts,days,type Insight} from '../core/insights'
import type {Span} from '../core/overviewStats'
import './insights.css'

const pref=(scope:string)=>'insights.'+scope
export function config(scope:string){
 try{return {...defaults(),...JSON.parse(readPref(pref(scope))||'{}')} as ReturnType<typeof defaults>}catch{return defaults()}
}
const cash=(v:number)=>money(Math.round(v))
const help=(s:string)=>'<p class="help">'+safe(s)+'</p>'
const line=(label:string,value:string,hint='',action='')=>{
 const tag=action?'button':'div'
 return '<'+tag+' class="ixLine" '+action+'><span>'+safe(label)+(hint?'<small>'+safe(hint)+'</small>':'')+'</span><strong>'+safe(value)+(action?' ›':'')+'</strong></'+tag+'>'
}
const card=(name:string,value:string,style='')=>'<div><small>'+name+'</small><strong class="'+style+'">'+value+'</strong></div>'
const section=(label:string,body:string)=>'<details><summary>'+safe(label)+'</summary>'+body+'</details>'
const percent=(n:number,d:number)=>d?(100*n/d).toFixed(1)+' %':'Sin base'
const options=(names:string[])=>names.map((name,i)=>'<option value="'+i+'">'+safe(name)+'</option>').join('')
const ratio=(s:Insight)=>line('Gastos hormiga · '+s.ants.length,cash(s.small))+line('Faltantes sin explicar',cash(s.missing))+line('Sobrantes sin explicar',cash(s.extra))
export function insightSummary(b:Book,scope:string,r:Span){return ratio(inspect(b,r,config(scope)))}
const rank=(list:[string,number][],count=false)=>list.map(([k,n])=>line(k,count?String(n):cash(n))).join('')||help('Sin datos en este periodo.')
const byMonth=(d:string)=>d.slice(0,7)
const signed=(e:Entry)=>e.kind==='Gasto'?-e.cents:e.cents
const choices=['Mes','30 días','3 meses','6 meses','12 meses','Historial']
export function mountInsights(get:()=>Book,scope:()=>string,commit:(next:Book)=>void){
 const panel=$<HTMLDialogElement>('insights'),sheet=$<HTMLDialogElement>('ixSheet'),body=$('ixBody'),content=$('ixContent')
 let changed=false,tab=0,index=0,end=today(),c=defaults(),r:Span,s:Insight
 const open=(name:string,html:string)=>{
  $('ixTitle').textContent=name;content.innerHTML=html+'<p id="ixError" role="alert"></p>'
  content.oninput=null
  if(!sheet.open)sheet.showModal()
  content.scrollTop=0
 }
 function apply(fn:()=>void){
  try{fn()}catch(e){$('ixError').textContent=(e as Error).message;$('ixError').scrollIntoView({block:'nearest'})}
 }
 function finish(){changed=true;sheet.close();draw()}
 function save(patch:Partial<Book>){
  const b=get()
  commit({...b,...patch,revision:b.revision+1});finish()
 }
 $('insightsHome').onclick=()=>{
  changed=false;tab=0;index=0;end=today();c=config(scope());draw();panel.showModal();body.scrollTop=0
 }
 function draw(){
  const b=get(),month=onDay(end,1)
  const start=index===0?month:index===1?shift(end,-29):index===5?[...b.entries,...b.checks??[],...b.investigations??[]].reduce((d,x)=>x.date<d?x.date:d,end):onDay(end,1,1-[0,0,3,6,12][index]!)
  r={start,end};s=inspect(b,r,c)
  const current=index===0?s:inspect(b,{start:month,end},c)
  const last=[...b.checks??[],...b.entries.filter(x=>x.adjustment)].filter(x=>x.date<=end&&!find(b,x.account).owner).map(x=>x.date).sort().at(-1)
  const flags=[current.small>c.limit?'Gastos hormiga del mes por encima de '+cash(c.limit):'',s.unknown.some(x=>x.cents>=c.gap)?'Diferencia de '+cash(c.gap)+' o más':'',group(s.loss,x=>x.account,()=>1).some(x=>x[1]>1)?'Faltantes repetidos en una cuenta':'',s.spikes.length?'Revisa los cambios de consumo':'',last&&days(last,end)>=30?'Última conciliación el '+fmt(last):'']
  const notices=flags.filter((x,i)=>x&&c.warn.includes(i))
  body.innerHTML='<div class="ixNav">'+['Hormiga','Fugas','Hábitos'].map((x,i)=>'<button data-ix="'+i+'" aria-pressed="'+(tab===i)+'">'+x+'</button>').join('')+'</div>'+
   '<div class="rsTools"><label>Periodo<select id="ixRange">'+options(choices)+'</select></label><label>Hasta<input type="date" id="ixEnd" max="'+today()+'" min="1900-01-01" value="'+end+'"></label></div>'+
   help(fmt(start)+' – '+fmt(end))+(notices.length?'<div class="ixBlock">'+notices.map(help).join('')+'</div>':'')+
   '<div id="ixMain"></div><button class="outline" id="ixConfig">Criterios y avisos</button>'
  input('ixRange').value=String(index)
  input('ixRange').onchange=()=>{index=Number(input('ixRange').value);draw()}
  input('ixEnd').onchange=()=>{const d=input('ixEnd');if(d.value&&d.validity.valid){end=d.value;draw()}}
  body.querySelectorAll<HTMLButtonElement>('[data-ix]').forEach(el=>el.onclick=()=>{tab=Number(el.dataset.ix);draw();body.scrollTop=0})
  $('ixConfig').onclick=settings
  const main=$('ixMain')
  if(!tab)small(b,main)
  else if(tab===1)leaks(b,main)
  else habits(b,main)
 }
 function small(b:Book,main:HTMLElement){
  const n=s.ants.length,value=s.small
  const rows=s.expenses.slice().reverse()
  const list=(yes:boolean)=>rows.map((x,i)=>ant(b,x,c)===yes?line(x.label,cash(x.amount),fmt(x.date)+' · '+place(b,x.account),'data-ant="'+i+'"'):'').join('')
  main.innerHTML='<div class="ixStats">'+card('Gastos hormiga',cash(value))+card('Compras',String(n))+card('Por compra',n?cash(value/n):'—')+'</div>'+
   help('Hasta '+cash(c.cap)+' por compra, con tus exclusiones y reglas. Toca un gasto para corregirlo.')+
   line('Periodo anterior',s.before===undefined?'Sin referencia':cash(s.before),s.before===undefined?'':(value===s.before?'Sin cambio · ':value>s.before?'Subió ':'Bajó ')+cash(Math.abs(value-s.before))+' en '+s.n+' días')+
   section('Promedios y proyección',line('Por día',cash(value/s.n))+line('Por semana',cash(value*7/s.n))+line('Del ingreso',percent(value,s.income))+line('Del gasto',percent(value,s.spent))+line('Estimación a 30 días',cash(value*30/s.n),'Al ritmo registrado, incluye días sin datos.'))+
   section('Simular una reducción','<label>Reducir <output id="ixRate">0 %</output><input type="range" min="0" max="100" value="0" id="ixSlider"></label><div id="ixSaving"></div>')+
   '<h4>Compras incluidas</h4>'+(list(true)||help('Ninguna por ahora. Puedes incluir una compra desde los demás gastos.'))+
   section('Demás gastos · '+(rows.length-n),list(false)||help('Sin más gastos.'))
  input('ixSlider').oninput=()=>{
   const p=Number(input('ixSlider').value)
   $('ixRate').textContent=p+' %';$('ixSaving').innerHTML=line('Ahorro en el periodo',cash(value*p/100))+line('Gasto restante',cash(value*(1-p/100)))
  }
  main.querySelectorAll<HTMLButtonElement>('[data-ant]').forEach(el=>el.onclick=()=>{
   const x=rows[Number(el.dataset.ant)]!,include=!ant(b,x,c)
   open(include?'Incluir como hormiga':'Excluir de hormiga',line(x.label,cash(x.amount))+
    '<label>Aplicar a<select id="ixRule">'+options(['Solo esta compra','Mismo concepto','Categoría · '+nameOf(b,x.category),'Texto en el concepto'])+'</select></label><label id="ixWord" hidden>Contiene<input id="ixText" maxlength="80"></label>'+help('Se vuelve a calcular también el historial. La regla más reciente tiene prioridad.')+'<button class="primary" id="ixApply">Aplicar</button>')
   input('ixRule').onchange=()=>{$('ixWord').hidden=input('ixRule').value!=='3'}
   $('ixApply').onclick=()=>apply(()=>{
    const i=Number(input('ixRule').value),mode=['item','title','category','contains'][i]!,key=[itemKey(x),normal(x.label),x.category,normal(input('ixText').value)][i]!
    if(!key||i===3&&!normal(x.label).includes(key))throw Error('Usa un texto que aparezca en este concepto.')
    save({antRules:[{mode,key,include},...b.antRules?.filter(x=>x.mode!==mode||x.key!==key)??[]]})
   })
  })
 }
 function settings(){
  const b=get()
  const ticks=(list:string[],values:number[],id:string)=>list.map((x,i)=>'<label class="tick"><input type="checkbox" id="'+id+i+'" '+(values.includes(i)?'checked':'')+'>'+x+'</label>').join('')
  const field=(id:string,label:string,n:number)=>'<label>'+label+'<input inputmode="decimal" id="'+id+'" value="'+n/100+'"></label>'
  open('Criterios y avisos',field('ixCap','Máximo por compra',c.cap)+'<h4>Excluir</h4>'+ticks(exclusions,c.skip,'ixSkip')+
   help('Solo cuenta el consumo propio. Transferencias, aportes internos, principal de préstamos, pagos de tarjeta, ajustes y dinero ajeno quedan fuera. Excluye gastos necesarios desde cada compra.')+
   section('Reglas del libro · '+(b.antRules?.length??0),(b.antRules??[]).map((x,i)=>line((x.include?'Incluir · ':'Excluir · ')+(x.mode==='item'?s.all.find(a=>itemKey(a)===x.key)?.label??'Compra individual':x.mode==='category'?b.items.find(a=>'cat:'+a.id===x.key)?.name??x.key:x.key),'Quitar',x.mode==='contains'?'Contiene':'','data-remove="'+i+'"')).join(''))+
   '<h4>Avisos en Estadísticas</h4>'+ticks(alerts,c.warn,'ixWarn')+field('ixLimit','Límite mensual',c.limit)+field('ixGap','Diferencia importante desde',c.gap)+help('Importes y avisos se guardan en este navegador para el libro actual.')+'<button class="primary" id="ixSave">Guardar criterios</button>')
  content.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(el=>el.onclick=()=>apply(()=>save({antRules:b.antRules?.filter((_,i)=>i!==Number(el.dataset.remove))})))
  $('ixSave').onclick=()=>apply(()=>{
   const selected=(list:string[],id:string)=>list.map((_,i)=>i).filter(i=>input(id+i).checked)
   c={cap:amount(input('ixCap').value),limit:amount(input('ixLimit').value),gap:amount(input('ixGap').value),skip:selected(exclusions,'ixSkip'),warn:selected(alerts,'ixWarn')}
   savePref(pref(scope()),JSON.stringify(c));finish()
  })
 }
 function leaks(b:Book,main:HTMLElement){
  const account=(e:Entry)=>place(b,e.account)
  const months=(Number(end.slice(0,4))-Number(r.start.slice(0,4)))*12+Number(end.slice(5,7))-Number(r.start.slice(5,7))+1
  const history=(b.investigations??[]).filter(x=>x.date>=r.start&&x.date<=end).slice().reverse()
  const rows=s.unknown.slice().sort((a,z)=>z.date.localeCompare(a.date))
  main.innerHTML='<div class="ixStats">'+card('Faltantes',cash(s.missing),'ixLoss')+card('Sobrantes',cash(s.extra),'ixGain')+card('Neto',cash(s.extra-s.missing))+'</div>'+
   help('Solo ajustes con motivo Desconocido pendientes de explicar. Un gasto sin registrar puede ser una pista.')+
   '<h4>Por investigar · '+rows.length+'</h4>'+(rows.map((e,i)=>line(account(e),cash(signed(e)),fmt(e.date)+' · '+(history.find(x=>x.id===e.id)?.note||e.note||'Investigar'),'data-case="'+i+'"')).join('')||help('Sin diferencias confirmadas pendientes.'))+
   (s.pending.length?'<h4>Saldo observado menor · sin sumar</h4>'+s.pending.map((x,i)=>line(x.label,cash(x.observed-x.expected),fmt(x.date)+(x.group?' · grupo':''),'data-check="'+i+'"')).join(''):'')+
   section('Cuentas y tendencia','<h4>Faltantes por cuenta</h4>'+rank(group(s.loss,account,x=>x.cents))+'<h4>Incidentes por cuenta</h4>'+rank(group(rows,account,()=>1),true)+line('Faltante por mes incluido',cash(s.missing/months))+line('Del ingreso',percent(s.missing,s.income))+'<h4>Faltante / sobrante</h4>'+[...new Set(rows.map(x=>byMonth(x.date)))].map(m=>line(m,cash(s.loss.filter(x=>byMonth(x.date)===m).reduce((n,x)=>n+x.cents,0))+' / '+cash(s.gain.filter(x=>byMonth(x.date)===m).reduce((n,x)=>n+x.cents,0)))).join(''))+
   section('Historial de investigación · '+history.length,history.map(x=>line(x.status+' · '+(b.items.find(a=>a.id===x.account)?.name??x.account),cash(x.delta),[fmt(x.date),x.note,x.link?b.entries.find(e=>e.id===x.link)?.title||x.link:''].filter(Boolean).join(' · '))).join(''))
  main.querySelectorAll<HTMLButtonElement>('[data-case]').forEach(el=>el.onclick=()=>{
   const e=rows[Number(el.dataset.case)]!
   investigate(b,e.account,e.date,e.cents,e)
  })
  main.querySelectorAll<HTMLButtonElement>('[data-check]').forEach(el=>el.onclick=()=>{
   const x=s.pending[Number(el.dataset.check)]!
   investigate(b,x.account,x.date,x.expected-x.observed)
  })
 }
 function investigate(b:Book,id:string,date:string,cents:number,e?:Entry){
  const a=clues(b,id,date,cents,e?.id)
  const label=(x:Entry)=>fmt(x.date)+' · '+(x.title||x.kind)+' · '+place(b,x.account)+(x.to?' → '+place(b,x.to):'')
  const show=(xs:Entry[])=>xs.slice(0,12).map(x=>line(label(x),cash(x.cents))).join('')
  const evidence=show(a.exact)+show(a.near)+a.matches.map(ids=>help('Suman el importe · '+ids.map(k=>label(b.entries.find(x=>x.id===k)!)).join(' + '))).join('')+
   a.due.map(x=>line(x.title,cash(x.cents),fmt(x.date))).join('')+
   a.duplicates.map(([k,n])=>help('Posible duplicado × '+n+' · '+k.split('|')[0])).join('')+
   (a.weekly.length?help('Mismo día de la semana e importe en '+a.weekly.length+' ocasiones anteriores. Revisa si olvidaste registrarlo.'): '')+
   (a.history.length?'<h4>Ajustes anteriores</h4>'+show(a.history):'')
  open(e?'Investigar diferencia':'Revisión de saldo',line(place(b,id),cash(e?signed(e):-cents),fmt(date))+
   help('Pistas desde '+fmt(a.start)+'. Verifica la cuenta, los importes y posibles duplicados antes de corregir.')+
   (e?section('Ver coincidencias',evidence||help('Sin coincidencias.')):evidence||help('Sin coincidencias.'))+
   (e?'<label>Hipótesis breve<input id="ixNote" maxlength="240"></label><button id="ixNoteSave" class="outline">Guardar hipótesis</button><h4>Ya sé qué pasó</h4><label>Solución<select id="ixSolve">'+options(['Convertir en '+e.kind.toLowerCase(),'Vincular y retirar el ajuste','Marcar como explicado'])+'</select></label><div id="ixChoice"></div><button class="outline" id="ixPreview">Vista previa</button><div id="ixResult"></div>':help('Esta comparación no mueve dinero. Si confirmas el faltante, registra un ajuste Desconocido en la cuenta correspondiente.')))
  if(!e)return
  input('ixNote').value=b.investigations?.filter(x=>x.id===e.id).at(-1)?.note??''
  $('ixNoteSave').onclick=()=>apply(()=>{commit(resolve(b,e,'Abierto',input('ixNote').value,'',''));finish()})
  const cats=b.items.filter(x=>x.type==='category'&&x.id!==e.category&&enabled(b,x)&&(x.scope===e.kind||x.scope==='Ambos'))
  const links=a.exact.filter(x=>!x.adjustment&&(e.kind==='Gasto'?x.account===id&&x.kind!=='Ingreso':x.to===id||x.account===id&&x.kind==='Ingreso'))
  function refresh(){
   const i=Number(input('ixSolve').value)
   $('ixResult').innerHTML=''
   $('ixChoice').innerHTML=!i?'<label>Concepto<input id="ixConcept" maxlength="70"></label><label>Categoría<select id="ixCategory">'+options(cats.map(x=>path(b,x)))+'</select></label>':i===1?links.length?'<label>Movimiento ya registrado<select id="ixLink">'+options(links.map(label))+'</select></label>':help('Sin movimientos de igual importe, cuenta y sentido en el intervalo.'):help('Conserva el ajuste fuera del consumo y lo retira de pendientes.')
  }
  refresh();input('ixSolve').onchange=refresh
  content.oninput=()=>{if($('ixResult'))$('ixResult').innerHTML=''}
  $('ixPreview').onclick=()=>apply(()=>{
   const i=Number(input('ixSolve').value),status=['Convertido','Vinculado','Explicado'][i]!
   const choice=i===0?cats[Number(input('ixCategory').value)]?.id:i===1&&links.length?links[Number(input('ixLink').value)]?.id:''
   const next=resolve(b,e,status,input('ixNote').value,choice??'',!i?input('ixConcept').value:'')
   $('ixResult').innerHTML=line('Saldo actual',cash(balances(b).balance[id]!))+line('Saldo después',cash(balances(next).balance[id]!))+
    help(['El importe pasará a tus estadísticas de '+e.kind.toLowerCase()+'.','Se retira el ajuste duplicado. El otro movimiento se conserva.','El saldo y el movimiento original se conservan.'][i]!)+
    '<button class="primary" id="ixConfirm">Confirmar cambio</button>'
   $('ixConfirm').onclick=()=>apply(()=>{if(get()!==b)throw Error('El libro cambió. Reabre la ficha.');commit(next);finish()})
   $('ixConfirm').scrollIntoView({block:'nearest'})
  })
 }
 function habits(b:Book,main:HTMLElement){
  const p=patterns(b,r,s)
  main.innerHTML='<div class="ixStats">'+card('Mayor gasto',safe(p.weekdays[0]?.[0]??'—'))+card('Día del mes',p.monthdays[0]?.[0].slice(4)??'—')+card('Cuenta más usada',safe(p.accounts[0]?.[0]??'—'))+'</div>'+
   (index===0?section('Cierre del mes hasta '+fmt(end),ratio(s)+line('Consumo registrado',cash(s.spent))+line('Ingresos registrados',cash(s.income))):'')+
   line('Racha sin gastos registrados',s.expenses.length?p.best+' días':'Sin datos','Los días sin captura también cuentan.')+
   line('Gasto al día siguiente de recibir ingreso',cash(p.after),percent(p.after,s.spent)+' del gasto')+
   line('Tiempo estimado hasta gastar',p.age===undefined?'Sin base':p.age.toFixed(1)+' días','Promedio por peso. Se usan primero los ingresos más antiguos, sin saldos iniciales.')+
   section('Días y cuentas',rank(p.weekdays)+rank(p.monthdays)+'<h4>Compras por cuenta</h4>'+rank(p.accounts,true))+
   section('Clases y vacaciones',rank(p.school))+
   section('Préstamos otorgados','<h4>Importe prestado</h4>'+rank(p.lent)+'<h4>Tiempo medio hasta liquidar</h4>'+(p.delay.map(x=>line(x.name,x.avg.toFixed(1)+' días')).join('')||help('Sin préstamos liquidados sin condonación.')))+
   '<h4>Cambios frente a los '+s.n+' días previos</h4>'+(s.spikes.map(x=>line(nameOf(b,x.key),cash(x.total),x.why+' · antes '+cash(x.before))).join('')||help(s.baseline?'Sin aumentos destacados.':'Falta historial para comparar.'))+
   '<h4>Compras repetidas</h4>'+(p.repeats.map(({x,count,regular},i)=>line(x.label,count+' veces',regular?'Frecuencia estable · revisa si es una suscripción':'Frecuencia irregular','data-repeat="'+i+'"')).join('')||help('Se necesitan tres compras con el mismo concepto.'))
  main.querySelectorAll<HTMLButtonElement>('[data-repeat]').forEach(el=>el.onclick=()=>{
   const {x}=p.repeats[Number(el.dataset.repeat)]!
   const list=templates(b)
   open('Compra repetida',line(x.label,cash(x.amount),place(b,x.account))+help('Puedes guardar la última compra como plantilla para revisarla antes de registrar. Si es recurrente, revisa Suscripciones en Más.')+
    (list.some(t=>normal(t.title)===normal(x.label)&&t.kind==='Gasto')?help('Ya tienes una plantilla con ese nombre.'):x.category.startsWith('cat:')&&x.account?'<button id="ixCreate" class="primary">Crear plantilla</button>':''))
   if($('ixCreate'))$('ixCreate').onclick=()=>apply(()=>save({templates:[...list,{id:crypto.randomUUID(),title:x.label,category:x.category.slice(4),cents:x.amount,kind:'Gasto',account:x.account,pin:false,instant:false}]}))
  })
 }
 panel.addEventListener('close',()=>{if(changed&&$<HTMLDialogElement>('reports').open)$('reportsHome').click()})
}
