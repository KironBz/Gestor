import {today,type Book} from '../core/ledger'
import {native} from '../core/importer'
import {analysis,csv,daysSince,movements,sheets,reportCodes} from '../core/exports'
import {workbook} from '../services/workbook'
import {type RecordBook} from '../services/books'
import {$,input,pesos,safe} from '../components/ui'
import {dateLabel} from '../components/format'
import {download,saveFile} from './reader'
import './exportPanel.css'

function filename(r?:RecordBook){
  return 'YESS-'+(r?r.name.replace(/[^a-zA-Z0-9áéíóúñ_-]/gi,'-'):'temporal')+'-'+today()
}
export function saveBackup(b:Book,r?:RecordBook){
  const text=JSON.stringify(b)
  native(JSON.parse(text))
  const blob=new Blob([text],{type:'application/json'})
  saveFile(blob,filename(r)+'-v4.json')
  if(blob.size>10000000)throw Error('Descarga solicitada. Supera el límite de importación de 10 MB de esta versión.')
  if(r)try{localStorage.setItem('yess.backup.'+r.id,today())}catch{/* No se pudo registrar la fecha */}
}
export function mountExports(get:()=>Book,current:()=>RecordBook,temporary:()=>boolean,saved:()=>void){
  const panel=$<HTMLDialogElement>('exportPanel'),format=input('exportFormat'),start=input('exportFrom'),end=input('exportTo'),detail=input('exportDetail')
  const coded=input('exportCoded'),caution=$('exportCaution')
  const preview=$('exportPreview'),hint=$('exportHint'),result=$('exportResult'),button=$<HTMLButtonElement>('exportNow')
  function refresh(){
    const r=current()
    let last:string|null=null
    try{last=localStorage.getItem('yess.backup.'+r.id)}catch{/* Sin registro */}
    const days=daysSince(last||r.created||today(),today())
    const due=days>=7
    const label=temporary()?'La copia es temporal. El aviso del libro original se mantiene.':
      (last?'Última descarga solicitada el '+dateLabel(last)+'. ':'Sin respaldo registrado. ')+(due?'Ya toca respaldar.':'Próximo aviso en '+(7-days)+(days===6?' día.':' días.'))
    $('backupInfo').textContent=label
    $('exportReminder').textContent=label+' YESS solo te avisa al abrir o usar la app. No descarga archivos automáticamente.'
    $('backupDue').hidden=temporary()||!due
    $('backupDue').textContent='Han pasado '+days+' días '+(last?'desde tu último respaldo':'sin respaldo')+' · Exportar ›'
  }
  function backup(){
    saveBackup(get(),temporary()?undefined:current())
    refresh()
  }
  const metric=(title:string,value:string)=>'<div><small>'+title+'</small><strong>'+safe(value)+'</strong></div>'
  function prepare(){
    const b=get(),type=format.value,full=type==='full',ai=type==='ai'
    const p={from:start.value,to:end.value}
    $('exportPeriod').hidden=full
    const code=!full&&coded.checked?reportCodes():undefined
    if(code)detail.checked=false
    $('exportDetailField').hidden=ai||!!code
    const masked=document.documentElement.dataset.amounts==='hidden'
    caution.hidden=!code&&!masked&&!(full&&input('codeReports').checked)
    caution.textContent=full?'El respaldo contiene nombres, notas e importes reales. Guárdalo en un lugar privado.':
      code?'Se conservan las fechas y los importes reales. Pueden permitir identificar una operación.':'Ocultar importes en pantalla no cambia las cifras del archivo.'
    result.textContent=''
    hint.textContent=''
    button.disabled=true
    preview.replaceChildren()
    if(!full&&(start.validity.badInput||end.validity.badInput||p.from&&p.to&&p.from>p.to)){
      result.textContent='Revisa el período. La fecha inicial debe ser anterior o igual a la final.'
      return
    }
    const record=temporary()?undefined:current()
    const name=code?'YESS-informe-'+today():filename(record)
    if(full){
      preview.innerHTML=metric('Movimientos',String(b.entries.length))+metric('Cuentas y apartados',String(b.items.filter(a=>a.type==='account').length))
      hint.textContent='Restaura el libro completo en YESS. Incluye personas, notas, deudas y registros ocultos. Las preferencias, las simulaciones locales y los ajustes de transporte se guardan por separado.'
      button.textContent='Descargar respaldo JSON'
      button.disabled=false
      return ()=>{backup();saved()}
    }
    const a=ai||type==='xlsx'?analysis(b,p,code):undefined
    const t=ai?undefined:movements(b,p,detail.checked,code)
    const n=t?t.rows.length:a!.categorias.length
    preview.innerHTML=(t?metric('Movimientos',String(n))+metric('Columnas',String(t.headers.length)):'')+
      (a?metric('Ingresos propios',pesos(Math.round(a.ingresos*100)))+metric('Gastos propios',pesos(Math.round(a.gastos*100))):'')
    if(!n&&!a?.meses.length){result.textContent='Sin datos para este período.';return}
    hint.textContent=(ai?'Ingresos y gastos propios por mes y categoría. Omite personas, cuentas, títulos y notas. Revisa los nombres de las categorías antes de compartir.':
      (type==='xlsx'?'Tres hojas con balance mensual, categorías y movimientos. ':'')+
      'El listado incluye transferencias, deudas, dinero ajeno y registros ocultos. Los importes son positivos en MXN. Evita sumarlos como gastos. '+
      (detail.checked?'Incluye texto personal.':'Las cuentas, categorías y etiquetas pueden contener nombres.'))+' Solo para análisis. No restaura el libro.'
    if(code)hint.textContent=(ai?'Resumen por mes y categoría. ':type==='xlsx'?'Balance mensual, categorías y movimientos. ':'Listado de movimientos. ')+
      'Cada código representa el mismo elemento dentro del archivo. Se omite el nombre del libro.'+
      (ai?'':' Incluye transferencias, deudas, dinero ajeno y registros ocultos.')+' Solo para análisis.'
    if(t)preview.innerHTML+='<small>'+t.headers.join(' · ')+'</small>'
    else if(a)preview.innerHTML+='<small>'+a.meses.length+' meses · '+a.categorias.length+' grupos de categoría y mes</small>'
    button.textContent=type==='xlsx'?'Descargar Excel':type==='csv'?'Descargar CSV':ai?'Descargar resumen JSON':'Descargar movimientos JSON'
    button.disabled=false
    return ()=>{
      if(type==='ai')download(a,name+'-resumen')
      else if(type==='xlsx')saveFile(new Blob([workbook(sheets(t!,a!))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),name+'.xlsx')
      else if(type==='csv')saveFile(new Blob([csv(t!)],{type:'text/csv;charset=utf-8'}),name+'.csv')
      else download({formato:'YESS · Movimientos',moneda:'MXN',unidad:'pesos',desde:p.from||null,hasta:p.to||null,
        movimientos:t!.rows.map(row=>Object.fromEntries(t!.headers.map((key,i)=>[key,row[i]])))},name+'-movimientos')
    }
  }
  function draw(){
    try{
      const run=prepare()
      button.onclick=()=>{
        if(!run)return
        try{run();result.textContent='Descarga solicitada. Verifica el archivo en Descargas.'}
        catch(e){result.textContent=(e as Error).message}
      }
    }catch(e){result.textContent=(e as Error).message;button.disabled=true}
  }
  function show(){
    format.value='full';start.value=end.value='';detail.checked=false;coded.checked=input('codeReports').checked
    $('exportSource').textContent=temporary()?'Copia temporal':current().name+' · MXN'
    refresh();draw();panel.showModal()
  }
  for(const el of [format,start,end,detail,coded])el.oninput=draw
  for(const btn of $('exportRanges').querySelectorAll('button'))btn.onclick=()=>{
    const d=today(),year=d.slice(0,4),first=d.slice(5,7)<='06'
    if(btn.dataset.range==='all')start.value=end.value=''
    else if(btn.dataset.range==='month'){start.value=d.slice(0,7)+'-01';end.value=new Date(Date.UTC(Number(year),Number(d.slice(5,7)),0)).toISOString().slice(0,10)}
    else{start.value=year+(first?'-01-01':'-07-01');end.value=year+(first?'-06-30':'-12-31')}
    draw()
  }
  $('exportHub').onclick=$('reportExport').onclick=$('backupDue').onclick=show
  return {backup,refresh,start(){
    refresh()
    window.addEventListener('focus',refresh)
    window.addEventListener('storage',refresh)
    window.setInterval(refresh,60000)
  }}
}
