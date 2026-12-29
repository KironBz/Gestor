import {mountQuick} from './quick'
import {ordered} from '../core/catalog'
import { $, input } from './ui'
import { find,path, type Book, type Item } from '../core/ledger'
import './picker.css'

const fields = ['account','to','category','loanAccount','serviceAccount','serviceCategory'] as const
type Field = string
const norm = (value:string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const select = (id:Field) => $<HTMLSelectElement>(id)

// Las opciones válidas siguen dependiendo de la operación y del dueño del saldo.
export function mountPicker(get:()=>Book,commit:(b:Book)=>void){
  const create=mountQuick(get,commit)
  const person=(id:string)=>id==='person'||id==='party'||id==='svcWho'||id.startsWith('party-')
  const category=(id:string)=>id==='category'||id==='serviceCategory'
  const launch=(id:Field)=>{
    field=id
    group=undefined
    search.value=''
    draw()
    modal.showModal()
  }
  document.addEventListener('click',ev=>{
    const id=(ev.target as Element).closest<HTMLElement>('[data-people]')?.dataset.people
    if(id&&!select(id).disabled){ev.preventDefault();launch(id)}
  })
  $('quickAdd').onclick=()=>{
    create(person(field)?'person':category(field)?'category':'account',field,group,search.value,item=>{
      const b=get()
      const append=(el:HTMLSelectElement)=>{
        const prev=el.value
        if(!Array.from(el.options).some(o=>o.value===item.id))el.add(new Option(item.emoji+' '+path(b,item),item.id))
        el.value=prev
      }
      append(select(field))
      if(item.type==='person')document.querySelectorAll<HTMLSelectElement>('#person,#svcWho,#party,select[id^="party-"]').forEach(append)
      if(item.type==='account'&&!item.owner)append(select('account'))
      choose(item)
    })
  }
  const modal=$<HTMLDialogElement>('picker')
  const search=input('pickSearch')
  const list=$('pickList')
  let field:Field='account'
  let group:Item|undefined
  const title=(id:Field)=>person(id)?'Persona o institución':(id==='category'||id==='serviceCategory')?'Categoría':id==='to'?'Destino':(id==='loanAccount'||id==='serviceAccount')?'Cuenta':$('from').firstChild!.textContent!.trim()
  function name(a:Item){
    return a.name+(a.owner?' · '+find(get(),a.owner).name:'')
  }
  function sync(){
    for(const id of fields){
      const target=$('pick-'+id)
      const value=select(id).value
      const item=value?find(get(),value):undefined
      const label=item?item.emoji+' '+name(item):'Sin opciones'
      const parent=item?.parent?find(get(),item.parent).name:''
      target.replaceChildren()
      const content=document.createElement('span')
      if(parent){
        const sub=document.createElement('small')
        sub.textContent=parent
        content.append(sub)
      }
      content.append(label)
      target.append(content)
      target.setAttribute('aria-label',title(id)+' · '+[parent,label].filter(Boolean).join(' · '))
    }
  }
  function choose(item:Item){
    select(field).value=item.id
    select(field).dispatchEvent(new Event('input',{bubbles:true}))
    select(field).dispatchEvent(new Event('change',{bubbles:true}))
    $('error').textContent=''
    sync()
    modal.close()
    modal.dispatchEvent(new CustomEvent('selected',{detail:field}))
  }
  function row(item:Item,text:string,detail:string,branch:boolean){
    const button=document.createElement('button')
    button.type='button'
    button.className='pickRow'
    const icon=document.createElement('span')
    icon.className='badge'
    icon.style.setProperty('--tint',item.color)
    icon.textContent=item.emoji
    const label=document.createElement('span')
    label.textContent=text+(item.favorite?' ⭐':'')
    if(detail){
      const secondary=document.createElement('em')
      secondary.textContent=detail
      label.append(secondary)
    }
    const end=document.createElement('span')
    end.setAttribute('aria-hidden','true')
    end.textContent=branch?'›':select(field).value===item.id?'✓':''
    button.append(icon,label,end)
    button.onclick=()=>{
      if(!branch)return choose(item)
      group=item
      search.value=''
      draw()
      $('pickBack').focus()
    }
    list.append(button)
  }
  function draw(){
    const book=get()
    const valid=Array.from(select(field).options).filter(o=>o.value).map(o=>find(book,o.value))
    const keys=new Set(valid.map(a=>a.parent??a.id))
    const q=norm(search.value)
    $('pickHeading').textContent=group?group.name:title(field)
    $('pickBack').hidden=!group
    search.placeholder=person(field)?'Buscar persona o institución…':group?'Buscar aquí…':(field==='category'||field==='serviceCategory')?'Buscar categoría o subcategoría…':'Buscar cuenta o apartado…'
    list.replaceChildren()
    if(group){
      if(!q && valid.some(a=>a.id===group!.id))
        row(group,(field==='category'||field==='serviceCategory')?'Usar sin subcategoría':'Saldo directo','',false)
      for(const a of valid)if(a.parent===group.id && norm(name(a)).includes(q))row(a,name(a),'',false)
    }else{
      for(const root of ordered(book,book.items.filter(a=>keys.has(a.id)))){
        const children=valid.filter(a=>a.parent===root.id)
        if(!q||norm(name(root)).includes(q)){
          const n=children.length
          row(root,name(root),n?n+' '+((field==='category'||field==='serviceCategory')?'subcategoría':'subcuenta')+(n===1?'':'s'):'',n>0)
        }else{
          for(const a of children)if(norm(name(a)).includes(q))row(a,name(a),root.name,false)
        }
      }
    }
    const label=person(field)?'persona':category(field)?(group?'subcategoría':'categoría'):(group?'subcuenta':'cuenta')
    $('quickAdd').textContent='+ Crear '+(q?'«'+search.value.trim().slice(0,45)+'»':label)
    if(!list.childElementCount){
      const hint=document.createElement('p')
      hint.textContent=q?'Sin coincidencias. Puedes crear este registro.':field==='to'?'Falta otra cuenta activa del mismo dueño.':'No hay opciones compatibles.'
      list.append(hint)
    }
    list.scrollTop=0
  }
  for(const id of fields)$('pick-'+id).onclick=()=>launch(id)
  $('pickBack').onclick=()=>{
    group=undefined
    search.value=''
    draw()
    list.querySelector('button')?.focus()
  }
  search.oninput=draw
  search.onkeydown=ev=>{
    if(ev.key==='Escape'){ev.preventDefault();modal.close()}
    if(ev.key==='Enter'){
      ev.preventDefault()
      const buttons=list.querySelectorAll('button')
      if(buttons.length===1)buttons[0]!.click()
      if(!buttons.length&&search.value.trim())$('quickAdd').click()
    }
  }
  return sync
}
