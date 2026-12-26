import {mountFundsExample} from './modules/funds-example'
import {$,input,pesos,safe} from './components/ui'
import './styles/base.css'
import './styles/preferences.css'
import {initPreferences} from './components/preferences'
import {createIcons, Layers,FileSearch,Plus,ArrowDownLeft,ArrowUpRight,ArrowRightLeft,TrainFront,Wallet,Star,ChevronRight,Sun,Moon,Keyboard,Delete} from 'lucide'
import {accounts,kinds,amount,balances,update,today,type Book,type Entry,type Kind,type Account} from './core/ledger'
import {read,write} from './services/local'
import {mountReader} from './modules/reader'

const editor=$<HTMLDialogElement>('editor')
const icons=()=>createIcons({icons:{Layers,FileSearch,Plus,ArrowDownLeft,ArrowUpRight,ArrowRightLeft,TrainFront,Wallet,Star,ChevronRight,Sun,Moon,Keyboard,Delete}})
const day=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'})
let book:Book, editing:string|undefined, kind:Kind, timer:number
function message(text:string){
  clearTimeout(timer)
  $('message').textContent=text
  $('message').hidden=false
  timer=window.setTimeout(()=>$('message').hidden=true,3500)
}
function commit(next:Book){
  write(localStorage,book,next)
  book=next
  render()
}
function render(){
  const {balance,total}=balances(book)
  $('total').textContent=pesos(total)
  $('today').textContent=new Date().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})
  const net=(k:Kind)=>book.entries.filter(e=>e.kind===k && e.date===today()).reduce((sum,e)=>sum+e.cents,0)
  $('stats').innerHTML='<span>Entradas hoy<strong>'+pesos(net('Ingreso'))+'</strong></span><span>Gastos hoy<strong>'+pesos(net('Gasto'))+'</strong></span>'
  $('accounts').innerHTML=accounts.map(a=>'<button aria-pressed="'+(a===book.primary)+'" aria-label="Cuenta principal '+a+'" class="row"><i data-lucide="star"></i>'+a+'<strong class="'+(balance[a]<0?'negative':'')+'">'+pesos(balance[a])+'</strong></button>').join('')
  $('accounts').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{
    try{commit({...book,primary:accounts[i]!,revision:book.revision+1});message('Cuenta principal actualizada')}
    catch{message('No se guardó. Revisa el almacenamiento o recarga.')}
  })
  const list=book.entries.filter(e=>!input('filter').value||e.kind===input('filter').value).sort((a,b)=>b.date.localeCompare(a.date))
  $('activity').innerHTML=list.map(e=>{
    const [icon,sign]=e.kind==='Ingreso'?['arrow-down-left','+']:e.to?['arrow-right-left','']:['arrow-up-right','−']
    return '<button class="row"><b><i data-lucide="'+icon+'"></i></b><span>'+safe(e.title||e.category)+'<em>'+e.account+(e.to?' → '+e.to:'')+' · '+day(e.date)+'</em></span><strong class="'+(sign==='+'?'green':'')+'">'+sign+pesos(e.cents)+'</strong><i data-lucide="chevron-right"></i></button>'
  }).join('')||'<div class="empty"><i data-lucide="wallet"></i><strong>'+(book.entries.length?'Sin coincidencias':'Aún no hay movimientos')+'</strong>'+(book.entries.length?'Prueba con otro filtro.':'Usa un acceso rápido para empezar.')+'</div>'
  $('activity').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>openEntry(list[i]!.kind,list[i]))
  icons()
}
function setKind(k:Kind){
  kind=k
  $('target').hidden=k!=='Transferencia'
  $('cat').hidden=k==='Transferencia'
  $('types').querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el.textContent===k)))
}
function openEntry(k:Kind,e?:Entry,preset=''){
  editing=e?.id
  $('caption').textContent=e?'Editar movimiento':'Nuevo movimiento'
  $('remove').hidden=!e
  $('error').textContent=''
  input('account').value=e?.account??book.primary
  input('to').value=e?.to??accounts.find(a=>a!==book.primary)!
  input('date').value=e?.date??today()
  input('category').value=e && !e.to?e.category:preset?'Transporte':'Otro'
  input('title').value=e?.title??''
  input('note').value=e?.note??''
  $<HTMLDetailsElement>('details').open=!!(e?.note||e?.title)
  input('amount').value=e?(e.cents/100).toFixed(2):preset
  setKind(k)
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
    const id=editing??crypto.randomUUID()
    const row:Entry={id,kind,date:input('date').value,cents:amount(input('amount').value),account:input('account').value as Account,
      category:kind==='Transferencia'?kind:input('category').value,title:input('title').value.trim(),note:input('note').value.trim()}
    if(kind==='Transferencia')row.to=input('to').value as Account
    commit(update(book,id,row))
    editor.close()
    message('Movimiento guardado')
  }catch(e){fail(e)}
}
$('remove').onclick=()=>{
  if(editing && confirm('¿Eliminar la operación completa y revertir su efecto en las cuentas?')){
    try{commit(update(book,editing));editor.close();message('Movimiento eliminado')}catch(e){fail(e)}
  }
}
$('types').innerHTML=kinds.map(k=>'<button type="button">'+k+'</button>').join('')
$('types').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>setKind(kinds[i]!))
for(const key of ['account','to'])$(key).innerHTML=accounts.map(a=>'<option>'+a+'</option>').join('')
$('income').onclick=()=>openEntry('Ingreso',undefined,'50')
$('expense').onclick=()=>openEntry('Gasto',undefined,'10')
$('transfer').onclick=()=>openEntry('Transferencia')
$('new').onclick=()=>openEntry('Gasto')
$('filter').onchange=render
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(el=>el.onclick=()=>el.closest('dialog')?.close())
const prepareInput=initPreferences()
mountReader()
mountFundsExample()
try{book=read(localStorage);render()}catch{
  document.querySelector('main')!.textContent='No se pudo abrir el libro de prueba. Verifica el almacenamiento local. La copia original sigue intacta.'
}
