import {$,input,pesos,safe} from '../components/ui'
import {amount,balances,enabled,find,own,path,type Book} from '../core/ledger'
import {distributeSavings,pool,sources,type Source} from '../core/funding'
import {active,type SavingGoal} from '../core/goals'
import type {Form} from './repartition'
import './funding.css'

const choices=(b:Book)=>b.items.filter(a=>a.type==='account'&&own(a)&&enabled(b,a))
const raw=(n:number)=>(n/100).toFixed(2)
export const fundingFields='<div id="goalSources"></div><div id="sourceTools"><button type="button" id="moreSource">+ Otra cuenta</button><select aria-label="Añadir integrantes de un sobre" id="sourceBag"><option value="">+ Desde un sobre</option></select><small>Los sobres añaden sus apartados actuales. Define el monto o porcentaje de cada uno.</small></div>'
export function setupSources(b:Book,g:SavingGoal|undefined,first:HTMLSelectElement){
  const list=$('goalSources'),tools=$('sourceTools'),bag=$<HTMLSelectElement>('sourceBag')
  const options=choices(b),bal=balances(b).balance
  const others={...b,goals:b.goals?.filter(x=>x.id!==g?.id)}
  const old=g?sources(g):[]
  for(const a of options)if(a.envelope&&!Array.from(bag.options).some(x=>x.value===a.envelope))bag.add(new Option('Sobre · '+a.envelope,a.envelope))
  bag.hidden=bag.options.length===1
  tools.hidden=!!g?.history?.length
  function add(s?:Source,primary=false){
    const row=document.createElement('div')
    row.className='sourceLine'
    row.innerHTML=(primary?'':'<select aria-label="Otra cuenta"></select>')+
      '<div><select aria-label="Asignación"><option value="fixed">Monto fijo</option><option value="percent">% del saldo</option></select>'+
      '<input aria-label="Cantidad asignada" placeholder="0.00" inputmode="decimal">'+
      (primary?'':'<button type="button" aria-label="Quitar fuente">×</button>')+'</div><small></small>'
    const acc=primary?first:row.querySelector('select')!
    if(!primary){
      for(const a of options)acc.add(new Option(path(b,a),a.id))
      if(s&&!options.some(a=>a.id===s.account))acc.add(new Option(path(b,find(b,s.account)),s.account))
      if(s)acc.value=s.account
      row.querySelector('button')!.onclick=()=>row.remove()
    }
    const mode=row.querySelector(':scope > div > select') as HTMLSelectElement,value=row.querySelector('input')!
    mode.value=s?.mode??'fixed'
    value.value=s?raw(s.value):''
    function preview(){
      row.hidden=!acc.value
      if(!acc.value)return
      const id=acc.value,n=bal[id]!,free=pool(others,id,n).free
      let msg='Saldo '+pesos(n)+' · Sin asignar a otras metas '+pesos(free)
      try{
        const v=amount(value.value),cost=mode.value==='percent'?Number(BigInt(Math.max(0,n))*BigInt(v)/10000n):v
        msg+=cost>free?' · Excede lo libre':' · Para esta meta '+pesos(cost)
      }catch{}
      row.querySelector('small')!.textContent=msg
    }
    acc.addEventListener('change',()=>{
      value.value=''
      if(primary&&!first.value)while(list.children.length>1)list.lastElementChild!.remove()
      preview()
    })
    value.oninput=preview
    mode.onchange=()=>{value.value='';preview()}
    list.append(row)
    preview()
  }
  add(old[0],true)
  old.slice(1).forEach(s=>add(s))
  const ids=()=>[first.value,...Array.from(list.querySelectorAll<HTMLSelectElement>('.sourceLine>select'),x=>x.value)]
  function append(id:string){
    if(!first.value){first.value=id;first.dispatchEvent(new Event('change'))}
    else if(!ids().includes(id))add({account:id,mode:'fixed',value:0})
  }
  $('moreSource').onclick=()=>{
    const a=options.find(x=>!ids().includes(x.id))
    if(a)append(a.id)
  }
  bag.onchange=()=>{
    if(bag.value)options.filter(x=>x.envelope===bag.value).forEach(x=>append(x.id))
    bag.value=''
  }
  return ()=>{
    if(!first.value)return undefined
    return Array.from(list.children,(row,i):Source=>({
      account:ids()[i]!,mode:(row.querySelector(':scope > div > select') as HTMLSelectElement).value as Source['mode'],
      value:amount(row.querySelector('input')!.value)
    }))
  }
}
export function fundingDetail(b:Book,g:SavingGoal){
  if(!g.account||!active(g))return ''
  return sources(g).map(s=>{
    const assigned=pool(b,s.account).shares.get(g.id)??0
    return '<em>'+safe(path(b,find(b,s.account)))+' · '+pesos(assigned)+' de '+(s.mode==='fixed'?pesos(s.value):raw(s.value)+' % del saldo')+'</em>'
  }).join('')
}
export function savingsForm(b:Book,form:Form,commit:(b:Book)=>void,limit?:number){
  const rows=choices(b),bal=balances(b).balance
  form('Asignar ahorro',(limit?'<p>La diferencia de '+pesos(limit)+' es una estimación. Elige la cuenta donde conservas ese dinero y revisa el importe antes de guardar.</p>':'')+'<p class="help">Elige dinero que ya tienes. Asignarlo deja tus saldos y movimientos intactos. Sin asignar solo descuenta metas activas y puede incluir dinero destinado a otros pagos.</p>'+
    '<label>Cuenta o apartado<select id="fundFrom"></select></label><strong id="fundFree"></strong>'+
    '<label>Cuánto asignar · MXN<input id="fundAmount" inputmode="decimal"></label>'+
    '<label>Distribución<select id="fundMode"><option value="weighted">Por prioridad · 3 / 2 / 1</option><option value="first">Completar la primera antes de seguir</option></select></label>'+
    '<div id="fundPreview" class="loanBox" aria-live="polite"></div>'+
    '<p class="help">Alta recibe tres partes, Media dos y Baja una, hasta cubrir cada objetivo. Se excluyen metas con aportaciones manuales, seguimiento exclusivo por reparto o un porcentaje de esta misma cuenta.</p>',()=>commit(compute().next))
  const from=$<HTMLSelectElement>('fundFrom'),value=input('fundAmount')
  for(const a of rows)from.add(new Option(path(b,a)+' · '+pesos(pool(b,a.id,bal[a.id]!).free),a.id))
  const compute=()=>distributeSavings(b,from.value,amount(value.value),input('fundMode').value==='first')
  function show(){
    const preview=$('fundPreview')
    try{
      const {lines,left}=compute()
      preview.innerHTML=lines.map(x=>'<div class="loanLine"><span>'+safe(x.g.name)+'</span><strong>'+pesos(x.amount)+'</strong></div>').join('')+
        '<small>Quedarán sin asignar '+pesos(pool(b,from.value).free-amount(value.value)+left)+'</small>'
    }catch(e){preview.textContent=(e as Error).message}
  }
  function change(){
    const free=pool(b,from.value).free
    $('fundFree').textContent='Sin asignar a metas · '+pesos(free)
    value.value=raw(Math.min(free,limit??free))
    show()
  }
  from.onchange=change
  value.oninput=$('fundMode').onchange=show
  change()
}
