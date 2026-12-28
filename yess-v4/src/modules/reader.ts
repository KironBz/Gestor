import {parseBook,native} from '../core/importer'
import {balances,path,today,type Book} from '../core/ledger'
import {$,input,pesos,safe} from '../components/ui'
import schema from '../core/book.schema.json' with {type:'json'}

export function download(value:unknown,name:string){
  saveFile(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),name+'.json')
}
export function saveFile(blob:Blob,name:string){
  const a=document.createElement('a')
  const url=URL.createObjectURL(blob)
  a.href=url
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),5000)
}
const slot='yess.v4.alpha52.import'
export function mountReader(get:()=>Book,swap:(b?:Book)=>void,refresh:()=>void,backup:()=>void){
  const reader=$<HTMLDialogElement>('reader')
  let sequence=0,temporary=false,dirty=false
  function controls(){
    $('keepImport').hidden=$('original').hidden=$('saveCopy').hidden=$('trial').hidden=!temporary
    $('trial').textContent='Copia de prueba · '+(dirty?'Cambios sin guardar':'Sesión temporal')+' · Guardar o exportar en JSON'
    $('forgetCopy').hidden=$('loadCopy').hidden=!localStorage.getItem(slot)
    $('exportBook').textContent=temporary?'Exportar copia como JSON':'Exportar libro actual'
  }
  function change(next?:Book){
    if(dirty&&!confirm('Hay cambios sin guardar. ¿Descartarlos y cambiar de libro?'))return
    swap(next)
    temporary=!!next
    refresh()
    dirty=false
    controls()
    reader.close()
  }
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=true}})
  $('review').onclick=$('trial').onclick=()=>{controls();reader.showModal()}
  $('exportBook').onclick=()=>{
    try{backup();dirty=false;controls()}
    catch(err){$('report').textContent=err instanceof Error?err.message:'Revisa el libro antes de exportar.'}
  }
  $('schema').onclick=()=>download(schema,'YESS-v4-esquema')
  $('forgetCopy').onclick=()=>{
    if(!confirm('¿Eliminar la copia de prueba guardada en este navegador? El archivo original no cambia.'))return
    localStorage.removeItem(slot)
    if(temporary)dirty=true
    controls()
    $('report').textContent='Se eliminó la copia guardada.'
  }
  $('original').onclick=()=>change()
  $('saveCopy').onclick=()=>{
    if(localStorage.getItem(slot)&&!confirm('¿Reemplazar la copia de prueba guardada? El libro original se conserva.'))return
    try{
      const text=JSON.stringify(get())
      native(JSON.parse(text))
      localStorage.setItem(slot,text)
      dirty=false
      controls()
      $('report').textContent='Copia guardada en este navegador. Usa «Abrir copia guardada» al volver.'
    }catch{$('report').textContent='No se pudo guardar la copia. Exporta el JSON antes de salir.'}
  }
  $('loadCopy').onclick=()=>{
    try{change(native(JSON.parse(localStorage.getItem(slot)!)));if(!reader.open){dirty=false;controls()}}
    catch{$('report').textContent='No se pudo abrir la copia guardada.'}
  }
  reader.onclose=()=>{sequence++;input('file').value='';$('report').replaceChildren()}
  $('file').onchange=async()=>{
    const file=input('file').files?.[0],current=++sequence
    $('report').replaceChildren()
    if(!file)return
    try{
      if(file.size>10000000)throw Error('El archivo supera el límite de 10 MB.')
      const json=await file.text()
      if(sequence!==current)return
      const {book:b,warnings,legacy}=parseBook(json)
      const {balance,available}=balances(b)
      const section=(title:string,lines:string[])=>'<details><summary>'+title+'</summary>'+lines.map(l=>'<p>'+safe(l)+'</p>').join('')+'</details>'
      const count=(type:string)=>b.items.filter(i=>i.type===type).length
      const pending=b.entries.filter(e=>e.review)
      $('report').innerHTML='<h3>'+b.entries.length+' movimientos · '+(legacy?'v2 → v4':'v4')+'</h3>'+
        '<p>'+count('account')+' cuentas · '+count('category')+' categorías · '+count('person')+' personas · '+b.items.filter(i=>i.card).length+' tarjetas</p>'+
        '<p>Disponible propio · '+pesos(available)+'</p>'+
        section('Saldos por cuenta'+(legacy?' · conciliados con v2':''),b.items.filter(i=>i.type==='account').map(i=>path(b,i)+' · '+pesos(balance[i.id]!)))+
        (legacy?'<p>Se excluyen credenciales. Revisa cuentas ajenas, fechas de cuotas y titularidad. Los plazos se estiman mensuales y los cargos financieros se reparten proporcionalmente.</p>':'')+
        (warnings.length?section('Avisos · '+warnings.length,warnings):'')+
        (pending.length?'<p role="alert">'+pending.length+' apuntes por revisar. Afectan saldos, se excluyen de estadísticas y préstamos.</p>':'')+
        '<button id="activate" class="primary">Abrir copia temporal</button><button id="convert">Descargar JSON v4</button>'
      $('activate').onclick=()=>change(b)
      $('convert').onclick=()=>download(b,'YESS-migracion-'+today())
    }catch(err){if(sequence===current)$('report').textContent=err instanceof SyntaxError?'JSON no válido. Revisa comas y comillas.':err instanceof Error?err.message:'No se pudo leer el respaldo.'}
  }
  return {saved:()=>{dirty=false;controls()},temporary:()=>temporary,changed(){dirty=true;controls()}}
}
