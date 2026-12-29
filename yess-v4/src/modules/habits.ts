import {learning,describe} from './learning'
import {fields,habits,type Field} from '../core/habits'
import {find,own,path,type Book,type Kind} from '../core/ledger'
import {$,input,pesos} from '../components/ui'
import './habits.css'

const names={amount:'Importe',account:'Cuenta',category:'Categoría',person:'Persona'}
const key='yess.v4.ui.auto'
export function mountHabits(get:()=>Book,kind:()=>Kind,sync:()=>void,scope:()=>string,getTags:()=>string[],setTags:(ids:string[])=>void){
  const learn=learning(get,scope)
  let lockedTags=false,priorTags:string[]|undefined
  const title=input('title'),panel=$('advice'),toggle=$('autoToggle')
  const matches=new Set<Field>()
  const locked=new Set<Field>(),applied=new Map<Field,string>()
  let enabled=true,active=false,busy=false,dismissed=false
  try{enabled=localStorage.getItem(key)!=='off'}catch{/* Preferencia de sesión */}
  function display(){
    toggle.setAttribute('aria-pressed',String(enabled))
    toggle.textContent=enabled?'✦ Auto':'Auto desactivado'
    toggle.title=enabled?'Desactivar sugerencias del historial local':'Activar sugerencias del historial local'
  }
  display()
  function mark(field:Field,on:boolean){
    $(field==='amount'||field==='person'?field:'pick-'+field).classList.toggle('predicted',on)
  }
  function write(field:Field,value:string){
    const el=input(field)
    busy=true
    try{
      el.value=value
      el.dispatchEvent(new Event(field==='amount'?'input':'change',{bubbles:true}))
      if(field==='category')sync()
    }finally{busy=false}
  }
  function undo(){
    matches.clear()
    if(priorTags&&!lockedTags)setTags(priorTags)
    priorTags=undefined
    for(const [field,old] of applied){
      mark(field,false)
      if(!locked.has(field))write(field,old)
    }
    applied.clear()
    panel.replaceChildren()
    panel.hidden=true
  }
  function action(text:string,fn:()=>void){
    const btn=document.createElement('button')
    btn.type='button'
    btn.textContent=text
    btn.onclick=fn
    panel.append(btn)
  }
  function draw(){
    undo()
    if(!active||!enabled||dismissed||kind()==='Transferencia'||input('divide').checked||input('forSomeone').checked)return
    const b=get(),account=input('account').value
    if(!account||!own(find(b,account)))return
    const result=habits(b,kind(),title.value,learn.read(),input('date').value)
    const appliedNames:string[]=[]
    for(const {field,value,auto} of result.advice){
      const cleared=field==='amount'&&locked.has(field)&&!input(field).value
      if(locked.has(field)&&!cleared)continue
      const el=input(field)
      if(field!=='amount'&&!Array.from($<HTMLSelectElement>(field).options).some(o=>o.value===value))continue
      if(auto&&!cleared)matches.add(field)
      if(el.value===value)continue
      const label=field==='amount'?pesos(Math.round(Number(value)*100)):path(b,find(b,value))
      if(auto&&!cleared){
        applied.set(field,el.value)
        write(field,value)
        mark(field,true)
        appliedNames.push(names[field]+' · '+label)
      }
    }
    const primary=result.choices[0]
    const tagKey=(ids:string[]=[])=>JSON.stringify([...ids].sort())
    const tags=primary?.entry.tagIds??[]
    if(!lockedTags&&tags.length&&result.count>=3&&result.choices.every(p=>tagKey(p.entry.tagIds)===tagKey(tags))){
      priorTags=getTags()
      setTags(tags)
      appliedNames.push('Etiquetas · '+tags.map(id=>b.tags?.find(t=>t.id===id)?.name).join(', '))
    }
    let shown=0
    let firstChoice:typeof primary
    for(const p of result.choices){
      const e=p.entry
      const values={account:e.account,category:e.category,person:e.person??'',amount:(e.cents/100).toFixed(2)}
      if(!Array.from($<HTMLSelectElement>('category').options).some(o=>o.value===e.category))continue
      const editable=fields.filter(f=>!locked.has(f)||f==='amount'&&!input(f).value)
      if(!editable.some(f=>input(f).value!==values[f])&&(lockedTags||tagKey(getTags())===tagKey(e.tagIds)))continue
      const choose=()=>{
        for(const f of editable){
          locked.add(f)
          applied.delete(f)
          mark(f,false)
          write(f,values[f])
        }
        if(!lockedTags){lockedTags=true;setTags(e.tagIds??[])}
        draw()
      }
      firstChoice??=p
      action(describe(b,p),choose)
      panel.lastElementChild!.classList.add('patternChoice')
      if(++shown===3)break
    }
    for(const text of result.titles.slice(0,3-shown))action(text,()=>{title.value=text;title.dispatchEvent(new Event('input',{bubbles:true}))})
    if(appliedNames.length){
      const line=document.createElement('span')
      line.textContent='✦ '+result.count+' registros locales · '+appliedNames.join(' · ')
      panel.prepend(line)
      action('Deshacer',()=>{dismissed=true;undo()})
    }
    const target=appliedNames.length?result.choices.find(({entry:e})=>e.account===input('account').value&&e.category===input('category').value&&e.cents===Math.round(Number(input('amount').value)*100)&&(e.person??'')===input('person').value&&tagKey(e.tagIds)===tagKey(getTags())):shown===1?firstChoice:undefined
    if(target&&scope()!=='temporary.'){
      action('No sugerir esta combinación',()=>{
        if(learn.mute(target))draw()
      })
      panel.lastElementChild!.classList.add('quietAction')
    }
    panel.hidden=!panel.childElementCount
  }
  for(const f of fields)$(f).addEventListener(f==='amount'?'input':'change',()=>{
    if(busy||!active)return
    locked.add(f)
    applied.delete(f)
    mark(f,false)
    draw()
  })
  $('entryTags').addEventListener('change',()=>{lockedTags=true;priorTags=undefined;draw()})
  input('date').addEventListener('input',draw)
  title.oninput=()=>{dismissed=false;draw()}
  toggle.onclick=()=>{
    dismissed=false
    enabled=!enabled
    try{localStorage.setItem(key,enabled?'on':'off')}catch{/* Preferencia de sesión */}
    display()
    draw()
  }
  function reset(allow:boolean){
    for(const f of fields)mark(f,false)
    matches.clear()
    applied.clear()
    locked.clear()
    priorTags=undefined;lockedTags=false
    active=allow
    dismissed=false
    toggle.hidden=!allow
    panel.hidden=true
    panel.replaceChildren()
  }
  return {memory:learn.read,reset,draw,undo,matches:(f:Field)=>matches.has(f)}
}
