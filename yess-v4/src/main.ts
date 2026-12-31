import {affected} from './core/reports'
import {mountLibraryReports} from './modules/reportLibrary'
import {mountHealth} from './modules/health'
import {mountInsights} from './modules/insights'
import {mountLive} from './modules/liveForecast'
import {mountPeriods} from './modules/periods'
import {losses} from './core/funding'
import {automatic} from './core/renewals'
import {setupPwa} from './services/pwa'
import {compatible,matchesOwner} from './core/custody'
import {confirmCustody} from './components/custody'
import {mountAdjustments} from './modules/adjustments'
import {mountMovementSheet} from './modules/movementSheet'
import {mountCapture} from './components/capture'
import {mountOverview} from './modules/overview'
import {mountJournal} from './modules/journal'
import {mountDiagnostics} from './modules/diagnostics'
import {mountShell} from './modules/shell'
import {mountTemplates} from './modules/templates'
import {mountHabits} from './modules/habits'
import {mountTags} from './modules/tags'
import {matchesTags} from './core/tags'
import {hiddenMovements} from './core/catalog'
import {mountSplit} from './modules/split'
import {myFee} from './core/split'
import {mountAgreement} from './modules/thirdParty'
import {mountCards} from './modules/cards'
import {mountProjection} from './modules/projection'
import {mountReports} from './modules/statistics'
import {mountCalendar} from './modules/calendar'
import {mountWorth} from './modules/netWorth'
import {mountSavings} from './modules/goals'
import {mountBudgets} from './modules/budgets'
import {mountServices} from './modules/subscriptions'
import {mountLoans} from './modules/loans'
import {economicKind,spending} from './core/loans'
import {movement,byDay,monthName} from './components/movement'
import {mountPicker} from './components/picker'
import {directory,options} from './modules/directory'
import {$,input,pesos} from './components/ui'
import './styles/base.css'
import './styles/preferences.css'
import {initPreferences} from './components/preferences'
import {PanelLeft,CalendarDays,ChartColumn,CreditCard,Target,Repeat,TrendingUp,createIcons, Eye,EyeOff,LayoutDashboard,HandCoins,Mail,Grid2x2,Settings,Layers,FileSearch,Plus,ArrowRightLeft,Wallet,Star,ChevronRight,Sun,Moon,Keyboard,Delete} from 'lucide'
import {own,balances,validate,find,path,enabled,kinds,amount,update,today,type Book,type Entry,type Kind,type Account} from './core/ledger'
import {library,type Library} from './services/books'
import {mountExports} from './modules/exportPanel'
import {mountPrivacy} from './modules/privacy'
import {mountCloud} from './modules/cloud'
import {mountBooks} from './modules/books'
import {download} from './modules/reader'
import {mountReader} from './modules/reader'

