import {mountQuick} from './quick'
import {ordered} from '../core/catalog'
import {calculate} from '../core/calculator'
import {previewBalances,frequentRoots} from '../core/selection'
import {readPref,savePref} from './format'
import type {Kind,Entry} from '../core/ledger'
import { $, input,pesos } from './ui'
import { find,path, type Book, type Item } from '../core/ledger'
import './picker.css'

const fields = ['account','to','category','loanAccount','serviceAccount','serviceCategory'] as const
type Field = string
const norm = (value:string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const select = (id:Field) => $<HTMLSelectElement>(id)

// Las opciones válidas siguen dependiendo de la operación y del dueño del saldo.
export function mountPicker(get:()=>Book,commit:(b:Book)=>void,context:()=>{kind:Kind,previous?:Entry}){
  const create=mountQuick(get,commit)
  const person=(id:string)=>id==='person'||id==='party'||id==='svcWho'||id.startsWith('party-')
  const category=(id:string)=>id==='category'||id==='serviceCategory'
  let funds=0
  const launch=(id:Field)=>{
    funds=0
    field=id
    group=undefined
    search.value=''
    draw()
    modal.showModal()
    if(!matchMedia('(pointer:coarse), (max-width:640px)').matches)search.focus()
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
      if(item.type==='account')append(select('account'))
      choose(item)
    })
  }
  const modal=$<HTMLDialogElement>('picker')
  const search=input('pickSearch')
  const list=$('pickList')
  let field:Field='account'
  let group:Item|undefined
  const title=(id:Field)=>person(id)?'Persona o institución':(id==='category'||id==='serviceCategory')?'Categoría':id==='to'?'Destino':(id==='loanAccount'||id==='serviceAccount')?'Cuenta':$('from').firstChild!.textContent!.trim()
  const count=input('showChildCount'),view=$('pickView')
  count.checked=readPref('childCount')!=='off'
  count.onchange=()=>savePref('childCount',count.checked?'on':'off')
  const key=()=>person(field)?'pickPeople':category(field)?'pickCategories':'pickAccounts'
  const grid=()=>(readPref(key())??(category(field)||matchMedia('(max-width:640px), (pointer:coarse)').matches?'grid':'list'))==='grid'
  const filters=$('pickFunds').querySelectorAll('button')
  filters.forEach((btn,i)=>btn.onclick=()=>{funds=i;group=undefined;search.value='';draw()})
  view.onclick=()=>{savePref(key(),grid()?'list':'grid');draw()}
  let preview:ReturnType<typeof previewBalances>|undefined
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
    if(item.type==='account'&&Array.from(select(field).options).some(o=>o.value===item.id)){
      const amounts=preview?.(item,field==='to')
      if(amounts){
        const line=document.createElement('small')
        line.className='pickBalance'
        const what=item.card?'Crédito':item.owner?'Ajeno':item.reserved?'Apartado':branch?'Directo':'Disponible'
        line.textContent=what+' '+pesos(amounts.now)
        if(amounts.after!==undefined){
          const next=document.createElement('span')
          next.textContent=' → '+pesos(amounts.after)
          if(amounts.after<0&&document.documentElement.dataset.amounts!=='hidden')next.className='overdrawn'
          line.append(next)
        }
        label.append(line)
      }
    }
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
    const choices=Array.from(select(field).options).filter(o=>o.value).map(o=>find(book,o.value))
    const canFilter=(field==='account'||field==='to')&&choices.some(a=>a.owner)
    $('pickFunds').hidden=!canFilter||!!group
    filters.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===funds)))
    const valid=choices.filter(a=>!canFilter||!funds||!!a.owner===(funds===2))
    const keys=new Set(valid.map(a=>a.parent??a.id))
    const q=norm(search.value)
    $('pickHeading').textContent=group?group.name:title(field)
    $('pickBack').hidden=!group
    search.placeholder=person(field)?'Buscar persona o institución…':group?'Buscar aquí…':(field==='category'||field==='serviceCategory')?'Buscar categoría o subcategoría…':'Buscar cuenta o apartado…'
    list.replaceChildren()
    const entry=['account','to','category'].includes(field)
    const {kind,previous}=context()
    let cents=0,total:number|undefined
    if(entry){
      try{cents=calculate(input('amount').value)}catch{}
      if(!$('purchase').hidden&&input('purchaseMode').value==='Meses con intereses')
        try{total=calculate(input('termTotal').value)}catch{cents=0}
    }
    if(entry&&!$('drawLabel').hidden)total=(total??cents)+Math.round(Number(input('drawCost').value.replace(',','.'))*100||0)
    preview=category(field)||person(field)?undefined:previewBalances(book,kind,cents,entry?previous:undefined,total)
    view.hidden=false
    view.textContent=grid()?'Lista':'Cuadrícula'
    list.classList.toggle('tiles',grid())
    const heading=(text:string)=>{
      const h=document.createElement('div')
      h.className='pickGroup'
      h.textContent=text
      list.append(h)
    }
    if(group){
      if(!q && valid.some(a=>a.id===group!.id)){
        row(group,category(field)?'Ninguno · Usar sin subcategoría':'Saldo directo','',false)
        list.lastElementChild!.classList.add('pickParent')
      }
      for(const a of book.items)if(a.parent===group.id&&valid.includes(a)&&norm(name(a)).includes(q))row(a,name(a),'',false)
    }else if(canFilter&&funds===2){
      for(const a of valid)if(norm(path(book,a)).includes(q)||norm(name(a)).includes(q))
        row(a,name(a),a.parent?find(book,a.parent).name:'',false)
    }else{
      const roots=book.items.filter(a=>keys.has(a.id))
      const frequent=q||person(field)?[]:frequentRoots(book,roots,category(field),entry?kind:undefined)
      const rest=(person(field)?ordered(book,roots):roots).filter(a=>!frequent.includes(a))
      const render=(root:Item)=>{
        const children=valid.filter(a=>a.parent===root.id)
        const n=children.length
        if(!q||norm(name(root)).includes(q)){
          const suffix=n&&!category(field)&&count.checked?' ('+n+')':''
          row(root,name(root)+suffix,'',n>0)
        }
        if(q)for(const a of children){
          if(norm(name(a)).includes(q)||norm(root.name+' '+name(a)).includes(q)&&!norm(root.name).includes(q))
            row(a,name(a),root.name,false)
        }
      }
      if(frequent.length){
        heading('Frecuentes')
        frequent.forEach(render)
        if(rest.length)heading(category(field)?'Otras categorías':'Otras cuentas')
      }
      rest.forEach(render)
    }
    const label=person(field)?'persona':category(field)?(group?'subcategoría':'categoría'):(group?'subcuenta':'cuenta')
    $('quickAdd').hidden=canFilter&&(funds===2||funds===1&&field==='to'&&!!find(book,input('account').value).owner)
    $('quickAdd').textContent='+ Crear '+(q?'«'+search.value.trim().slice(0,45)+'»':label)
    if(!list.childElementCount){
      const hint=document.createElement('p')
      hint.textContent=q?'Sin coincidencias. Puedes crear este registro.':field==='to'?'Falta otra cuenta compatible.':'No hay opciones compatibles.'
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
