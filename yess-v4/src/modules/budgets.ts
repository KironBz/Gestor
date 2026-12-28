import {$,input,pesos,safe} from '../components/ui'
import {balances,enabled,own,path,type Book,type Item} from '../core/ledger'
import {groupAccounts,pockets} from '../core/budgets'
import {mountRounds} from './rounds'
import './budgets.css'

const places=(b:Book)=>b.items.filter(x=>x.type==='account'&&own(x)&&!x.reserved&&enabled(b,x))
export function mountBudgets(get:()=>Book,commit:(b:Book)=>void,entry:(from:string,to?:string,preset?:string)=>void){
  const panel=$<HTMLDialogElement>('budgets'),dialog=$<HTMLDialogElement>('budgetDialog')
  const rounds=mountRounds(get,commit,form)
  $('budgetHome').onclick=()=>{
    rounds.reset()
    if(!panel.open){if(panel.parentElement?.id==='screenSlot')panel.show();else panel.showModal()}
    draw()
  }
  function form(title:string,html:string,save:()=>void){
    $('budgetTitle').textContent=title
    $('budgetFields').innerHTML=html
    $('budgetError').textContent=''
    $('budgetForm').onsubmit=ev=>{
      ev.preventDefault()
      try{save();dialog.close()}catch(e){$('budgetError').textContent=(e as Error).message}
    }
    dialog.showModal()
    $('budgetFields').scrollTop=0
  }
  $('newBag').onclick=()=>edit()
  function edit(previous?:string){
    const b=get(),sources=places(b).filter(x=>!x.parent)
    const available=pockets(b).filter(a=>!a.envelope||a.envelope===previous)
    const checks=(list:Item[],key:string)=>list.map((a,i)=>
      '<label class="tick"><input type="checkbox" id="'+key+i+'" '+(previous&&a.envelope===previous?'checked':'')+'>'+safe(path(b,a))+'</label>').join('')
    const selected=(list:Item[],key:string)=>list.filter((_,i)=>input(key+i).checked).map(x=>x.id)
    form(previous?'Editar sobre':'Nuevo sobre',
      '<label>Nombre del sobre<input id="bagTitle" maxlength="50" placeholder="Ej. Transporte"></label>'+
      (available.length?'<div class="bagChoices"><strong>Apartados reservados</strong>'+checks(available,'member')+'</div>':'')+
      (sources.length?'<div class="bagChoices"><strong>Crear subcuenta en cero</strong><em>Usa esta opción si aún no tienes el apartado.</em>'+checks(sources,'source')+'</div>':'')+
      '<p class="help">Agrupar o quitar apartados conserva sus saldos. Siguen excluidos del disponible.</p>'+
      (previous?'<button id="unlinkBag" type="button">Desagrupar sobre</button>':''),
      ()=>{
        const name=input('bagTitle').value.trim()
        if(!name)throw Error('Escribe un nombre para el sobre.')
        commit(groupAccounts(b,previous,name,selected(sources,'source'),selected(available,'member')))
      })
    input('bagTitle').value=previous??''
    if(previous)$('unlinkBag').onclick=()=>{
      if(!confirm('¿Desagrupar '+previous+'? Se conservarán las subcuentas y sus saldos.'))return
      try{commit(groupAccounts(b,previous,'',[],[]));dialog.close()}catch(e){$('budgetError').textContent=(e as Error).message}
    }
  }
  function draw(){
    const b=get(),all=pockets(b).filter(a=>a.envelope),{sum,balance}=balances(b)
    const total=pesos(sum(all))
    $('budgetHome').innerHTML='<span>Presupuestos y sobres</span><span>'+total+' en sobres ›</span>'
    if(!panel.open)return
    rounds.draw()
    $('budgetTotals').textContent=total+' en sobres'
    const list=$('budgetList')
    const expanded=new Set(Array.from(list.querySelectorAll('details[open]'),x=>x.getAttribute('data-account')))
    list.replaceChildren()
    const free=places(b)
    for(const bag of new Set(all.map(a=>a.envelope!))){
      const items=all.filter(a=>a.envelope===bag)
      const box=document.createElement('section')
      box.className='loanBox'
      box.innerHTML='<div class="loanLine bagHeader"><strong>✉️ '+safe(bag)+'</strong><strong>'+pesos(sum(items))+'</strong></div>'
      for(const a of items){
        const row=document.createElement('details')
        row.dataset.account=a.id
        row.open=expanded.has(a.id)
        row.innerHTML='<summary><span>'+safe(path(b,a))+'</span><strong>'+pesos(balance[a.id]!)+'</strong></summary>'
        const ops=document.createElement('div')
        ops.className='budgetOps'
        const action=(label:string,fn:()=>void)=>{
          const btn=document.createElement('button')
          btn.textContent=label
          btn.onclick=fn
          ops.append(btn)
        }
        const origin=free.find(x=>x.id===a.parent)??free.find(x=>x.id===b.primary)??free[0]
        if(origin){
          action('Apartar',()=>entry(origin.id,a.id))
          action('Liberar',()=>entry(a.id,origin.id))
        }
        action('Gastar',()=>entry(a.id))
        row.append(ops)
        box.append(row)
      }
      const manage=document.createElement('button')
      manage.textContent='Editar sobre'
      manage.onclick=()=>edit(bag)
      box.append(manage)
      list.append(box)
    }
    if(!all.length)list.textContent='Crea un sobre para ver juntos tus apartados de efectivo y digitales.'
  }
  return {draw}
}