const editor=$<HTMLDialogElement>('editor')
const icons=()=>createIcons({icons:{PanelLeft,CalendarDays,ChartColumn,CreditCard,Target,Repeat,TrendingUp,Eye,EyeOff,LayoutDashboard,HandCoins,Mail,Grid2x2,Settings,Layers,FileSearch,Plus,ArrowRightLeft,Wallet,Star,ChevronRight,Sun,Moon,Keyboard,Delete}})
let pageSize=100
let book:Book, editing:string|undefined, kind:Kind, timer:number
function message(text:string){
  clearTimeout(timer)
  $('message').textContent=text
  $('message').hidden=false
  timer=window.setTimeout(()=>$('message').hidden=true,3500)
}
let db:Library,heading:()=>void,cloud:ReturnType<typeof mountCloud>|undefined
let queue=Promise.resolve(),pending=0,failed=false
const failure=$<HTMLDialogElement>('saveFailure')
failure.oncancel=e=>e.preventDefault()
$('rescue').onclick=()=>download(unsaved,'YESS-recuperacion-'+today())
$('restart').onclick=()=>{if(confirm('¿Recargar y descartar los cambios sin guardar de esta pestaña?')){failed=false;location.reload()}}
let unsaved:Book
window.addEventListener('beforeunload',event=>{
  if(pending||failed){event.preventDefault();event.returnValue=true}
})
function persist(next:Book,reverses?:number){
  if(failed)throw Error('Hay cambios pendientes de recuperar.')
  pending++
  unsaved=next
  $('saveStatus').textContent='Guardando…'
  queue=(async()=>{
    try{
      await db.save(next,reverses?'undo':'local',reverses)
    }catch(error){
      failed=true
      $('reason').textContent=error instanceof DOMException?'El navegador rechazó el guardado. Comprueba el espacio disponible.':(error as Error).message
      if(!failure.open)failure.showModal()
    }finally{
      pending--
      if(!pending){
        $('saveStatus').textContent=failed?'Sin guardar':'Guardado en este navegador'
        if(!failed){diagnostics.refresh();cloud?.changed()}
      }
    }
  })()
}
async function flush(){
  await queue
  if(failed)throw Error('No se guardaron los cambios.')
}
function commit(next:Book,reverses?:number){
  validate(next)
  const closed=affected(book,next)
  if(closed.length&&!confirm("El cambio afecta cierres guardados de "+[...new Set(closed)].join(", ")+". Se conservarán los originales y se marcarán los cambios. ¿Continuar?"))throw Error("Cambio cancelado.")
  const impacted=losses(book,next)
  if(impacted.length&&!confirm('Este cambio reduce tu ahorro.\n'+impacted.map(x=>x.name+' · −'+pesos(x.loss)).join('\n')+'\n¿Guardar de todos modos?'))throw Error('Cancelado. Tus saldos se conservaron.')
  if(reader.temporary())reader.changed()
  else persist(next,reverses)
  diagnostics.changed(book,next)
  book=next
  render()
}
function render(){
  diagnostics.refresh()
  drawTemplates()
  draw()
  loans.draw()
  services.draw()
  budgets.draw()
  savings.draw()
  worth.draw()
  agenda.draw()
  recurrent.draw()
  credit.draw()
  $('today').textContent=new Date().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})
  const net=(k:Kind)=>book.entries.filter(e=>economicKind(e)===k && e.date===today() && (!e.account||!find(book,e.account).owner)).reduce((sum,e)=>sum+spending(e),0)
  const fees=book.entries.reduce((n,e)=>n+(e.terms?.from===today()?myFee(e):0),0)
  $('stats').innerHTML='<span>Ingresos hoy<strong>'+pesos(net('Ingreso'))+'</strong></span><span>Gastos hoy<strong>'+pesos(net('Gasto')+fees)+'</strong></span>'
  tags.sync()
  renderActivity()
  overview()
  healthMini()
  icons()
}
function renderActivity(){
  const grouped=$('home').classList.contains('moving')
  const month=$<HTMLSelectElement>('activityMonth')
  const hidden=hiddenMovements(book),onlyHidden=input('filter').value==='Ocultos'
  const owner=$<HTMLSelectElement>('activityOwner'),prior=owner.value
  const held=new Set(book.items.map(a=>a.owner).filter(Boolean))
  const people=book.items.filter(a=>held.has(a.id))
  owner.hidden=!people.length
  owner.replaceChildren(new Option('Todos los saldos',''),new Option('Propios','own'),new Option('Ajenos','other'),
    ...people.map(a=>new Option(a.emoji+' '+a.name,'p:'+a.id)))
  if(people.length&&Array.from(owner.options).some(o=>o.value===prior))owner.value=prior
  const filtered=book.entries.filter(e=>hidden(e)===onlyHidden&&matchesTags(e,input('activityTag').value)).filter(e=>!e.loan?.opening?.purchase).filter(e=>matchesOwner(book,e,owner.value)).filter(e=>onlyHidden||!input('filter').value||(e.adjustment?'Ajustes':e.loan?'Financiamiento':e.kind)===input('filter').value).sort((a,b)=>b.date.localeCompare(a.date))
  if(grouped){
    const last=month.value
    const months=[...new Set(filtered.map(e=>e.date.slice(0,7)))]
    month.replaceChildren(new Option('Todos los meses',''),...months.map(m=>new Option(monthName(m),m)))
    if(months.includes(last))month.value=last
  }
  const list=grouped&&month.value?filtered.filter(e=>e.date.startsWith(month.value)):filtered
  $('moreActivity').hidden=list.length<=pageSize
  const rows=list.slice(0,pageSize)
  const html=grouped?byDay(book,rows,today()):rows.map(e=>movement(book,e)).join('')
  $('activity').innerHTML=html||'<div class="empty"><i data-lucide="wallet"></i><strong>'+(book.entries.length?'Sin coincidencias':'Aún no hay movimientos')+'</strong>'+(book.entries.length?'Prueba con otro filtro.':'Usa un acceso rápido para empezar.')+'</div>'
  $('activity').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{const e=list[i]!
    if(tags.intercept(e))return
    if(!grouped&&(e.parts||e.claim||e.loan||e.renewal||e.review))openEntry(e.kind,e)
    else sheet(e)})
}
function targets(to?:string){
  const origin=find(book,input('account').value)
  const choices=book.items.filter(a=>a.type==='account'&&enabled(book,a)&&compatible(origin,a))
  const previous=choices.find(a=>a.id===(to??input('to').value))
  const same=choices.find(a=>a.owner===origin.owner)
  options(book,choices,'to',previous&&(to||previous.owner===origin.owner)?previous.id:same?.id)
  $('who').hidden=kind==='Transferencia'||!!origin.owner
  credit.sync(kind)
  agreement.sync(kind,editing)
  split.sync(kind,editing)
  $('from').firstChild!.textContent=kind==='Transferencia'?'Origen':'Cuenta'
}
$('account').onchange=()=>{targets();syncPicker()}
function setKind(k:Kind){
  const cats=book.items.filter(a=>a.type==='category'&&enabled(book,a)&&(a.scope==='Ambos'||a.scope===k))
  options(book,cats,'category')

  kind=k
  $('extraIncomeRow').hidden=k!=='Ingreso'
  targets()
  $('target').hidden=k!=='Transferencia'
  $('cat').hidden=k==='Transferencia'||split.active()
  syncPicker()
  $('types').querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el.textContent===k)))
}
function openEntry(k:Kind,e?:Entry,preset='',cardId?:string){
  if(e?.loan?.shares)return sheet(e)
  if(e?.parts)return split.show(e)
  if(e?.review&&!confirm('Este apunte requiere conciliación. Al guardar se clasificará como movimiento ordinario. ¿Continuar?'))return
  if(e?.renewal)return services.show(e.renewal.period.slice(0,7),e.renewal.service)
  if(e?.claim)return loans.show(e.claim.id)
  if(e?.loan)return loans.show(e.loan.id)
  $('undoCapture')?.remove()
  if($('message').querySelector('button'))$('message').replaceChildren()
  $('message').hidden=true
  capture.reset()
  smart.reset(!e&&!preset&&!cardId)
  split.reset()
  agreement.reset()
  credit.prepare(e)
  input("extraIncome").checked=!!e?.extraordinary
  $('entryLoans').hidden=!!e||!!cardId
  tags.prepare(e)
  editing=e?.id
  $('caption').textContent=e?'Editar movimiento':!cardId?'Nuevo movimiento':k==='Ingreso'?'Abono a la tarjeta':k==='Gasto'?'Compra con tarjeta':'Pagar tarjeta'
  $('remove').hidden=!e
  $('error').textContent=''
  const acc=book.items.filter(a=>a.type==='account' && enabled(book,a))
  if(e && [e.account,e.to,e.person,e.to?undefined:e.category].some(id=>id&&!enabled(book,find(book,id)))){message('Reactiva los registros archivados para editar.');return}
  options(book,acc,'account',e?.account??(cardId&&k!=='Transferencia'?cardId:book.primary))
  options(book,book.items.filter(a=>a.type==='person'&&enabled(book,a)),'person')
  $<HTMLSelectElement>('person').add(new Option('Sin persona',''),0)
  input('person').value=e?.person??''
  setKind(k)
  targets(e?.to??(k==='Transferencia'?cardId:undefined)??(book.primary==='Efectivo'?'Metro':'Efectivo'))
  input('date').value=e?.date??today()
  input('entryTime').value=e?.time??''
  const desired=e&&!e.to?e.category:book.items.find(x=>x.type==='category'&&enabled(book,x)&&x.name===(preset&&!cardId?'Transporte':'Otro')&&(x.scope==='Ambos'||x.scope===k))?.id||''
  if(k!=='Transferencia' && Array.from($<HTMLSelectElement>('category').options).some(o=>o.value===desired))input('category').value=desired
  input('title').value=e?.title??''
  input('note').value=e?.note??''
  $<HTMLDetailsElement>('details').open=!!(e?.note||e?.tagIds?.length)
  input('amount').value=e?(e.cents/100).toFixed(2):preset
  syncPicker()
  credit.sync(kind)
  prepareInput()
  editor.showModal()
  editor.querySelector('.fields')!.scrollTop=0
  input('amount').focus()
  if(!input('amount').readOnly)input('amount').select()
}
function fail(e:unknown){
  $('error').textContent=e instanceof DOMException?'No se pudo guardar en este navegador.':e instanceof Error?e.message:'Error al guardar.'
}
$('entry').onsubmit=ev=>{
  ev.preventDefault()
  try{
    capture.normalize()
    const id=editing??crypto.randomUUID()
    const row:Entry={id,kind,date:input('date').value,cents:amount(input('amount').value),account:input('account').value as Account,
      category:kind==='Transferencia'?kind:input('category').value,title:input('title').value.trim(),note:input('note').value.trim()}
    if(kind==='Ingreso'&&input('extraIncome').checked)row.extraordinary=true
    const original=editing&&book.entries.find(x=>x.id===editing)
    if(original&&original.batch){row.batch=original.batch;row.batchName=original.batchName}
    if(input('entryTime').value)row.time=input('entryTime').value
    if(kind==='Transferencia')row.to=input('to').value as Account
    if(!row.to && !$('who').hidden && input('person').value)row.person=input('person').value
    if(!row.category)throw Error('Agrega una categoría compatible.')
    if(kind==='Transferencia'&&!row.to)throw Error('Elige otra cuenta compatible para esta transferencia.')
    if(!editing&&row.to&&find(book,row.to).envelope&&own(find(book,row.account))&&!find(book,row.account).reserved&&
      row.cents>balances(book).balance[row.account]!)throw Error('Saldo insuficiente en el origen. Elige otra cuenta o reduce el importe.')
    tags.apply(row)
    credit.apply(row)
    const next=split.active()?split.save(row):agreement.save(row)
    if(!credit.accept(next,row)||!confirmCustody(book,next,row))return
    const before=book,isNew=!editing
    commit(next)
    capture.finish()
    if(reader.temporary())message('Movimiento añadido a la copia temporal')
    else void queue.then(()=>{
      if(failed||book!==next)return
      message('Movimiento guardado')
      if(!isNew)return
      const undo=document.createElement('button')
      undo.type='button'
      undo.textContent='Deshacer'
      const seq=db.current.seq
      undo.onclick=()=>{
        if(book===next&&seq===db.current.seq){
          commit({...before,revision:next.revision+1},seq)
          message('Movimiento deshecho')
        }else message('El libro cambió. Consulta el historial.')
        $('undoCapture')?.remove()
      }
      let box=$('message')
      if(editor.open){
        box.hidden=true
        $('undoCapture')?.remove()
        box=document.createElement('div')
        box.id='undoCapture'
        box.textContent='Movimiento guardado'
        $('entry').append(box)
      }
      box.append(undo)
      clearTimeout(timer)
      timer=window.setTimeout(()=>{if(box.id==='undoCapture')box.remove();else box.hidden=true},6500)
    })
  }catch(e){fail(e)}
}
$('remove').onclick=()=>{
  if(editing && confirm('¿Eliminar la operación completa y revertir su efecto en las cuentas?')){
    try{const next=update(book,editing);if(!confirmCustody(book,next))return;commit(next);editor.close();message('Movimiento eliminado')}catch(e){fail(e)}
  }
}
$('types').innerHTML=kinds.map(k=>'<button type="button">'+k+'</button>').join('')
$('types').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{smart.undo();setKind(kinds[i]!);smart.draw()})

