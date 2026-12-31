import {$,input,safe} from '../components/ui'
import {dateLabel as fmt,readPref,savePref} from '../components/format'
import {today,amount,find,path,own,type Book} from '../core/ledger'
import {month,moveMonth} from '../core/subscriptions'
import {onDay} from '../core/cards'
import {shift} from '../core/budgets'
import {baseSettings,commitment} from '../core/health'
import {diagnose} from '../core/diagnostics'
import {buildReport,chapters,checklist,modes,range,signals,stamp,mx,type Report,type Saved,type Finding} from '../core/reports'
import {blocks,profiles,presets,payload,reportTables,reportJSON,htmlReport} from '../core/reportFiles'
import {workbook} from '../services/workbook'
import {saveFile} from './reader'
import {config} from './insights'
import './reportLibrary.css'

const help=(s:string)=>'<p class="help">'+safe(s)+'</p>'
const line=(name:string,value:string)=>'<div class="ixLine"><span>'+safe(name)+'</span><strong>'+safe(value)+'</strong></div>'
const card=(label:string,n:number)=>'<div><small>'+label+'</small><strong>'+mx(n)+'</strong></div>'
const more=(title:string,html:string)=>'<details><summary>'+safe(title)+'</summary>'+html+'</details>'
const select=(id:string,label:string,list:string[],index=0)=>'<label>'+label+'<select id="'+id+'">'+list.map((x,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+safe(x)+'</option>').join('')+'</select></label>'
const tick=(id:string,name:string,on:boolean)=>'<label class="tick"><input id="'+id+'" type="checkbox" '+(on?'checked':'')+'>'+safe(name)+'</label>'
const num=(id:string)=>Number(input(id).value)
const val=(id:string)=>input(id).value
const span=(r:Report)=>fmt(r.start)+' — '+fmt(r.end)
const bar=(n:number,max:number,color:string)=>'<i style="width:'+Math.abs(n)*100/Math.max(1,max)+'%;background:'+color+'"></i>'
function chart(r:Report){
 const peak=Math.max(1,...r.points.flatMap(x=>[x.spent,x.out]))
 return '<section class="ixBlock"><h4>Evolución mensual</h4><small><span style="color:var(--expense)">● Consumo</span>　<span style="color:var(--blue)">● Salidas</span></small><div class="rpBars">'+r.points.map(x=>'<span>'+safe(x.m)+'</span><div>'+bar(x.spent,peak,'var(--expense)')+bar(x.out,peak,'var(--blue)')+'<small>'+mx(x.spent)+' / '+mx(x.out)+'</small></div>').join('')+'</div>'+
  more('Desglose mensual',r.points.map(x=>'<h4>'+safe(x.m)+'</h4>'+line('Ingresos',mx(x.income))+line('Consumo',mx(x.spent))+line('Salidas',mx(x.out))+line('Excedente',mx(x.saving))).join(''))+'</section>'
}
export function mountLibraryReports(get:()=>Book,scope:()=>string,commit:(next:Book)=>void,backup:()=>void){
 const modal=$<HTMLDialogElement>('rpDialog'),root=$('rpBody')
 let mode=0,date=today(),current:Report,saved:Saved|undefined,disabled:number[]=[],muted:number[]=[],endPlan='',stage=0
 const key=()=>scope()+'reports.'
 function read<T>(id:string,fallback:T):T{try{return JSON.parse(readPref(key()+id)??'null')??fallback}catch{return fallback}}
 function show(title:string,html:string,tab=0){
  $('rpTitle').textContent=title
  root.innerHTML='<div class="rpNav">'+['Informe','Cierre','Biblioteca'].map((x,i)=>'<button data-rt="'+i+'" aria-pressed="'+(i===tab)+'">'+x+'</button>').join('')+'</div>'+html+'<p role="alert" id="rpError"></p>'
  root.scrollTop=0
  root.querySelectorAll<HTMLButtonElement>('[data-rt]').forEach(el=>el.onclick=()=>{const i=Number(el.dataset.rt);if(i===0)home();else if(i===1)closePage();else library()})
 }
 function attempt(fn:()=>void){
  try{fn()}catch(e){$('rpError').textContent=(e as Error).message;$('rpError').scrollIntoView({block:'nearest'})}
 }
 function calculate(i:number,start:string,end:string){
  const b=get(),k='yess.transport.v12.'+scope()+b.primary
  let travel:string[]|undefined,ride:number|undefined,settings=baseSettings()
  try{
   const ids=JSON.parse(localStorage.getItem(k)??'null')
   if(Array.isArray(ids))travel=ids
   const raw=localStorage.getItem(k+'.fixed.'+month(end));if(raw)ride=amount(raw,true)
   settings={...settings,...JSON.parse(readPref('health.'+scope())||'{}')}
  }catch{}
  return buildReport(b,{start,end},i,today(),{ant:config(scope()),health:settings,travel,ride,disabled:muted,vacationEnd:i===6?endPlan:undefined})
 }
 function home(){
  const now=today(),b=get()
  show('Informes','<div class="rpPick">'+modes.slice(0,4).map((x,i)=>'<button data-mode="'+i+'" aria-pressed="'+(mode===i)+'">'+x+'</button>').join('')+'</div>'+
   select('rpMode','Tipo de informe',modes,mode)+'<div id="rpDates"></div>'+
   '<button class="primary" id="rpBuild">Generar informe</button>'+
   more('Capítulos y conclusiones',help('Elige qué mostrar en los informes nuevos. Los originales guardados conservan su contenido.')+chapters.map((x,i)=>tick('rpCh'+i,x,!disabled.includes(i))).join('')+'<h4>Reglas automáticas</h4>'+signals.map((x,i)=>tick('rpFlag'+i,x,!muted.includes(i))).join(''))+
   '<button class="outline" id="rpAudit">Auditoría completa para IA ›</button>'+help('Incluye nombres y títulos. Omite descripciones, notas y credenciales. Solo genera un archivo local.')+
   more('Inicio de mes',help('Revisa el cierre anterior, los compromisos que cambian y tu reparto.')+'<button class="outline" id="rpWelcome">Revisar cambio de mes</button>'+tick('rpAuto','Mostrar al entrar en Informes cada mes',read('auto',false))))
  function fields(){
   mode=num('rpMode')
   root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',String(mode===Number(el.dataset.mode))))
   const terms=mode===5?(b.periods??[]).filter(x=>x.school).map(x=>({name:x.name,start:x.start,end:x.end})):mode===6?(b.calendarPlans??[]).filter(x=>x.noSchool).map(x=>({name:x.title,start:x.date,end:x.end})):[]
   const custom=mode>=5&&mode<=7
   $('rpDates').innerHTML=(terms.length?select('rpTerm','Del calendario',['Elegir fechas',...terms.map(x=>x.name+' · '+fmt(x.start))]):'')+
    (custom?'<label>Desde<input type="date" id="rpStart" value="'+month(now)+'-01"></label>':'')+
    '<label>'+(custom?'Hasta':mode===8?'Corte':'Fecha dentro del periodo')+'<input id="rpDate" type="date" value="'+date+'" max="'+now+'"></label>'+
    (mode===6?'<label>Fin previsto de vacaciones (opcional)<input id="rpPlan" type="date"></label>':help('Los periodos en curso se calculan hasta hoy.'))
   if(terms.length)input('rpTerm').onchange=()=>{
    const t=terms[num('rpTerm')-1];if(!t)return
    input('rpStart').value=t.start;input('rpDate').value=t.end>now?now:t.end
    if(mode===6)input('rpPlan').value=t.end
   }
  }
  fields();input('rpMode').onchange=fields
  root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(el=>el.onclick=()=>{input('rpMode').value=el.dataset.mode!;fields()})
  $('rpBuild').onclick=()=>attempt(()=>{
   date=val('rpDate')
   if(!date||date>now||!input('rpDate').validity.valid)throw Error('Selecciona una fecha hasta hoy.')
   endPlan=mode===6?val('rpPlan'):''
   if(endPlan&&endPlan<date)throw Error('El fin previsto no puede ser anterior al corte.')
   disabled=chapters.map((_,i)=>i).filter(i=>!input('rpCh'+i).checked)
   muted=signals.map((_,i)=>i).filter(i=>!input('rpFlag'+i).checked)
   savePref(key()+'disabled',JSON.stringify(disabled));savePref(key()+'muted',JSON.stringify(muted))
   const r=range(b,mode,date,now)
   const result=calculate(mode,mode>=5&&mode<=7?val('rpStart'):r.start,r.end)
   result.lines=result.lines.filter(x=>!disabled.includes(x.chapter))
   if(disabled.includes(11))result.findings=[]
   display(result)
  })
  $('rpAudit').onclick=()=>attempt(()=>{const r=range(b,8,now,now);current=calculate(8,r.start,r.end);saved=undefined;ai(10)})
  $('rpWelcome').onclick=welcome
  input('rpAuto').onchange=()=>savePref(key()+'auto',JSON.stringify(input('rpAuto').checked))
 }
 function storeRecord(r:Saved){
  const b=get()
  commit({...b,revision:b.revision+1,reports:[r,...(b.reports??[]).filter(x=>x.id!==r.id)]})
  saved=r;current=r
 }
 const make=(r:Report,closed=false,checks:number[]=[],remark=''):Saved=>({...r,id:crypto.randomUUID(),closed,checks,remark,star:false,stars:[]})
 function finding(f:Finding){
  const b=get(),tone=f.tone===-1?'Atención':f.tone===1?'Mejora':f.tone===2?'Curiosidad':'Neutral'
  const color=['var(--expense)','var(--blue)','var(--green)','#c59453'][f.tone+1]??'var(--blue)'
  const list=new Set(f.ids),peak=Math.max(Math.abs(f.current),Math.abs(f.previous))
  const history=(b.reports??[]).filter(x=>x.end<current.start).sort((x,y)=>y.end.localeCompare(x.end)).flatMap(x=>x.findings.filter(y=>y.rule===f.rule).map(y=>help(fmt(x.end)+' · '+y.text)))
  const rows=b.entries.filter(x=>list.has(x.id)).map(e=>line(fmt(e.date)+' · '+(e.title||e.kind),mx(e.cents))).join('')
  return '<article class="rpFinding" style="border-color:'+color+'"><div class="rpTools"><small style="color:'+color+'">'+tone+'</small><button aria-label="Destacar conclusión" data-star="'+f.rule+'">'+(saved?.stars.includes(f.rule)?'★':'☆')+'</button></div><p>'+safe(f.text)+'</p>'+
   more('Gráfica, movimientos e historial',line('Valor observado',mx(f.current))+bar(f.current,peak,color)+line('Referencia',mx(f.previous))+bar(f.previous,peak,'var(--muted)')+
   more('Movimientos actuales vinculados · '+list.size,rows||help('Sin movimientos individuales vinculados.'))+more('Otros informes',history.join('')||help('Sin antecedentes guardados.')))+'</article>'
 }
 function display(r:Report,x?:Saved){
  current=r;saved=x
  const changed=x&&stamp(get(),x)!==x.stamp
  const sections=chapters.map((title,i)=>{
   const xs=r.lines.filter(y=>y.chapter===i)
   return xs.length?more(title,xs.map(y=>line(y.label,y.value)).join('')):''
  }).join('')
  show((x?.closed?'Cierre · ':'')+r.title,help(span(r))+
   (changed?'<section class="ixBlock"><strong>Datos modificados desde el cierre o guardado</strong>'+help('Este es el original. Las cifras actuales pueden diferir.')+'<button id="rpCompare" class="outline">Comparar con el libro actual</button><div id="rpDiff"></div></section>':'')+
   '<div class="rpTools"><button id="rpSave">'+(x?x.star?'★ Favorito':'☆ Favorito':'Guardar informe')+'</button><button id="rpExport">Exportar</button><button id="rpAI">Preparar para IA</button></div>'+
   '<div class="ixStats">'+card('En cuentas al cierre',r.ending)+card('Al inicio',r.opening)+card('Patrimonio neto',r.net)+'</div>'+
   line('Ingresos',mx(r.earned))+line('Consumo',mx(r.spent))+line('Salidas',mx(r.out))+
   help('El consumo sigue la compra. Las salidas siguen el dinero que salió de cuentas propias. No sumes ambas cifras.')+chart(r)+
   more('Compromisos nuevos y pendientes',r.lines.filter(y=>['Nuevas deudas','Nuevos cargos con tarjeta','Deuda total pendiente','Pendiente del mes','Vencido de meses previos'].includes(y.label)).map(y=>line(y.label,y.value)).join('')||help('Activa los capítulos de deudas y tarjetas.'))+
   (r.findings.length?'<h4>Conclusiones</h4>'+r.findings.slice(0,4).map(finding).join('')+(r.findings.length>4?more('Ver '+(r.findings.length-4)+' más',r.findings.slice(4).map(finding).join('')):''):'')+
   '<h4>Capítulos</h4>'+sections+(x?.closed?more('Comprobaciones del cierre',help('Guardado el '+fmt(x.created))+checklist.map((t,i)=>line(t,x.checks.includes(i)?'Revisado':'Omitido')).join('')+help(x.remark)):'')+
   (r.mode===0&&!x?'<button class="outline" id="rpBegin">Revisar cierre de este mes</button>':''),x?2:0)
  if($('rpCompare'))$('rpCompare').onclick=()=>attempt(()=>{
   const latest=calculate(r.mode,r.start,r.end)
   $('rpDiff').innerHTML=help('Original → actualizado')+line('Cuentas',mx(r.ending)+' → '+mx(latest.ending))+line('Consumo',mx(r.spent)+' → '+mx(latest.spent))+line('Salidas',mx(r.out)+' → '+mx(latest.out))+line('Patrimonio',mx(r.net)+' → '+mx(latest.net))+'<button id="rpNew" class="outline">Abrir versión actual</button>'
   $('rpNew').onclick=()=>display(latest)
  })
  if($('rpBegin'))$('rpBegin').onclick=()=>closePage(month(r.end))
  $('rpSave').onclick=()=>attempt(()=>{const n=x?{...x,star:!x.star}:make(r);storeRecord(n);display(n,n)})
  root.querySelectorAll<HTMLButtonElement>('[data-star]').forEach(el=>el.onclick=()=>attempt(()=>{
   const n=saved??make(r),i=Number(el.dataset.star)
   const next={...n,stars:n.stars.includes(i)?n.stars.filter(x=>x!==i):[...n.stars,i]}
   storeRecord(next);el.textContent=next.stars.includes(i)?'★':'☆'
   $('rpSave').textContent=next.star?'★ Favorito':'☆ Favorito'
   $('rpSave').onclick=()=>attempt(()=>{const z={...saved!,star:!saved!.star};storeRecord(z);display(z,z)})
  }))
  $('rpExport').onclick=exportsPage
  $('rpAI').onclick=()=>ai(10)
 }
 function library(){
  const all=(get().reports??[]).slice().sort((a,z)=>z.end.localeCompare(a.end))
  show('Biblioteca','<label>Buscar<input id="rpSearch" type="search" placeholder="Fecha o tipo de informe"></label>'+select('rpFilter','Mostrar',['Todos','Favoritos','Cierres','Con conclusiones destacadas','Datos modificados'])+'<div id="rpList"></div>',2)
  function filter(){
   let year=''
   $('rpList').innerHTML=all.map((x,i)=>{
    const altered=stamp(get(),x)!==x.stamp
    if(![true,x.star,x.closed,x.stars.length,altered][num('rpFilter')]||!(x.title+' '+x.start+' '+x.end+' '+span(x)).toLowerCase().includes(val('rpSearch').toLowerCase()))return ''
    const head=year!==x.end.slice(0,4);year=x.end.slice(0,4)
    return (head?'<h4>'+safe(year)+'</h4>':'')+'<button class="rpSaved" data-saved="'+i+'">'+(x.star?'★ ':'')+safe((x.closed?'Cierre':'Informe')+' · '+x.title)+'<small>'+safe(span(x))+' · '+mx(x.ending)+'</small>'+(altered?'<small>Datos modificados</small>':'')+'</button>'
   }).join('')||help('Sin informes para esta selección.')
   root.querySelectorAll<HTMLButtonElement>('[data-saved]').forEach(el=>el.onclick=()=>{const x=all[Number(el.dataset.saved)]!;display(x,x)})
  }
  input('rpSearch').oninput=input('rpFilter').onchange=filter;filter()
 }
 function welcome(){
  const b=get(),m=month(today()),prev=moveMonth(m,-1),old=commitment(b,prev),next=commitment(b,m)
  savePref(key()+'welcome',m)
  show('Cambio de mes',line('Compromisos de '+prev,mp(old.full))+line('Compromisos de '+m,mp(next.full))+line('Cambio en mensualidades',mp(next.debt-old.debt))+line('Cambio en suscripciones',mp(next.services-old.services))+
   line('Margen ponderado',mp(next.limit-next.weighted))+'<button class="primary" id="rpLast">Revisar cierre anterior</button><button class="outline" id="rpRounds">Preparar reparto</button>')
  function mp(n:number){return mx(n)}
  $('rpLast').onclick=()=>closePage(prev)
  $('rpRounds').onclick=()=>$('budgetHome').click()
 }
 function closePage(k=moveMonth(today(),-1),step=0){
  stage=step
  const now=today(),b=get(),last=onDay(k,31),end=last>now?now:last
  const record=b.reports?.find(x=>x.closed&&month(x.end)===k)
  const draft=read('draft.'+k,{checks:[] as number[],remark:'',stage:0})
  const steps=['Cuentas y registros','Préstamos y obligaciones','Reparto y actividad','Respaldo y cierre']
  const intro='<label>Mes<input type="month" id="rpMonth" min="1900-01" max="'+month(now)+'" value="'+k+'"></label>'
  if(record)show('Mes cerrado',intro+help('Este mes ya tiene un cierre. Puedes consultar el original o generar otro informe actualizado.')+'<button class="outline" id="rpOriginal">Ver cierre original</button>',1)
  else{
   const r=calculate(0,k+'-01',end),events=b.entries.filter(x=>month(x.date)===k),issues=diagnose(b)
   const readLine=(part:number)=>r.lines.filter(x=>x.chapter===part).map(x=>line(x.label,x.value)).join('')
   const detail=[readLine(3),readLine(5)+(b.checks??[]).filter(x=>month(x.date)===k).map(x=>line(x.label,mx(x.observed-x.expected))).join(''),help(String(issues.filter(x=>x.rule==='duplicate'&&events.some(e=>x.ids.includes(e.id))).length)+' posibles grupos duplicados'),help(String(events.filter(x=>x.review).length)+' pendientes de clasificación'),readLine(4),readLine(6),line('Suscripciones fuera de cuotas',mx(commitment(b,k).services)),readLine(14),readLine(14),
    line('Operaciones de terceros',String(events.filter(x=>[x.account,x.to].some(id=>id&&find(b,id).owner)).length)),readLine(12),readLine(5),readLine(10),'<button id="rpBackup" class="outline">Descargar respaldo completo</button><div id="rpBackupState"></div>',help($('cloudDate').textContent||'Sin datos')+'<button class="outline" id="rpSync">Revisar sincronización</button>','<label>Observación breve<input id="rpRemark" maxlength="240"></label>']
   const ids=[[0,1,2,3],[4,5,6,12],[7,8,9,10,11],[13,14,15]][stage]!
   show('Cierre mensual',intro+'<h4>'+(stage+1)+' de 4 · '+steps[stage]+'</h4>'+help('Puedes omitir pasos. El progreso se guarda en este navegador.')+
    (draft.stage>stage?'<button class="outline" id="rpContinue">Retomar paso '+(draft.stage+1)+'</button>':'')+
    ids.map(i=>'<section class="ixBlock">'+tick('rpCheck'+i,checklist[i]!,draft.checks.includes(i))+(i>=13?detail[i]:more('Consultar',detail[i]||help('Sin registros.')))+'</section>').join('')+
    '<div class="rpTools"><button id="rpPrev">'+(stage?'‹ Atrás':'Salir')+'</button><button id="rpNext">'+(stage===3?'Guardar cierre':'Siguiente ›')+'</button></div>'+
    (last>now?help('El cierre se puede guardar a partir del último día del mes.'):'')+'<p id="rpProgress"></p>',1)
   function persist(){
    for(const i of ids)draft.checks=input('rpCheck'+i).checked?[...new Set([...draft.checks,i])]:draft.checks.filter(x=>x!==i)
    if($('rpRemark'))draft.remark=val('rpRemark')
    draft.stage=stage;savePref(key()+'draft.'+k,JSON.stringify(draft))
    $('rpProgress').textContent=draft.checks.length+' de 16 revisadas'
   }
   for(const i of ids)input('rpCheck'+i).onchange=persist
   if($('rpContinue')){const resume=draft.stage;$('rpContinue').onclick=()=>closePage(k,resume)}
   if(stage===3){
    input('rpRemark').value=draft.remark;input('rpRemark').oninput=persist
    $('rpBackup').onclick=()=>attempt(()=>{backup();$('rpBackupState').textContent='Descarga solicitada. Comprueba el archivo.'})
    $('rpSync').onclick=()=>$('syncHub').click()
   }
   $('rpPrev').onclick=()=>{persist();if(stage)closePage(k,stage-1);else home()}
   $('rpNext').onclick=()=>attempt(()=>{
    persist()
    if(stage<3){draft.stage=stage+1;savePref(key()+'draft.'+k,JSON.stringify(draft));closePage(k,stage+1);return}
    if(last>now)throw Error('Este mes sigue en curso.')
    if(get()!==b){closePage(k,stage);throw Error('El libro cambió. Revisa el cierre actualizado.')}
    if(!confirm('¿Guardar el cierre de '+k+' con '+draft.checks.length+' comprobaciones revisadas? Podrás corregir movimientos conservando el original.'))return
    const x=make(r,true,draft.checks,draft.remark)
    storeRecord(x);savePref(key()+'draft.'+k,JSON.stringify({checks:[],remark:'',stage:0}));display(x,x)
   })
  }
  if(record)$('rpOriginal').onclick=()=>display(record,record)
  input('rpMonth').onchange=()=>attempt(()=>{const el=input('rpMonth');if(el.value&&el.validity.valid)closePage(el.value)})
 }
 function ai(index:number){
  show('Preparar para IA',help('Solo se genera una descarga. El perfil Auditoría completa incluye el historial desde el inicio del libro hasta el corte. Los demás perfiles usan el intervalo seleccionado.')+
   help('Nombres, títulos e importes visibles. Sin notas, descripciones, observaciones privadas ni credenciales. Revisa la vista previa antes de compartir.')+
   select('rpProfile','Perfil',profiles,index)+'<div id="rpBlocks"></div><button class="outline" id="rpPrepare">Vista previa</button><div id="rpPreview"></div><button id="rpBack" class="outline">Volver al informe</button>')
  function choose(){
   const p=num('rpProfile')
   $('rpBlocks').innerHTML=blocks.map((x,i)=>tick('rpBlock'+i,x,presets[p]!.includes(i))).join('')
   $('rpPreview').innerHTML=''
   for(let i=0;i<blocks.length;i++)input('rpBlock'+i).onchange=()=>{$('rpPreview').innerHTML=''}
  }
  choose();input('rpProfile').onchange=choose
  $('rpPrepare').onclick=()=>attempt(()=>{
   const p=num('rpProfile'),selected=blocks.map((_,i)=>i).filter(i=>input('rpBlock'+i).checked)
   if(!selected.length)throw Error('Selecciona algún apartado.')
   const b=get(),audit=p===10
   const fresh=calculate(audit?8:current.mode,audit?range(b,8,current.end,current.end).start:current.start,current.end)
   const data=JSON.stringify(payload(b,fresh,p,selected),null,2)
   $('rpPreview').innerHTML=help('Libro actual · '+span(fresh)+' · '+Math.ceil(new Blob([data]).size/1024)+' KB')+'<textarea id="rpText" aria-label="Vista previa del JSON" readonly></textarea><button id="rpDownloadAI" class="primary">Descargar JSON para IA</button>'
   input('rpText').value=data
   $('rpDownloadAI').onclick=()=>saveFile(new Blob([data],{type:'application/json'}),'YESS-IA-'+p+'-'+current.end+'.json')
  })
  $('rpBack').onclick=()=>display(current,saved)
 }
 function exportsPage(){
  const r=current,filename='YESS-'+r.start+'-'+r.end
  const walnut=document.documentElement.dataset.style==='walnut'
  show('Exportar informe',help(span(r))+select('rpFormat','Formato',['PDF mediante impresión','Excel · tres hojas','JSON de informe','HTML independiente','Imagen PNG · resumen'])+
   select('rpStyle','Estilo visual',['Tema activo','Claro para imprimir'])+help('PDF, HTML y PNG utilizan la identidad de YESS. Para PDF elige Guardar como PDF al imprimir. JSON y Excel incluyen cifras y conclusiones sin notas.')+
   '<button id="rpDownload" class="primary">Preparar archivo</button><button id="rpBack" class="outline">Volver al informe</button><p id="rpStatus"></p>')
  $('rpBack').onclick=()=>display(current,saved)
  $('rpDownload').onclick=()=>attempt(()=>{
   const kind=num('rpFormat'),light=!!num('rpStyle')||document.documentElement.dataset.theme==='light'
   const logo=$<HTMLImageElement>('yessLogo')
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!
   const hasLogo=logo.complete&&logo.naturalWidth>0
   if(hasLogo){canvas.width=96;canvas.height=96;ctx.drawImage(logo,0,0,96,96)}
   const html=htmlReport(r,light,walnut,hasLogo?canvas.toDataURL():'')
   if(kind===0){
    const frame=document.createElement('iframe')
    frame.style.cssText='position:fixed;width:1px;height:1px;border:0;bottom:0;left:0'
    frame.title='Informe para imprimir'
    frame.onload=()=>{const w=frame.contentWindow!;w.onafterprint=()=>frame.remove();w.focus();w.print()}
    frame.srcdoc=html;root.append(frame)
   }else if(kind===1)saveFile(new Blob([workbook(reportTables(r))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),filename+'.xlsx')
   else if(kind===2)saveFile(new Blob([JSON.stringify(reportJSON(r),null,2)],{type:'application/json'}),filename+'.json')
   else if(kind===3)saveFile(new Blob([html],{type:'text/html'}),filename+'.html')
   else{
    const points=r.points.slice(-12)
    canvas.width=1080;canvas.height=650+points.length*75
    ctx.fillStyle=light?'#fff':walnut?'#251912':'#0d192b';ctx.fillRect(0,0,canvas.width,canvas.height)
    const ink=light?'#152a44':'#faf7ef',accent=light?'#215695':walnut?'#ffc586':'#91bffa'
    const text=(s:string,y:number,x=60,size=32,color=ink)=>{ctx.font='600 '+size+'px system-ui';ctx.fillStyle=color;ctx.fillText(s,x,y,1020-x)}
    if(hasLogo)ctx.drawImage(logo,60,44,72,72)
    text('YESS   /   HBL SUITE',93,148,31,accent);text(r.title+' · '+span(r),188,60,40)
    text('En cuentas al inicio y al cierre',265,60,29,accent);text(mx(r.opening)+'   →   '+mx(r.ending),335,60,52)
    text('Ingresos '+mx(r.earned)+'   ·   Patrimonio '+mx(r.net),413)
    text('Consumo '+mx(r.spent)+'   /   Salidas '+mx(r.out),474)
    text('Evolución · consumo / salidas'+(points.length<r.points.length?' · últimos 12 meses':''),566,60,28,accent)
    const peak=Math.max(1,...points.flatMap(x=>[x.spent,x.out]))
    points.forEach((x,i)=>{const y=625+i*75;text(x.m,y,60,26);text(mx(x.spent)+' / '+mx(x.out),y,650,24)
     ctx.fillStyle='#dc8976';ctx.fillRect(215,y-25,408*x.spent/peak,11);ctx.fillStyle=accent;ctx.fillRect(215,y-7,408*x.out/peak,11)})
    canvas.toBlob(blob=>{if(blob)saveFile(blob,filename+'.png');else $('rpError').textContent='No se pudo crear la imagen.'})
   }
   $('rpStatus').textContent=kind?'Descarga solicitada.':'Impresión solicitada.'
  })
 }
 $('rpHome').onclick=()=>{
  const launch=()=>{
   mode=0;date=today();disabled=read('disabled',[]);muted=read('muted',[])
   if(read('auto',false)&&readPref(key()+'welcome')!==month(today()))welcome()
   else home()
  }
  if(document.documentElement.dataset.amounts==='hidden'){
   show('Informes',help('Los informes muestran importes completos. Puedes abrirlos solo para esta consulta.')+'<button id="rpReveal" class="outline">Mostrar importes en el informe</button>')
   root.querySelector('.rpNav')?.remove();$('rpReveal').onclick=launch
  }else launch()
  modal.showModal()
 }
}
