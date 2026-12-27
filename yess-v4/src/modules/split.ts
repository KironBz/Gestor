import {$,input,pesos,safe} from '../components/ui'
import {amount,enabled,find,path,type Book,type Entry,type Kind} from '../core/ledger'
import {weightFor} from '../core/thirdParty'
import {splitPurchase,removeSplit,reviseSplit,type Part} from '../core/split'
import {options} from './directory'
import {progress} from '../core/loans'

export function mountSplit(get:()=>Book,commit:(b:Book)=>void,showLoan:(id:string)=>void,syncPicker:()=>void,accept:(b:Book,e:Entry)=>boolean){
  const toggle=input('divide'),body=$('divisions'),panel=$<HTMLDialogElement>('splitDetail')
  let count=0,card=false,editing:Entry|undefined
  const editor=$<HTMLDialogElement>('revise')
  const area=$('splitArea')
  const anchor=document.createComment('splitArea')
  area.before(anchor)
  const total=()=>editing?.cents??amount(input('amount').value)
  const rows=()=>Array.from(body.querySelectorAll<HTMLDivElement>('.portion'))
  const active=()=>!$('splitToggle').hidden&&toggle.checked
  function difference(){
    try{
      let diff=total()
      for(const row of rows()){
        const n=row.querySelector<HTMLInputElement>('.partCash')!.value
        if(n)diff-=amount(n)
      }
      $('difference').textContent=diff===0?'✓ Total distribuido':(diff>0?'Falta distribuir ':'Exceso de ')+pesos(Math.abs(diff))
    }catch{$('difference').textContent='Revisa el total y los importes.'}
  }
  function add(part?:Part){
    const b=get(),row=document.createElement('div'),id='party-'+count++
    row.className='portion'
    row.innerHTML='<div class="loanLine"><strong>Parte</strong><button type="button" aria-label="Quitar parte">Quitar</button></div>'+
      '<input class="partTitle" maxlength="70" placeholder="Producto o concepto" aria-label="Producto"><div class="cardPair"><input class="partCash" inputmode="decimal" aria-label="Importe de la parte" placeholder="$ 0.00"><select aria-label="Responsable" id="'+id+'"></select></div>'+
      '<button class="partCat" type="button">Categoría</button><label hidden>Porcentaje para mi límite<input class="partWeight" type="number" min="0" max="100"></label>'
    body.append(row)
    options(b,b.items.filter(a=>a.type==='person'&&enabled(b,a)),id)
    const person=$<HTMLSelectElement>(id)
    person.add(new Option('Yo',''),0)
    person.value=''
    const weight=row.querySelector<HTMLInputElement>('.partWeight')!
    person.onchange=()=>{
      weight.value=String(weightFor(get(),person.value))
      weight.parentElement!.hidden=!card||!person.value
    }
    const cash=row.querySelector<HTMLInputElement>('.partCash')!
    const fill=document.createElement('button')
    fill.type='button'
    fill.className='remainder'
    fill.textContent='Usar restante'
    cash.parentElement!.after(fill)
    fill.onclick=()=>{
      try{
        const left=rows().filter(r=>r!==row).reduce((n,r)=>{
          const raw=r.querySelector<HTMLInputElement>('.partCash')!.value
          return n-(raw?amount(raw):0)
        },total())
        if(left<=0)throw Error('No queda importe por distribuir.')
        cash.value=(left/100).toFixed(2)
        difference()
      }catch(err){$('difference').textContent=(err as Error).message}
    }
    if(part){
      row.querySelector<HTMLInputElement>('.partTitle')!.value=part.title
      cash.value=(part.cents/100).toFixed(2)
      person.value=part.person||''
      if(part.claim){
        row.dataset.source=part.claim.id
        weight.value=String(part.claim.weight)
        weight.parentElement!.hidden=!card
        const loan=b.entries.find(e=>e.id===part.claim!.id)!
        const s=progress(b,loan)
        if(s.payments.length){
          person.disabled=true
          const hint=document.createElement('em')
          hint.textContent='Ya cubierto · '+pesos(s.paid)+' · Se conserva el historial'
          row.append(hint)
        }
      }
    }
    const button=row.querySelector<HTMLButtonElement>('.partCat')!
    if(!person.disabled){
      const addPerson=document.createElement('button')
      addPerson.type='button'
      addPerson.className='addPerson'
      addPerson.dataset.people=id
      addPerson.textContent='Buscar o crear persona ＋'
      button.after(addPerson)
    }
    function category(key:string){
      button.value=key
      if(key){const a=find(get(),key);button.textContent=a.emoji+' '+path(get(),a)+' ›'}
    }
    category(part?.category??input('category').value)
    button.onclick=()=>{
      const old=input('category').value
      input('category').value=button.value
      const select=input('category')
      const apply=()=>category(select.value)
      select.addEventListener('change',apply,{once:true})
      $('picker').addEventListener('close',()=>{
        select.removeEventListener('change',apply)
        select.value=old
        syncPicker()
      },{once:true})
      $('pick-category').click()
    }
    function refreshRows(){
      const list=rows()
      list.forEach((r,i)=>{
        r.querySelector('button')!.hidden=list.length<=2||r.querySelector('select')!.disabled
        r.querySelector('strong')!.textContent='Parte '+(i+1)
      })
    }
    refreshRows()
    row.querySelector('button')!.onclick=()=>{if(rows().length>2){row.remove();refreshRows();difference()}}
    difference()
  }
  function sync(k:Kind,editing?:string){
    const a=find(get(),input('account').value)
    card=!!a.card
    $('splitToggle').hidden=k!=='Gasto'||!!editing||!!a.owner
    const on=active()
    $('splitArea').hidden=!on
    $('cat').hidden=on||k==='Transferencia'
    $('who').hidden=on||k==='Transferencia'||!!a.owner
    if(on){
      $('forArea').hidden=$('agreement').hidden=true
      input('forSomeone').checked=false
      if(!rows().length){add();add()}
      for(const r of rows())r.querySelector('label')!.hidden=!card||!r.querySelector('select')!.value
    }
    difference()
  }
  input('amount').addEventListener('input',difference)
  body.oninput=()=>{$('reviseError').textContent='';difference()}
  $('addPart').onclick=()=>add()
  function drafts(){
    return rows().map(r=>{
      const person=r.querySelector('select')!.value||undefined
      const weight=r.querySelector<HTMLInputElement>('.partWeight')!.value
      return {source:r.dataset.source,title:r.querySelector<HTMLInputElement>('.partTitle')!.value.trim(),cents:amount(r.querySelector<HTMLInputElement>('.partCash')!.value),
        category:r.querySelector<HTMLButtonElement>('.partCat')!.value,person,weight:weight===''?undefined:Number(weight)}
    })
  }
  function save(e:Entry){return splitPurchase(get(),e,drafts())}
  function edit(e:Entry){
    const b=get(),account=find(b,e.account)
    if(!enabled(b,account)||e.parts!.some(p=>!enabled(b,find(b,p.category))||p.person&&!enabled(b,find(b,p.person)))){
      $('splitError').textContent='Reactiva los registros archivados antes de editar.'
      return
    }
    editing=e
    card=!!account.card
    options(b,b.items.filter(x=>x.type==='category'&&enabled(b,x)&&x.scope!=='Ingreso'),'category',e.category)
    $('fixedPurchase').innerHTML='<strong>'+pesos(e.cents)+'</strong><em>'+safe(path(b,account))+' · '+safe(e.date)+(e.terms?' · '+e.terms.count+' meses':'')+'</em><em>El cargo y sus condiciones se mantienen.</em>'
    input('reviseTitle').value=e.title
    input('reviseNote').value=e.note
    $('reviseError').textContent=''
    $('partHost').append(area)
    $('reviseError').before($('difference'))
    area.hidden=false
    body.replaceChildren()
    e.parts!.forEach(p=>add(p))
    editor.showModal()
    editor.querySelector('.fields')!.scrollTop=0
  }
  editor.onclose=()=>{
    editing=undefined
    body.replaceChildren()
    area.hidden=true
    area.append($('difference'))
    anchor.after(area)
  }
  $('reviseForm').onsubmit=ev=>{
    ev.preventDefault()
    if(!editing)return
    try{
      const next=reviseSplit(get(),editing.id,drafts(),input('reviseTitle').value.trim(),input('reviseNote').value.trim())
      if(!accept(next,editing))return
      commit(next)
      const saved=next.entries.find(x=>x.id===editing!.id)!
      editor.close()
      show(saved)
    }catch(err){$('reviseError').textContent=(err as Error).message}
  }
  function show(e:Entry){
    const b=get()
    $('splitInfo').textContent=(e.title||'Compra dividida')+' · '+pesos(e.cents)
    $('splitRows').innerHTML=e.parts!.map(p=>{
      const a=find(b,p.category),l=p.claim&&b.entries.find(x=>x.id===p.claim!.id)
      return '<section class="portion"><div class="loanLine"><span>'+safe(p.title||a.name)+'</span><strong>'+pesos(p.cents)+'</strong></div><em>'+safe(a.emoji+' '+path(b,a))+'</em>'+
        (l?'<button type="button">'+safe(find(b,p.person!).name)+' · por cobrar '+pesos(progress(b,l).remaining)+' ›</button>':'<em>Mi gasto</em>')+'</section>'
    }).join('')
    $('splitRows').querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{panel.close();showLoan(e.parts!.filter(p=>p.claim)[i]!.claim!.id)})
    $('splitError').textContent=''
    $('editSplit').onclick=()=>edit(e)
    $('deleteSplit').onclick=()=>{
      if(confirm('¿Eliminar la compra y sus cuentas por cobrar?'))try{commit(removeSplit(b,e));panel.close()}catch(err){$('splitError').textContent=(err as Error).message}
    }
    if(!panel.open)panel.showModal()
  }
  return {active,save,sync,show,reset(){toggle.checked=false;body.replaceChildren()}}
}