$('transfer').onclick=()=>openEntry('Transferencia')
$('new').onclick=()=>capture.launch()
$('activityOwner').onchange=$('activityMonth').onchange=$('filter').onchange=()=>{pageSize=100;render()}
$('moreActivity').onclick=()=>{pageSize+=100;render()}
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(el=>el.onclick=()=>el.closest('dialog')?.close())
const syncPicker=mountPicker(()=>book,commit,()=>({kind,previous:editing?book.entries.find(e=>e.id===editing):undefined}))
const smart=mountHabits(()=>book,()=>kind,syncPicker,()=>scope(),()=>tags.current(),ids=>tags.prepare({tagIds:ids} as Entry))
const agreement=mountAgreement(()=>book)
const credit=mountCards(()=>book,commit,openEntry)
for(const id of ['drawCost','purchaseMode','termMonths','termTotal','amount','date','to'])$(id).addEventListener('input',()=>credit.sync(kind))
$('to').onchange=()=>credit.sync(kind)
const loans=mountLoans(()=>book,commit,syncPicker,message)
const localRule=(id:string)=>'yess.renewals.'+db.current.id+'.'+id
const authorized=(id:string)=>localStorage.getItem(localRule(id))==='1'
function runRenewals(){
  if(!db||failed||reader.temporary())return
  try{
    const result=automatic(book,authorized)
    if(result.count)commit(result.book)
    if(result.count||result.review)message('Renovaciones · '+result.count+' registradas · '+result.review+' por revisar')
  }catch{message('Revisa las renovaciones pendientes en Suscripciones.')}
}
const services=mountServices(()=>book,commit,syncPicker,loans.show,id=>{
  if(reader.temporary())throw Error('Activa el libro antes de habilitar el registro automático.')
  localStorage.setItem(localRule(id),'1')
},runRenewals,authorized)
function pocketEntry(from:string,to?:string,preset?:string){
  openEntry(to?'Transferencia':'Gasto',undefined,preset)
  smart.reset(false)
  input('account').value=from
  targets(to)
  syncPicker()
}
const budgets=mountBudgets(()=>book,commit,pocketEntry)
mountAdjustments(()=>book,commit,message)
const worth=mountWorth(()=>book,commit,loans.show)
const savings=mountSavings(()=>book,commit,pocketEntry,(what,g,cents)=>{
  const preset=cents>0?(cents/100).toFixed(2):''
  if(what==='loan'){
    loans.loanForm()
    input('loanType').value='Compra financiada'
    input('loanType').dispatchEvent(new Event('change'))
    input('concept').value=g.name.slice(0,60)
    input('principal').value=preset
    return $<HTMLDialogElement>('loanDialog')
  }
  const a=what==='card'?book.items.find(i=>i.card?.status==='Activa'&&enabled(book,i)):g.account&&find(book,g.account)
  if(what==='card'&&!a)throw Error('Primero configura una tarjeta activa en Deudas.')
  openEntry('Gasto',undefined,'',a&&a.card?a.id:undefined)
  input('amount').value=preset
  smart.reset(false)
  if(a&&enabled(book,a)){input('account').value=a.id;targets();syncPicker()}
  input('title').value=g.name
  return editor
},()=>'yess.sim11.'+scope()+(reader.temporary()?'import':'demo'))
mountLive(()=>book)
const recurrent=mountPeriods(()=>book,commit,()=>db.current.id,()=>reader.temporary(),message)
const agenda=mountCalendar(()=>book,e=>{
  if(e.source==='card')credit.show(e.id)
  else if(e.source==='loan')loans.show(e.id)
  else if(e.source==='service')services.show(e.date.slice(0,7),e.id)
  else savings.show(e.id)
},{
  commit,
  entry:(kind,date,row)=>{
    openEntry(kind,row)
    if(!row){input('date').value=date;$<HTMLDetailsElement>('details').open=true;credit.sync(kind)}
  },
  loan:(date,e)=>{
    if(e)loans.pay(e,false)
    else loans.loanForm()
    const field=input(e?'payDate':'origin')
    field.value=date
    field.dispatchEvent(new Event('input',{bubbles:true}))
  },
  service:services.confirmDate,period:recurrent.open
})
const split=mountSplit(()=>book,commit,loans.show,syncPicker,credit.accept)
$('divide').onchange=()=>{agreement.sync(kind,editing);split.sync(kind,editing)}
for(const id of ['divide','forSomeone'])$(id).addEventListener('change',()=>{if(input(id).checked)smart.reset(false)})
const prepareInput=initPreferences()
const reader=mountReader(()=>book,next=>{
  if(pending||failed)throw Error("Espera a que termine el guardado.")
  const previous=book
  try{
    book=next??db.current.data
    pageSize=100
    for(const id of ['account','to','category','person','loanAccount','serviceAccount','serviceCategory'])$(id).replaceChildren()
    tags.reset()
    input('filter').value=''
    input('activityOwner').value=''
    route('balance');render()
  }catch(err){book=previous;render();throw err}
},()=>{diagnostics.reset();heading();exportsPanel.refresh();cloud?.resume()},()=>exportsPanel.backup())
const diagnostics=mountDiagnostics(()=>book,commit,()=>db.current,reader.temporary,flush)
const exportsPanel=mountExports(()=>book,()=>db.current,reader.temporary,reader.saved)
const tags=mountTags(()=>book,commit,()=>{pageSize=100;render()})
const scope=()=>reader.temporary()?'temporary.':db.current.id==='legacy'?'':db.current.id+'.'
const capture=mountCapture(()=>kind,k=>openEntry(k),scope,tags.current,ids=>{
  tags.prepare({tagIds:ids.filter(id=>book.tags?.some(t=>t.id===id))} as Entry)
},syncPicker,smart.matches)
mountReports(()=>book,scope,commit)
mountInsights(()=>book,scope,commit)
const healthMini=mountHealth(()=>book,scope,commit)
mountLibraryReports(()=>book,scope,commit,()=>exportsPanel.backup())
mountProjection(()=>book,reader.temporary,scope)
const draw=directory(()=>book,commit,render,message,e=>openEntry(e.kind,e),credit.show)
const overview=mountOverview(()=>book)
const route=mountShell(()=>book,commit,render,()=>{renderActivity();icons()})
function prefill(e:Entry){
  openEntry(e.kind,undefined,e.cents?String(e.cents/100):'')
  smart.reset(false)
  input('account').value=e.account
  targets(e.to)
  if(!e.to)input('category').value=e.category
  input('person').value=e.person??''
  input('title').value=e.title
  input('note').value=e.note
  $<HTMLDetailsElement>('details').open=!!(e.note||e.tagIds?.length)
  tags.prepare(e)
  syncPicker()
  credit.sync(kind)
}
const drawTemplates=mountTemplates(()=>book,commit,prefill,message,smart.memory)
$('loans').addEventListener('multi-sheet',ev=>{
  const row=book.entries.find(x=>x.id===(ev as CustomEvent).detail)
  if(row)sheet(row)
})
const sheet=mountMovementSheet(()=>book,commit,e=>openEntry(e.kind,e),e=>{
  prefill(e)
  $('caption').textContent='Duplicar movimiento'
  if(e.cardAction){
    input('cardAction').value=e.cardAction
    credit.sync(kind)
  }
  if(e.terms){
    credit.prepare(e,true)
    credit.sync(kind)
  }
},message)
async function start(){
  try{
    mountPrivacy(render)
    db=await library()
    book=db.current.data
    heading=mountBooks(db,flush,reader.temporary,()=>book,reader.saved,exportsPanel.refresh)
    mountJournal(db,()=>book,commit,flush,reader.temporary)
    exportsPanel.start()
    cloud=mountCloud(db,flush,reader.temporary)
    route(['/movimientos','/movimientos/'].includes(location.pathname)?'moves':'balance')
    render()
    $('saveStatus').textContent='Guardado en este navegador'
    runRenewals()
    recurrent.automatic()
  }catch(error){
    const main=document.querySelector('main')!
    document.querySelector('header')!.hidden=true
    main.textContent='No se pudo abrir el libro local. Comprueba que el navegador permite IndexedDB y almacenamiento local. Los datos anteriores se conservan. '+(error as Error).message
    const retry=document.createElement('button')
    retry.textContent='Reintentar'
    retry.onclick=()=>location.reload()
    main.append(retry)
  }finally{document.body.inert=false}
}
void start()

setupPwa()
