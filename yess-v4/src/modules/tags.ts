import {$,input,pesos} from '../components/ui'
import {chip,chips,tagOptions} from '../components/tags'
import {assignTags,saveTag,type Tag} from '../core/tags'
import {facts} from '../core/statistics'
import type {Book,Entry} from '../core/ledger'
import './tags.css'

export function mountTags(get:()=>Book,commit:(b:Book)=>void,refresh:()=>void){
  const dialog=(id:string)=>$<HTMLDialogElement>(id)
  const home=dialog('tagManager'),edit=dialog('tagEdit'),picker=dialog('tagPicker')
  const filter=$<HTMLSelectElement>('activityTag'),mode=$('assignMode')
  let draft:string[]=[],assigning=false
  function toggle(on:boolean){
    assigning=on
    mode.setAttribute('aria-pressed',String(on))
    mode.textContent=on?'Listo':'Asignar'
    $('assignHint').hidden=!on
  }
  mode.onclick=()=>toggle(!assigning)
  filter.onchange=refresh
  function sync(){
    tagOptions(get(),filter)
    filter.hidden=mode.hidden=!get().tags?.length
    if(mode.hidden)toggle(false)
  }
  function editor(t?:Tag,added?:(t:Tag)=>void){
    $('tagCaption').textContent=t?'Editar etiqueta':'Nueva etiqueta'
    input('tagName').value=t?.name??''
    input('tagEmoji').value=t?.emoji??'🏷️'
    input('tagColor').value=t?.color??['#789dff','#ec9a63','#2cb49a','#b886ee'][(get().tags?.length??0)%4]!
    const all=get().tags??[],position=$<HTMLSelectElement>('tagPosition')
    const count=all.length+(t?0:1)
    position.replaceChildren(...Array.from({length:count},(_,i)=>new Option(String(i+1),String(i))))
    position.selectedIndex=t?all.indexOf(t):count-1
    $('tagPlace').hidden=count<=1
    $('archiveTag').hidden=!t
    $('archiveTag').textContent=t?.archived?'Restaurar':'Archivar'
    $('tagError').textContent=''
    function persist(item:Tag){
      try{
        commit(saveTag(get(),item,item.archived===t?.archived?position.selectedIndex:undefined))
        edit.close()
        if(home.open)catalog()
        added?.(item)
      }catch(err){$('tagError').textContent=(err as Error).message}
    }
    $('archiveTag').onclick=()=>{if(t)persist({...t,archived:!t.archived})}
    $('tagForm').onsubmit=ev=>{
      ev.preventDefault()
      persist({...t,id:t?.id??crypto.randomUUID(),name:input('tagName').value.trim(),emoji:input('tagEmoji').value.trim(),color:input('tagColor').value})
    }
    edit.showModal()
  }
  function catalog(){
    const b=get(),archived=input('tagState').value==='Archivadas'
    const rows=facts(b),list=(b.tags??[]).filter(t=>!!t.archived===archived)
    const totals=new Map(list.map(t=>[t.id,{income:0,expense:0,last:''}]))
    for(const r of rows)for(const id of r.tagIds??[]){
      const group=totals.get(id)
      if(!group)continue
      group[r.income?'income':'expense']+=r.amount
      if(group.last<r.date)group.last=r.date
    }
    const cards=$('tagCards')
    cards.replaceChildren()
    if(!list.length)cards.innerHTML=archived?'<p class="empty">Sin etiquetas archivadas.</p>':'<div class="empty"><strong>Agrupa gastos de distintas categorías</strong>Usa «Proyecto final» para reunir materiales, impresiones y pasajes.</div>'
    for(const t of list){
      const {income,expense,last}=totals.get(t.id)!
      const card=document.createElement('section')
      card.className='loanBox tagCard'
      card.innerHTML='<div class="tagTools">'+chip(t)+'<button>Editar</button></div>'+
        '<div class="tagTotals"><span>Ingresos<strong class="plus">'+pesos(income)+'</strong></span><span>Gastos<strong class="minus">'+pesos(expense)+'</strong></span><span>Neto<strong>'+pesos(income-expense)+'</strong></span></div>'+
        '<div class="tagTools"><button>Ver actividad</button><button>Gráficas ›</button></div>'
      const buttons=card.querySelectorAll('button')
      buttons[0]!.onclick=()=>editor(t)
      buttons[1]!.onclick=()=>{
        home.close()
        toggle(false)
        filter.value=t.id
        input('filter').value=''
        refresh()
        $('tagHome').scrollIntoView({block:'center'})
      }
      buttons[2]!.onclick=()=>{
        home.close()
        $('reportsHome').click()
        input('chartTag').value=t.id
        if(last)input('reportMonth').value=last.slice(0,7)
        $('chartTag').dispatchEvent(new Event('change'))
        $('chartTab').click()
      }
      cards.append(card)
    }
  }
  $('tagHome').onclick=()=>{input('tagState').value='Activas';catalog();home.showModal()}
  $('tagState').onchange=catalog
  $('newTag').onclick=()=>editor(undefined,()=>{input('tagState').value='Activas';catalog()})
  function prepare(e?:Entry){
    draft=[...e?.tagIds??[]]
    renderDraft()
  }
  function renderDraft(){
    $('entryTags').innerHTML=draft.length?chips(get(),draft):'🏷️ Añadir etiquetas'
  }
  function choose(entry?:Entry){
    const initial=entry?.tagIds??(entry?[]:draft)
    let ids=[...initial]
    $('assignError').textContent=''
    $('tagContext').textContent=entry?[entry.title||entry.kind,entry.date,pesos(entry.cents)].join(' · '):''
    function draw(){
      $('tagCount').textContent=ids.length+' de 2'
      $<HTMLButtonElement>('createTag').disabled=ids.length>=2
      const choices=$('tagChoices')
      choices.replaceChildren()
      for(const t of get().tags??[]){
        if(t.archived&&!initial.includes(t.id))continue
        const btn=document.createElement('button'),active=ids.includes(t.id)
        btn.innerHTML=chip(t)+(t.archived?' Archivada':'')+(active?' ✓':'')
        btn.setAttribute('aria-pressed',String(active))
        btn.disabled=!active&&ids.length>=2
        btn.onclick=()=>{ids=active?ids.filter(id=>id!==t.id):[...ids,t.id];draw()}
        choices.append(btn)
      }
      if(!choices.childElementCount)choices.innerHTML='<p class="help">Crea tu primera etiqueta para empezar.</p>'
    }
    $('createTag').onclick=()=>editor(undefined,t=>{ids.push(t.id);draw()})
    $('applyTags').onclick=()=>{
      try{
        if(entry)commit(assignTags(get(),entry,ids))
        else{draft=ids;renderDraft();$('entryTags').dispatchEvent(new Event('change',{bubbles:true}))}
        picker.close()
      }catch(err){$('assignError').textContent=(err as Error).message}
    }
    draw()
    picker.showModal()
  }
  $('entryTags').onclick=()=>choose()
  return {sync,prepare,current:()=>[...draft],reset(){toggle(false);filter.value=''},apply(e:Entry){if(draft.length)e.tagIds=[...draft]},
    intercept(e:Entry){if(assigning)choose(e);return assigning}}
}
