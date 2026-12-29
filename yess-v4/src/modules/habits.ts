import {fields,habits,type Field} from '../core/habits'
import {find,own,path,type Book,type Kind} from '../core/ledger'
import {$,input,pesos} from '../components/ui'
import './habits.css'

const names={amount:'Importe',account:'Cuenta',category:'Categoría',person:'Persona'}
const key='yess.v4.ui.auto'
export function mountHabits(get:()=>Book,kind:()=>Kind,sync:()=>void){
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
    const result=habits(b,kind(),title.value)
    for(const text of result.titles)action(text,()=>{title.value=text;draw()})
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
        appliedNames.push(names[field]+' · '+label+(field==='amount'?' (últimos 3)':''))
      }else action(names[field]+' · '+label,()=>{locked.add(field);write(field,value);draw()})
    }
    if(appliedNames.length){
      const line=document.createElement('span')
      line.textContent='✦ '+result.count+' registros locales · '+appliedNames.join(' · ')
      panel.prepend(line)
      action('Deshacer',()=>{dismissed=true;undo()})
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
    active=allow
    dismissed=false
    toggle.hidden=!allow
    panel.hidden=true
    panel.replaceChildren()
  }
  return {reset,draw,undo,matches:(f:Field)=>matches.has(f)}
}
