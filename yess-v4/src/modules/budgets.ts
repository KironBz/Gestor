import {$,input,pesos,safe} from '../components/ui'
import {amount,enabled,own,path,type Book,type Item} from '../core/ledger'
import {heading,locations,mountJanuary,moveDialog} from './envelopes'
import {envelopeView,groupAccounts,pockets} from '../core/budgets'
import {mountRounds} from './rounds'
import './budgets.css'

const places=(b:Book)=>b.items.filter(x=>x.type==='account'&&own(x)&&!x.reserved&&enabled(b,x))
export function mountBudgets(get:()=>Book,commit:(b:Book)=>void,entry:(from:string,to?:string,preset?:string)=>void){
  const panel=$<HTMLDialogElement>('budgets'),dialog=$<HTMLDialogElement>('budgetDialog')
  const exitExample=mountJanuary(form)
  const rounds=mountRounds(get,commit,form)
  $('budgetHome').onclick=()=>{
    exitExample()
    rounds.reset()
    if(!panel.open){if(panel.parentElement?.id==='screenSlot')panel.show();else panel.showModal()}
    draw()
  }
  function form(title:string,html:string,save:()=>void){
    $('budgetTitle').textContent=title
    $<HTMLButtonElement>('saveBudget').disabled=false
    $('saveBudget').textContent='Guardar'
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
      '<label>Objetivo de saldo · MXN<input id="bagTarget" inputmode="decimal" placeholder="Opcional"></label>'+
      '<small>Se compara con el saldo actual. Si gastas, baja el avance. No modifica Mi reparto.</small>'+
      (available.length?'<div class="bagChoices"><strong>Apartados reservados</strong>'+checks(available,'member')+'</div>':'')+
      (sources.length?'<div class="bagChoices"><strong>Crear subcuenta en cero</strong><em>Usa esta opción si aún no tienes el apartado.</em>'+checks(sources,'source')+'</div>':'')+
      '<p class="help">Agrupar o quitar apartados conserva sus saldos. Siguen excluidos del disponible.</p>'+
      (previous?'<button id="unlinkBag" type="button">Desagrupar sobre</button>':''),
      ()=>{
        const name=input('bagTitle').value.trim()
        if(!name)throw Error('Escribe un nombre para el sobre.')
        commit(groupAccounts(b,previous,name,selected(sources,'source'),selected(available,'member'),input('bagTarget').value.trim()?amount(input('bagTarget').value):0))
      })
    input('bagTitle').value=previous??''
    const goal=b.envelopeTargets?.find(x=>x.name===previous)
    if(goal)input('bagTarget').value=(goal.cents/100).toFixed(2)
    if(previous)$('unlinkBag').onclick=()=>{
      if(!confirm('¿Desagrupar '+previous+'? Se conservarán las subcuentas y sus saldos.'))return
      try{commit(groupAccounts(b,previous,'',[],[]));dialog.close()}catch(e){$('budgetError').textContent=(e as Error).message}
    }
  }
  function draw(){
    const b=get(),view=envelopeView(b),{items:all,balance}=view
    const total=pesos(view.held)
    $('budgetHome').innerHTML='<span>Presupuestos y sobres</span><span>'+total+' en sobres ›</span>'
    if(!panel.open)return
    rounds.draw()
    $('budgetTotals').textContent=total+' en sobres'
    $('bagBreakdown').innerHTML=locations(view)
    const list=$('budgetList')
    const expanded=new Set(Array.from(list.querySelectorAll('details[open]'),x=>x.getAttribute('data-account')))
    list.replaceChildren()
    const free=places(b)
    for(const group of view.bags){
      const {name:bag,members:items}=group
      const box=document.createElement('section')
      box.className='loanBox'
      box.innerHTML=heading(group)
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
        if(all.length>1)action('Mover',()=>moveDialog(b,a.id,all.filter(x=>x!==a).map(x=>x.id),form,
          (to,n)=>entry(a.id,to,(n/100).toFixed(2))))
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
