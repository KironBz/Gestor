import {mountTrial} from './trial'
import {balances,today,type Book} from '../core/ledger'
import type {Library} from '../services/books'
import {api,seal,unseal,SyncError,validId,tokenValid,limit,type Remote} from '../services/gist'
import {$,input,pesos} from '../components/ui'
import {download} from './reader'
import './cloud.css'

type Link={id:string,base:string,stamp:string,auto:boolean,last:number,token?:string}
type Review={remote:Remote,books:Book[],stamp:string}
const retries=[7000,15000,20000]
const prefix='yess.gist.v1.'
const same=(a:Book,b:Book)=>JSON.stringify(a)===JSON.stringify(b)
function load(key:string):Link|undefined{
  const raw=localStorage.getItem(key)
  if(!raw)return
  const r=JSON.parse(raw)
  if(!validId(r.id)||typeof r.base!=='string'||typeof r.stamp!=='string'||typeof r.auto!=='boolean'||!Number.isFinite(r.last)||r.token&&!tokenValid(r.token))throw Error()
  return r
}
export function mountCloud(db:Library,flush:()=>Promise<void>,temporary:()=>boolean){
  const key=prefix+db.current.id,dialog=$<HTMLDialogElement>('cloud')
  const actions=$<HTMLFieldSetElement>('cloudActions'),feedback=$('cloudFeedback')
  const token=input('cloudToken'),pass=input('cloudPhrase'),repeat=input('cloudRepeat')
  const remember=input('cloudRemember'),action=input('cloudAction'),auto=input('cloudAuto')
  let link:Link|undefined,auth='',phrase='',review:Review|undefined
  let busy=false,dirty=false,timer=0,attempt=0,broken=false,lockedOut=false
  try{link=load(key)}catch{broken=true}
  const pending=()=>!!link&&db.current.stamp!==link.stamp
  function status(label:string,color='var(--muted)',notice=false){
    $('cloudState').textContent=label
    $('syncStatus').textContent=label
    $('syncInfo').textContent=label
    $('syncNotice').hidden=!notice||temporary()
    $('syncNotice').textContent=label+' · Revisar ›'
    document.documentElement.style.setProperty('--syncColor',color)
    $('cloudDate').textContent=link?.last?'Última coincidencia · '+new Date(link.last).toLocaleString('es-MX'):'Sin sincronizaciones confirmadas'
  }
  function draw(){
    $('cloudBook').textContent=db.current.name
    if(dialog.open){
      const bytes=new TextEncoder().encode(JSON.stringify(db.current.data)).length
      const estimate=Math.ceil((bytes+120)*4/3)+100
      $('cloudSize').textContent='Copia cifrada estimada · '+Math.ceil(estimate/1000)+' de '+limit/1000+' KB'+
        (estimate>limit*.95?' · Cerca del límite. Conserva un JSON completo.':estimate>limit*.8?' · Más del 80 % ocupado.':'')
    }
    $('cloudConnect').hidden=!!phrase||broken
    $('cloudLinked').hidden=!phrase
    $('cloudConfig').hidden=!link&&!broken
    $('cloudActionLabel').hidden=!!link
    $('gistLabel').hidden=!!link||action.value!=='link'
    $('repeatLabel').hidden=!!link||action.value==='link'
    $('cloudId').parentElement!.hidden=$('cloudCopy').hidden=!link
    input('cloudId').value=link?.id||''
    $('cloudLink').textContent=link?'Desbloquear y comprobar':action.value==='create'?'Crear y subir copia cifrada':'Vincular y comparar'
    $('cloudCompare').hidden=!review
    auto.checked=!!link?.auto
    token.placeholder=link?.token?'Token guardado · escribe para cambiar':'Token con permiso de Gists'
    $('cloudHelp').textContent=broken?'No se pudo leer la conexión. Puedes desvincularla sin borrar los libros.':
      phrase?'Solo se sincroniza el libro activo. Al cerrar o recargar tendrás que volver a desbloquearlo.':
      'Cada libro usa un Gist secreto. YESS cifra la copia antes de enviarla. El libro local funciona sin conexión.'
  }
  function store(next:Link|undefined){
    if(next)localStorage.setItem(key,JSON.stringify(next))
    else localStorage.removeItem(key)
    link=next
  }
  function cancel(){clearTimeout(timer);timer=0}
  function lock(){
    cancel();auth=phrase=pass.value=repeat.value=token.value=''
    review=undefined;attempt=0
    remember.checked=!!link?.token
  }
  function idle(){
    if(lockedOut)return status('Conexión modificada · Recargar','var(--expense)',true)
    if(temporary())return status('Copia temporal · Sin conexión a Gist')
    if(broken)return status('Revisa la configuración de Gist','var(--expense)',true)
    if(!link)return status('Solo local')
    if(!navigator.onLine)return status('Sin conexión · Datos locales','#d79630')
    if(!phrase)return status(pending()?'Desbloquea Gist · Cambios pendientes':'Gist bloqueado','#d79630',pending())
    if(review)return status('Versiones distintas · Subida en pausa','#d79630',true)
    if(pending())return status('Cambios pendientes','#d79630')
    status('Sincronizado','var(--green)')
  }
  async function latest(stamp:string){
    await flush()
    const row=(await db.list()).find(r=>r.id===db.current.id)
    if(!row||row.stamp!==stamp||db.current.stamp!==stamp||temporary()||lockedOut||
      JSON.stringify(load(key))!==JSON.stringify(link))throw new SyncError('El libro o la conexión cambió. Vuelve a comprobar o recarga la pestaña.')
  }
  function matches(remote:Remote,snapshot:string){
    if(remote.files.length!==1||remote.files[0]!.content!==snapshot)throw new SyncError('Se detectó otro cambio en GitHub. Vuelve a comparar antes de continuar.')
  }
  function done(remote:Remote,stamp:string){
    store({...link!,base:remote.version,stamp,last:Date.now()})
    review=undefined;attempt=0
    idle()
  }
  function schedule(ms:number){
    cancel()
    timer=window.setTimeout(()=>{void run(()=>compare(true),true)},Math.min(ms,2147483647))
  }
  function changed(){
    if(!link||temporary()||lockedOut)return
    if(busy){dirty=true;return}
    if(review){idle();return}
    idle()
    if(phrase&&link.auto&&pending()&&navigator.onLine){attempt=0;schedule(60000)}
  }
  async function run(fn:()=>Promise<void>,retry=false){
    if(busy||temporary()||lockedOut)return
    cancel();busy=true;actions.disabled=true;feedback.textContent=''
    status('Comprobando…','var(--blue)')
    try{
      await flush()
      if(!navigator.onLine)throw new SyncError('Sin conexión. Tus datos siguen en el dispositivo.')
      await fn()
      attempt=0
    }catch(error){
      const err=error instanceof SyncError?error:new SyncError('No se completó la operación. Revisa el almacenamiento y vuelve a comprobar.')
      if(err.status===401&&!lockedOut){
        lock()
        if(link)try{store({...link,token:undefined})}catch{broken=true}
        remember.checked=false
      }
      if(retry&&phrase&&navigator.onLine&&(err.status>=500||err.status===429)&&attempt<retries.length){
        const wait=Math.max(err.wait,retries[attempt++]!)
        status('Reintento '+attempt+'/3 en '+Math.ceil(wait/1000)+' s','#d79630')
        schedule(wait)
      }else status(navigator.onLine?'Revisar sincronización':'Sin conexión · Datos locales','var(--expense)',true)
      feedback.textContent=err.message
    }finally{
      actions.disabled=false;busy=false;draw()
      if(dirty){dirty=false;changed()}
    }
  }
  function versions(r:Review){
    const list=$('cloudVersions')
    list.replaceChildren()
    function card(book:Book,name:string){
      const box=document.createElement('article'),title=document.createElement('strong'),detail=document.createElement('small')
      title.textContent=name
      detail.textContent=book.entries.length+' movimientos · Disponible '+pesos(balances(book).available)+' · Revisión '+book.revision
      box.append(title,detail);list.append(box)
      return box
    }
    card(db.current.data,'Este dispositivo')
    r.books.forEach((b,i)=>{
      const box=card(b,'Gist '+(i+1))
      const file=document.createElement('button'),use=document.createElement('button')
      file.textContent='Descargar JSON sin cifrar'
      file.onclick=()=>download(b,'YESS-remoto-'+(i+1)+'-'+today())
      use.textContent='Usar esta versión en el dispositivo'
      use.onclick=()=>{
        if(!confirm('¿Sustituir el libro local con esta copia? Se descargará un JSON sin cifrar de la versión local anterior.'))return
        void run(async()=>{
          await latest(r.stamp)
          const fresh=await api(auth).read(r.remote.id)
          if(fresh.version!==r.remote.version)throw new SyncError('La versión remota cambió. Vuelve a comparar.')
          await latest(r.stamp)
          download(db.current.data,'YESS-antes-de-restaurar-'+today())
          await db.save(b,'gist')
          if(r.books.length===1)done(fresh,db.current.stamp)
          else store({...link!,base:'',stamp:'',auto:false})
          location.reload()
        })
      }
      box.append(file,use)
    })
  }
  async function send(remote:Remote,stamp:string,data:Book){
    const content=await seal(data,phrase)
    const client=api(auth)
    const fresh=await client.read(remote.id)
    if(fresh.version!==remote.version)throw new SyncError('Gist cambió durante la revisión. Vuelve a comparar.')
    await latest(stamp)
    status('Subiendo copia cifrada…','var(--blue)')
    await client.replace(fresh,content)
    const confirmed=await client.read(remote.id)
    matches(confirmed,content)
    if(lockedOut||JSON.stringify(load(key))!==JSON.stringify(link))throw new SyncError('La conexión cambió en otra pestaña.')
    done(confirmed,stamp)
  }
  async function inspect(remote:Remote,books:Book[],push:boolean){
    const {stamp,data}=db.current
    await latest(stamp)
    review=undefined
    if(books.length===1&&same(data,books[0]!)){done(remote,stamp);return}
    if(books.length===1&&link!.base===remote.version&&pending()){
      if(push)await send(remote,stamp,data)
      else{idle();if(link!.auto)schedule(60000)}
      return
    }
    review={remote,books,stamp}
    versions(review);idle()
  }
  async function compare(push:boolean){
    if(!link||!phrase)return
    const remote=await api(auth).read(link.id)
    const books=await Promise.all(remote.files.map(f=>unseal(f.content,phrase)))
    await inspect(remote,books,push)
  }
  function credentials(){return token.value.trim()||link?.token||''}
  mountTrial(()=>auth||credentials())
  async function connect(){
    const secret=pass.value,access=credentials(),client=api(access)
    const create=!link&&action.value==='create'
    const id=link?.id||input('gistId').value.trim().toLowerCase()
    if(secret.trim().length<12||tokenValid(secret))throw new SyncError('Usa una frase propia de al menos 12 caracteres.')
    if(create&&secret!==repeat.value)throw new SyncError('Las frases no coinciden.')
    if(!create&&!validId(id))throw new SyncError('Revisa el ID del Gist.')
    if(!create)for(const row of await db.list()){
      if(row.id!==db.current.id&&load(prefix+row.id)?.id===id)throw new SyncError('Ese Gist ya pertenece a otro libro de este navegador.')
    }
    const {stamp,data}=db.current
    await client.test()
    const config=link??{id,stamp:'',base:'',last:0,auto:true}
    const savedToken=remember.checked?access:undefined
    if(create){
      const content=await seal(data,secret)
      await latest(stamp)
      const created=await client.create(content)
      // Retain the identifier even if the verification read fails.
      input('gistId').value=created;action.value='link'
      if(lockedOut||JSON.stringify(load(key))!==JSON.stringify(link))throw new SyncError('El vínculo cambió mientras se creaba el Gist. Conserva este ID por separado · '+created)
      try{store({...config,id:created,token:savedToken})}
      catch{throw new SyncError('Gist creado. Copia el ID mostrado antes de cerrar. El navegador no pudo guardar el vínculo.')}
      const remote=await client.read(created)
      matches(remote,content)
      auth=access;phrase=secret
      done(remote,stamp)
    }else{
      const remote=await client.read(id)
      const books=await Promise.all(remote.files.map(f=>unseal(f.content,secret)))
      await latest(stamp)
      store({...config,token:savedToken})
      auth=access;phrase=secret
      await inspect(remote,books,false)
    }
    token.value=pass.value=repeat.value=''
    draw()
  }
  function show(){
    if(temporary()){alert('Vuelve al libro original o guarda la copia como libro nuevo para conectarla.');return}
    if(lockedOut){if(confirm('La conexión cambió en otra pestaña. ¿Recargar para actualizarla?'))location.reload();return}
    dialog.showModal();draw()
  }
  $('syncHub').onclick=$('syncStatus').onclick=$('syncNotice').onclick=show
  action.onchange=draw
  dialog.onclose=()=>{token.value=pass.value=repeat.value=''}
  $('cloudTest').onclick=()=>run(async()=>{feedback.textContent='Conexión verificada · '+await api(credentials()).test();idle()})
  $('cloudLink').onclick=()=>run(connect)
  $('cloudNow').onclick=()=>run(()=>compare(true),true)
  $('cloudPush').onclick=()=>{
    const r=review
    if(!r||!confirm('¿Actualizar Gist con este dispositivo? Se sustituirán las versiones remotas mostradas. Descárgalas primero si quieres conservarlas.'))return
    void run(()=>send(r.remote,r.stamp,db.current.data))
  }
  auto.onchange=()=>{
    if(!link||lockedOut)return
    try{store({...link,auto:auto.checked});cancel();changed()}catch{auto.checked=link.auto;feedback.textContent='No se pudo guardar la preferencia.'}
  }
  $('cloudCopy').onclick=async()=>{
    try{await navigator.clipboard.writeText(input('cloudId').value);feedback.textContent='ID copiado.'}
    catch{input('cloudId').select();feedback.textContent='Copia el ID seleccionado.'}
  }
  $('cloudLock').onclick=()=>{lock();idle();draw();feedback.textContent='Sesión bloqueada.'}
  $('cloudForget').onclick=()=>{
    if(!confirm('¿Borrar el vínculo y el token guardado de este libro? El Gist remoto y los datos locales se conservan.'))return
    try{store(undefined);broken=false;lock();action.value='create';input('gistId').value='';feedback.textContent='Conexión eliminada.';idle();draw()}
    catch{feedback.textContent='No se pudo borrar la conexión.'}
  }
  function resume(){
    if(busy||lockedOut)return
    if(!temporary()&&link&&phrase&&navigator.onLine&&!review)void run(()=>compare(link!.auto),true)
    else idle()
  }
  window.addEventListener('online',resume)
  window.addEventListener('offline',()=>{cancel();idle()})
  window.addEventListener('storage',e=>{
    if(e.key===key||e.key===null){
      lockedOut=true;lock();dialog.close();status('Conexión modificada · Recargar','var(--expense)',true)
    }
  })
  remember.checked=!!link?.token
  idle();draw()
  if(link?.token&&navigator.onLine)void run(async()=>{
    const remote=await api(link!.token!).read(link!.id)
    if(remote.version!==link!.base)status('Hay una versión remota para revisar','#d79630',true)
    else idle()
  })
  return {changed,resume}
}
