import {demo,type Book} from '../core/ledger'
import {blank,type Library,type RecordBook} from '../services/books'
import {$,input} from '../components/ui'
import {saveBackup} from './exportPanel'
import './books.css'

export function mountBooks(db:Library,flush:()=>Promise<void>,temporary:()=>boolean,get:()=>Book,saved:()=>void,refresh:()=>void){
  const dialog=$<HTMLDialogElement>('bookManager')
  const field=input('bookName'),error=$('bookError')
  let target:RecordBook|undefined
  let mode='create'
  function heading(){
    $('bookSwitch').textContent=temporary()?'Copia temporal':db.current.name
    $('bookSwitch').title='Cambiar libro · '+$('bookSwitch').textContent
    $('booksSettings').textContent='Administrar libros · '+db.current.name+' ›'
  }
  function edit(kind:string,item?:RecordBook){
    mode=kind;target=item
    $('bookForm').hidden=false
    error.textContent=''
    $('bookSeedLabel').hidden=kind!=='create'
    input('bookSeed').value='blank'
    field.value=kind==='rename'?db.current.name:''
    $('bookPrompt').textContent=kind==='remove'?'Escribe «'+item!.name+'» para eliminar sus datos de este navegador. Esta acción es permanente.':kind==='rename'?'Nombre del libro actual':kind==='import'?'Nombre para la copia temporal':'Nombre del nuevo libro'
    $('bookSubmit').textContent=kind==='remove'?'Eliminar definitivamente':kind==='rename'?'Guardar nombre':'Crear y abrir'
    field.focus()
  }
  async function busy(fn:()=>Promise<void>){
    dialog.inert=true
    error.textContent=''
    try{await flush();await fn()}catch(e){error.textContent=(e as Error).message}
    finally{dialog.inert=false}
  }
  async function show(){
    $('bookForm').hidden=true
    const rows=await db.list()
    $('bookCount').textContent=rows.length+' de 3 libros · En este navegador'
    $('bookList').replaceChildren()
    for(const r of rows.sort((a,b)=>Number(b.id===db.current.id)-Number(a.id===db.current.id))){
      const active=r.id===db.current.id
      const row=document.createElement('article'),name=document.createElement('strong'),info=document.createElement('small')
      name.textContent=r.name+(active?' · Actual':'')
      const count=r.data.entries.length,accounts=r.data.items.filter(i=>i.type==='account'&&!i.parent).length
      info.textContent=count+(count===1?' movimiento':' movimientos')+' · '+accounts+(accounts===1?' cuenta':' cuentas')
      row.append(name,info)
      function button(text:string,fn:()=>void){
        const btn=document.createElement('button')
        btn.textContent=text;btn.onclick=fn;row.append(btn)
      }
      if(!temporary()){
        if(!active)button('Abrir',()=>busy(async()=>{await db.select(r);location.reload()}))
        else button('Renombrar',()=>edit('rename'))
      }
      button('Exportar JSON',()=>{
        try{saveBackup(r.data,r);refresh();error.textContent='Descarga solicitada. Verifica el archivo en Descargas.'}
        catch(e){error.textContent=(e as Error).message}
      })
      if(!active&&!temporary())button('Eliminar',()=>edit('remove',r))
      $('bookList').append(row)
    }
    $('newBook').hidden=rows.length>=3
    $('newBook').textContent=temporary()?'Guardar copia como libro nuevo':'＋ Crear libro'
    $('bookTip').textContent=rows.length===3?temporary()?'Límite alcanzado. Exporta tu copia temporal y vuelve al libro original para liberar espacio.':'Límite alcanzado. Puedes exportar y eliminar un libro inactivo.':temporary()?'La copia temporal se guardará por separado.':'Cada libro tiene sus propias cuentas, movimientos, deudas y plantillas.'
    heading()
  }
  $('bookSwitch').onclick=$('booksSettings').onclick=$('keepImport').onclick=()=>{
    dialog.showModal()
    busy(async()=>{await show();if(temporary()&&!$('newBook').hidden)edit('import')})
  }
  $('closeBooks').onclick=()=>dialog.close()
  $('newBook').onclick=()=>edit(temporary()?'import':'create')
  $('bookForm').onsubmit=ev=>{
    ev.preventDefault()
    busy(async()=>{
      if(mode==='remove'){
        if(field.value!==target!.name)throw Error('El nombre no coincide.')
        const id=target!.id
        await db.remove(target!)
        try{localStorage.removeItem("yess.gist.v1."+id);localStorage.removeItem("yess.diagnostic."+id)}catch{/* Sin almacenamiento */}
        try{localStorage.removeItem("yess.backup."+id);localStorage.removeItem("yess.v4.learn."+(id==="legacy"?"":id+"."));localStorage.removeItem("yess.v4.capture."+(id==="legacy"?"":id+"."))}catch{/* Sin preferencias */}
        await show()
        // Only the new books have a private namespace. Older versions keep their own data.
        if(id!=='legacy')try{
          for(const key of Object.keys(localStorage)){
            if(key==='yess.sim11.'+id+'.demo'||key.startsWith('yess.transport.v12.'+id+'.'))localStorage.removeItem(key)
          }
        }catch{error.textContent='Libro eliminado. No se pudieron borrar sus preferencias locales.'}
      }else if(mode==='rename'){
        await db.rename(field.value);await show()
      }else{
        const data=mode==='import'?get():input('bookSeed').value==='demo'?demo():input('bookSeed').value==='copy'?db.current.data:blank()
        await db.create(field.value,data)
        saved();location.reload()
      }
    })
  }
  heading()
  return heading
}
