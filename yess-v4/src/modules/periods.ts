import {$,input,pesos,safe} from '../components/ui'
import {dateLabel as fmt} from '../components/format'
import {amount,enabled,find,own,path,today,type Book} from '../core/ledger'
import {templates} from '../core/templates'
import {shift} from '../core/budgets'
import {accounts,batch,confirmDays,dates,matches,saveTerm,schedule,scheduled,summary,type Term,type Confirmation} from '../core/periods'
import './periods.css'
const week=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb']
const reasons=['Vacaciones','Festivo','Inasistencia','Suspensión','Clase virtual','Exámenes','Asistencia extra','Ingreso sin asistir','Asistencia sin ingreso','Cambio de importe','Otro']
const attr=(x:string)=>safe(x).replaceAll('"','&quot;')
const val=(id:string)=>input(id).value
const checked=(id:string)=>input(id).checked
const money=(id:string)=>val(id)?amount(val(id),true):0
const field=(id:string,label:string,value:string|number,type='text')=>'<label>'+safe(label)+'<input id="'+id+'" type="'+type+'" value="'+attr(String(value))+'"></label>'
const cash=(id:string,label:string,n:number)=>field(id,label,n/100).replace('type="text"','inputmode="decimal"')
const tick=(id:string,label:string,on=false)=>'<label class="tick"><input type="checkbox" id="'+id+'" '+(on?'checked':'')+'>'+safe(label)+'</label>'
const select=(id:string,label:string,options:string[][],value='')=>'<label>'+safe(label)+'<select id="'+id+'">'+options.map(([k,v])=>'<option value="'+attr(k!)+'" '+(k===value?'selected':'')+'>'+safe(v!)+'</option>').join('')+'</select></label>'
const btn=(id:string,label:string,primary=false)=>'<button class="'+(primary?'primary':'outline')+'" id="'+id+'">'+safe(label)+'</button>'
const line=(label:string,v:string)=>'<div class="loanLine"><span>'+safe(label)+'</span><strong>'+safe(v)+'</strong></div>'
const group=(s:string)=>'<div class="termGrid">'+s+'</div>'
const help=(s:string)=>'<p class="help">'+safe(s)+'</p>'
const opts=(a:string[])=>a.map(x=>[x,x])
export function mountPeriods(get:()=>Book,commit:(b:Book)=>void,key:()=>string,temporary:()=>boolean,notify:(s:string)=>void){
 const dialog=$<HTMLDialogElement>('termDialog'),body=$('termBody')
 const consent=(t:Term)=>JSON.stringify([t.start,t.end,t.days,t.rates,t.income,t.travel,t.mode,t.funds,t.account,t.category,t.costCategory])
 const auth=(id:string)=>'yess.period.'+key()+'.'+id
 function screen(title:string,html:string,back?:()=>void){
  $('termTitle').textContent=title
  $('termBack').hidden=!back
  $('termBack').onclick=back??null
  $('termError').textContent=''
  body.innerHTML=html
  if(!dialog.open)dialog.showModal()
  body.scrollTop=0
 }
 function on(id:string,fn:()=>void){
  $(id).onclick=()=>{try{fn()}catch(e){$('termError').textContent=(e as Error).message}}
 }
 const all=()=>get().periods??[]
 const current=(id:string)=>all().find(t=>t.id===id)!
 function home(){
  const list=all().slice().sort((a,z)=>z.start.localeCompare(a.start))
  const cards=list.map((t,i)=>{
   const s=summary(get(),t,today())
   return '<button class="termCard" id="term'+i+'"><strong>'+safe(t.name)+' ›</strong><small>'+fmt(t.start)+' – '+fmt(t.end)+'</small>'+line('Recibido',pesos(s.income))+line('Libre',pesos(s.net))+'<small>'+(t.closed?'Archivado':s.pending.length+' días pendientes')+'</small></button>'
  })
  screen('Ingresos recurrentes',btn('termNew','+ Nuevo periodo',true)+help('Escolar, trabajo o beca. Cada día confirmado genera movimientos con su fecha real.')+
    cards.filter((_,i)=>!list[i]!.closed).join('')+(list.some(t=>t.closed)?'<details><summary>Archivo</summary>'+cards.filter((_,i)=>list[i]!.closed).join('')+'</details>':'')+
    (list.length>1?'<details><summary>Comparar periodos</summary>'+list.map(t=>{const s=summary(get(),t,today());return line(t.name+' · libre / semana',pesos(Math.round(s.net*7/Math.max(7,s.elapsed))))}).join('')+'</details>':''))
  on('termNew',()=>edit())
  list.forEach((t,i)=>on('term'+i,()=>detail(t)))
 }
 function edit(t?:Term,copy=false){
  const b=get(),start=copy?shift(t!.end,1):t?.start??today(),duration=t?dates(t.start,t.end).length:112
  const list=b.items.filter(a=>enabled(b,a)),ac=list.filter(a=>a.type==='account'&&own(a)).map(a=>[a.id,path(b,a)])
  const cats=(k:string)=>list.filter(a=>a.type==='category'&&[k,'Ambos'].includes(a.scope!)).sort((x,y)=>Number(y.name==='Transporte')-Number(x.name==='Transporte')).map(a=>[a.id,path(b,a)])
  const tpl=templates(b)
  const links=(kind:string)=>[['','Sin plantilla'],...tpl.filter(x=>x.kind===kind).map(x=>[x.id,x.title])]
  const days=t?.days??[1,2,3,4,5]
  screen(copy?'Duplicar periodo':t?'Editar periodo':'Nuevo periodo',
   field('tmName','Nombre',copy?'':t?.name??'')+select('tmType','Modalidad',opts(['Escolar','General']),t?.school===false?'General':'Escolar')+
   select('tmSpan','Duración',opts(['Semanas','Fechas']),duration%7?'Fechas':'Semanas')+
   group(field('tmStart','Inicio',start,'date')+field('tmWeeks','Semanas',Math.ceil(duration/7),'number')+field('tmEnd','Último día',shift(start,duration-1),'date'))+
   '<div class="termWeek">'+week.map((x,i)=>tick('tw'+i,x,days.includes(i))).join('')+'</div>'+
   group(cash('tmIn','Ingreso diario',t?.income??5000)+cash('tmOut','Transporte',t?.travel??1000))+
   select('tmMode','El transporte sale de',[['same','Ingreso diario'],['fund','Fondo o beca'],['multi','Varias cuentas'],['none','Sin gasto']],t?.mode)+
   '<div id="tmFunds">'+help('Elige las cuentas dedicadas al transporte. Se usa su saldo directo.')+ac.map(([id,name],i)=>tick('tf'+i,name!,t?.funds.includes(id!))).join('')+'</div>'+
   select('tmAccount','Cuenta de ingreso',ac,t?.account??b.primary)+group(select('tmCat','Categoría de ingreso',cats('Ingreso'),t?.category)+select('tmCost','Categoría de gasto',cats('Gasto'),t?.costCategory))+
   select('tmCapture','Registro',[['confirm','Confirmar cada día'],['quick','Acceso rápido en Balance'],['manual','Vincular movimientos manuales'],['auto','Automático al abrir YESS hoy']],t?.capture)+
   tick('tmJoint','Confirmar ingreso y transporte juntos',t?.joint??true)+tick('tmPin','Mostrar en Balance',t?.pin??true)+
   '<details><summary>Importes por día</summary>'+week.map((x,i)=>tick('tr'+i,x,!!t?.rates[i])+group(cash('ti'+i,'Ingreso',t?.rates[i]?.income??t?.income??5000)+cash('to'+i,'Transporte',t?.rates[i]?.travel??t?.travel??1000))).join('')+'</details>'+
   '<details><summary>Plantillas y notas</summary>'+help('Elegir una plantilla copia el importe, la categoría y la cuenta de ingreso. Los importes se pueden ajustar después.')+
   select('tmSrc','Ingreso',links('Ingreso'),t?.source)+select('tmDst','Gasto',links('Gasto'),t?.costSource)+field('tmNote','Notas',t?.note??'')+'</details>'+
   btn('tmSave','Guardar periodo',true),()=>t?detail(t):home())
  function sync(){
   input('tmWeeks').parentElement!.hidden=val('tmSpan')==='Fechas'
   input('tmEnd').parentElement!.hidden=val('tmSpan')==='Semanas'
   $('tmFunds').hidden=!['fund','multi'].includes(val('tmMode'))
  }
  $('tmSpan').onchange=$('tmMode').onchange=sync;sync()
  for(const id of ['tmSrc','tmDst'])$(id).onchange=()=>{
   const x=tpl.find(p=>p.id===val(id));if(!x)return
   const inc=id==='tmSrc'
   input(inc?'tmIn':'tmOut').value=String(x.cents/100)
   input(inc?'tmCat':'tmCost').value=x.category
   if(inc)input('tmAccount').value=x.account
  }
  on('tmSave',()=>{
   const weeks=Number(val('tmWeeks')),from=val('tmStart')
   if(!from||val('tmSpan')==='Semanas'&&(!Number.isInteger(weeks)||weeks<1||weeks>104))throw Error('Indica inicio y de 1 a 104 semanas.')
   const end=val('tmSpan')==='Semanas'?shift(from,weeks*7-1):val('tmEnd')
   const mode=val('tmMode') as Term['mode'],capture=val('tmCapture') as Term['capture'],id=t&&!copy?t.id:crypto.randomUUID()
   const next:Term={id,name:val('tmName').trim(),school:val('tmType')==='Escolar',start:from,end,days:week.map((_,i)=>i).filter(i=>checked('tw'+i)),rates:{},
    income:money('tmIn'),travel:money('tmOut'),account:val('tmAccount'),category:val('tmCat'),costCategory:val('tmCost'),
    mode,funds:$('tmFunds').hidden?[]:ac.flatMap(([x],i)=>checked('tf'+i)?[x!]:[]),capture,joint:checked('tmJoint'),pin:checked('tmPin')||capture==='quick',note:val('tmNote'),
    closed:false,source:val('tmSrc'),costSource:val('tmDst'),exceptions:copy?{}:t?.exceptions??{},records:copy?{}:t?.records??{}}
   week.forEach((_,i)=>{if(checked('tr'+i))next.rates[i]={income:money('ti'+i),travel:money('to'+i)}})
   if(!next.name||!next.days.length)throw Error('Escribe un nombre y marca al menos un día.')
   if(mode==='fund'&&next.funds.length!==1||mode==='multi'&&!next.funds.length)throw Error('Revisa la selección de cuentas de transporte.')
   if(capture==='auto'&&(temporary()||mode==='multi'))throw Error('El registro automático requiere un libro activo y una cuenta de transporte definida.')
   if(capture==='auto'&&!confirm('¿Registrar los importes programados de hoy al abrir YESS en este dispositivo? Los días anteriores quedan pendientes.'))return
   commit(saveTerm(b,next))
   if(capture==='auto')localStorage.setItem(auth(id),consent(next))
   else localStorage.removeItem(auth(id))
   detail(next)
  })
 }
 function detail(t:Term){
  const b=get(),now=today(),s=summary(b,t,now),days=schedule(b,t),fund=t.funds.length>0
  const base=s.fund+s.spent
  const focus=now<t.start?t.start:now>t.end?t.end:now
  screen(t.name,help(fmt(t.start)+' – '+fmt(t.end)+' · '+Math.round(s.elapsed*100/s.total)+' % transcurrido')+
   '<progress max="'+s.total+'" value="'+s.elapsed+'"></progress>'+
   group(line('Recibido',pesos(s.income))+line('Libre',pesos(s.net)))+
   (t.capture==='auto'&&!t.closed&&localStorage.getItem(auth(t.id))!==consent(t)?help('Automático inactivo en este dispositivo. Edita el periodo y guarda para autorizarlo.'):'')+
   (!t.closed&&now>t.end?help('Periodo terminado. Revisa los pendientes y confirma el cierre.'):'')+
   (t.closed?help('Periodo archivado'):btn('tmDay','Revisar '+fmt(focus),true)+btn('tmPending','Pendientes · '+s.pending.length)+btn('tmExcept','Excepciones'))+
   '<details open><summary>Seguimiento</summary>'+line('Ingreso original',pesos(s.original))+line('Transporte gastado',pesos(s.spent))+line('Transporte pendiente',pesos(s.remaining))+
   line('Ingreso perdido por ausencias',pesos(s.lost))+line(t.school?'Asistencias confirmadas':'Días confirmados',String(s.attended))+line('Días futuros',String(s.left))+line('Ingreso semanal medio',pesos(s.weekly))+help(t.note)+'</details>'+
   (fund?'<details open><summary>Fondo de transporte</summary>'+line('Saldo actual',pesos(s.fund))+line('Consumido sobre gasto y saldo',base>0?Math.round(100*s.spent/base)+' %':'—')+line('Días cubiertos',String(s.covered))+line('Al finalizar',pesos(s.fund-s.remaining))+
   (s.short?'<p class="termWarn">Saldo insuficiente desde '+fmt(s.short)+'</p>':'')+'<details><summary>Aportaciones · '+s.additions.length+'</summary>'+s.additions.map(e=>line(fmt(e.date)+' · '+e.title,pesos(e.cents))).join('')+'</details></details>':'')+
   '<details><summary>Todos los días y excepciones</summary>'+days.map((x,i)=>btn('td'+i,fmt(x.d)+' · '+(x.reason||(!x.dueIn&&!x.dueOut?(x.spent||x.received?'Registrado':'Libre'):pesos(x.dueIn)+' / '+pesos(x.dueOut))))).join('')+'</details>'+
   (t.closed?'':btn('tmEdit','Editar periodo'))+btn('tmCopy','Duplicar como plantilla')+
   (t.closed?btn('tmOpen','Reabrir'):btn('tmClose','Revisar y cerrar periodo')),home)
  days.forEach((x,i)=>on('td'+i,()=>day(t,x.d)))
  on('tmCopy',()=>edit(t,true))
  if(t.closed){on('tmOpen',()=>{commit(saveTerm(b,{...t,closed:false}));home()});return}
  on('tmEdit',()=>edit(t));on('tmDay',()=>day(t,focus));on('tmPending',()=>pending(t));on('tmExcept',()=>exception(t,focus))
  on('tmClose',()=>{
   screen('Resumen final',line('Recibido',pesos(s.income))+line('Transporte',pesos(s.spent))+line('Libre',pesos(s.net))+help('Se archivará el periodo y se retirarán sus previsiones. Los movimientos se conservan.')+
    btn('tmReview','Revisar pendientes · '+s.pending.length)+btn('tmArchive','Confirmar cierre',true),()=>detail(t))
   on('tmReview',()=>pending(t));on('tmArchive',()=>{if(confirm('¿Archivar con '+s.pending.length+' días pendientes?')){commit(saveTerm(b,{...t,closed:true}));home()}})
  })
 }
 function pending(t:Term){
  const ds=summary(get(),t,today()).pending
  screen('Días pendientes',help('Abre una fecha para revisar importes o marca varias para registrar las cantidades programadas.')+ds.map((d,i)=>'<div class="loanLine">'+tick('tp'+i,fmt(d))+btn('tt'+i,'Revisar')+'</div>').join('')+
   (ds.length?btn('tmBatch','Confirmar selección',true):help('Todo al día.')),()=>detail(t))
  ds.forEach((d,i)=>on('tt'+i,()=>day(t,d)))
  if(ds.length)on('tmBatch',()=>{
   const chosen=ds.filter((_,i)=>checked('tp'+i))
   const next=batch(get(),t,chosen,today())
   if(confirm('¿Registrar '+chosen.length+' días con sus fechas originales?')){commit(next);pending(current(t.id))}
  })
 }
 function day(t:Term,d:string){
  const b=get(),s=scheduled(b,t,d),now=today(),early=shift(d,-1)
  const canIn=!t.closed&&s.dueIn>0&&early<=now,canOut=!t.closed&&s.dueOut>0&&d<=now
  const existing=(id?:string)=>{const e=b.entries.find(x=>x.id===id);return e?line(fmt(e.date)+' · '+e.kind,pesos(e.cents)):''}
  screen(fmt(d),help(t.name+' · '+(s.reason||'Día programado'))+existing(s.received)+existing(s.spent)+
   (canIn?tick('tmDoIn','Ingreso',true)+cash('tmReceived','Recibido',s.income)+tick('tmEarly','Lo recibí el '+fmt(early),d>now)+'<div id="tmLinkIn"></div>':s.dueIn?line('Ingreso previsto',pesos(s.dueIn)):'')+
   (canOut?tick('tmDoOut','Transporte',!canIn||t.joint)+cash('tmSpent','Gastado',s.travel)+select('tmFrom','Cuenta utilizada',accounts(t).map(id=>[id,path(b,find(b,id))]))+'<div id="tmLinkOut"></div>':s.dueOut?line('Transporte previsto',pesos(s.dueOut)):'')+
   (!t.closed&&d<=now?tick('tmAttend',t.school?'Asistí':'Día realizado',s.attended??s.attend):'')+
   (t.closed?'':(canIn||canOut||d<=now?btn('tmConfirm','Guardar día',true):'')+btn('tmChange','Excepción de este día')+
   (s.received||s.spent?btn('tmDetach','Desvincular sin borrar movimientos'):'')),()=>detail(t))
  if(t.closed)return
  function links(inc:boolean){
   const date=inc&&checked('tmEarly')?early:d
   const list=matches(b,t,date,inc),id=inc?'tmMatchIn':'tmMatchOut'
   const options=list.map(e=>[e.id,e.title+' · '+path(b,find(b,e.account))+' · '+pesos(e.cents)])
   const name=inc?'tmReceived':'tmSpent'
   $(inc?'tmLinkIn':'tmLinkOut').innerHTML=select(id,list.length?'Posibles coincidencias':'Registro',[
    ...(list.length||t.capture==='manual'?[['','Elige un movimiento']]:[]),...options,...(t.capture==='manual'?[]:[['+','Crear movimiento']])])
   const sync=()=>{
    const e=list.find(x=>x.id===val(id))
    input(name).disabled=!!e
    if(!inc)input('tmFrom').disabled=!!e
    input(name).value=String((e?.cents??(inc?s.income:s.travel))/100)
   }
   $(id).onchange=sync
   input(name).disabled=false
   if(!inc)input('tmFrom').disabled=false
  }
  if(canIn){links(true);$('tmEarly').onchange=()=>links(true);if(d>now)input('tmEarly').disabled=true}
  if(canOut)links(false)
  if(canIn||canOut||d<=now)on('tmConfirm',()=>{
   const row:Confirmation={date:d,attended:d<=now?checked('tmAttend'):undefined}
   if(d>now&&(!checked('tmDoIn')||!checked('tmEarly')))throw Error('Solo puedes registrar el adelanto recibido hoy.')
   function choice(id:string,n:string){
    if(!val(id))throw Error('Elige el movimiento que corresponde o desmarca la operación.')
    return val(id)==='+'?amount(val(n)):val(id)
   }
   if(canIn&&checked('tmDoIn')){row.received=choice('tmMatchIn','tmReceived');row.early=checked('tmEarly')}
   if(canOut&&checked('tmDoOut')){row.spent=choice('tmMatchOut','tmSpent');row.account=val('tmFrom')}
   commit(confirmDays(b,t,[row],now));detail(current(t.id))
  })
  on('tmChange',()=>exception(t,d))
  if(s.received||s.spent)on('tmDetach',()=>{
   const next=structuredClone(t);delete next.records[d]
   commit(saveTerm(b,next));day(next,d)
  })
 }
 function exception(t:Term,d:string){
  const x=t.exceptions[d],ds=dates(t.start,t.end)
  screen('Excepción',select('txMode','Aplicar a',opts(['Un día','Intervalo','Varios días']))+
   field('txStart','Fecha',d,'date')+field('txEnd','Hasta',d,'date')+
   '<div id="txDays">'+ds.map((date,i)=>tick('tx'+i,fmt(date),date===d)).join('')+'</div>'+
   select('txWhy','Motivo',opts(reasons),x?.reason??'Inasistencia')+field('txOther','Otro motivo','')+
   tick('txAttend','Asistencia prevista',x?.attend??false)+group(cash('txIn','Ingreso',x?.income??0)+cash('txOut','Transporte',x?.travel??0))+
   help('Usa cero para suspender un importe. Los movimientos confirmados se conservan. Los eventos personales sin clases afectan todos los periodos escolares salvo excepciones explícitas.')+
   btn('txSave','Aplicar',true)+btn('txClear','Restaurar programación'),()=>detail(t))
  const sync=()=>{
   input('txStart').parentElement!.hidden=val('txMode')==='Varios días'
   input('txEnd').parentElement!.hidden=val('txMode')!=='Intervalo'
   $('txDays').hidden=val('txMode')!=='Varios días'
   input('txOther').parentElement!.hidden=val('txWhy')!=='Otro'
  }
  if(x&&!reasons.includes(x.reason)){input('txWhy').value='Otro';input('txOther').value=x.reason}
  sync();$('txMode').onchange=sync
  $('txWhy').onchange=()=>{
   sync()
   const i=reasons.indexOf(val('txWhy')),w=new Date(val('txStart')+'T12:00Z').getUTCDay(),rate=t.rates[w]??t
   input('txAttend').checked=i>=5&&i!==7
   input('txIn').value=String(i>=4&&i!==8?rate.income/100:0)
   input('txOut').value=String(i>=5&&i!==7&&t.mode!=='none'?rate.travel/100:0)
  }
  function apply(clear:boolean){
   const next=structuredClone(t),from=val('txStart')
   const list=val('txMode')==='Varios días'?ds.filter((_,i)=>checked('tx'+i)):val('txMode')==='Intervalo'?dates(from,val('txEnd')):[from]
   if(!list.length||list.some(v=>!ds.includes(v)))throw Error('Selecciona fechas del periodo.')
   for(const date of list){
    if(clear)delete next.exceptions[date]
    else next.exceptions[date]={reason:val('txWhy')==='Otro'?val('txOther')||'Otro':val('txWhy'),income:money('txIn'),travel:money('txOut'),attend:checked('txAttend')}
   }
   commit(saveTerm(get(),next));detail(next)
  }
  on('txSave',()=>apply(false));on('txClear',()=>apply(true))
 }
 for(const id of ['termCalendar','termForecast','termReports'])on(id,home)
 function draw(){
  const now=today(),active=all().filter(t=>!t.closed&&t.pin&&t.start<=now&&now<=t.end)
  $('termBalance').innerHTML=active.map((t,i)=>{
   const s=scheduled(get(),t,now),report=summary(get(),t,now)
   return btn('termQuick'+i,t.name+' · '+(s.dueIn||s.dueOut?'Hoy  +'+pesos(s.dueIn)+' / −'+pesos(s.dueOut):'Ver periodo')+' ›')+help('Libre acumulado '+pesos(report.net)+' · '+report.pending.length+' días pendientes')
  }).join('')
  active.forEach((t,i)=>on('termQuick'+i,()=>day(t,now)))
 }
 function automatic(){
  if(temporary())return
  const now=today()
  for(const t of all())if(!t.closed&&t.capture==='auto'&&now>=t.start&&now<=t.end&&localStorage.getItem(auth(t.id))===consent(t)){
   const s=scheduled(get(),t,now)
   if(s.dueIn||s.dueOut)try{commit(batch(get(),t,[now],now));notify('Registro automático · '+t.name)}
   catch{notify('Revisa el día de hoy en '+t.name)}
  }
 }
 return {automatic,draw,open:(id:string,date:string)=>day(current(id),date)}
}
