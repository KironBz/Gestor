import {$,input} from './ui'

const prefix='yess.v4.ui.'
function preference(key:string){
  try{return localStorage.getItem(prefix+key)}catch{return null}
}
function remember(key:string,value:string){
  try{localStorage.setItem(prefix+key,value)}catch{/* La preferencia sigue activa en la sesión. */}
}

export function initPreferences(){
  function setTheme(dark:boolean){
    document.documentElement.dataset.theme=dark?'dark':'light'
    const label=dark?'Usar modo claro':'Usar modo oscuro'
    $('theme').setAttribute('aria-label',label)
    $('theme').title=label
  }
  setTheme(preference('theme')!=='light')
  $('theme').onclick=()=>{
    const dark=document.documentElement.dataset.theme!=='dark'
    setTheme(dark)
    remember('theme',dark?'dark':'light')
  }

  const field=input('amount')
  const pad=$('pad')
  const compact=matchMedia('(max-width:640px), (pointer:coarse)')
  let replace=true
  function display(integrated:boolean){
    field.readOnly=integrated
    field.inputMode=integrated?'none':'decimal'
    pad.hidden=!integrated
    $('modeText').textContent=integrated?'Teclado del sistema':'Teclado integrado'
  }
  $('mode').onclick=()=>{
    const integrated=!field.readOnly
    display(integrated)
    remember(compact.matches?'touch':'desktop',integrated?'pad':'system')
    replace=false
    field.focus()
    if(!integrated)field.setSelectionRange(field.value.length,field.value.length)
  }
  function press(key:string){
    let next=field.value.replace(',','.')
    if(key==='Backspace')next=next.slice(0,-1)
    else if(key==='Delete')next=''
    else{
      if(replace)next=''
      if(key==='.')next=(next||'0')+'.'
      else next=next==='0'?key:next+key
      if(!/^\d{0,10}(\.\d{0,2})?$/.test(next))return
    }
    replace=false
    field.value=next
    field.scrollLeft=field.scrollWidth
    $('error').textContent=''
  }
  for(const key of ['1','2','3','4','5','6','7','8','9','.','0','Backspace']){
    const button=document.createElement('button')
    button.type='button'
    if(key==='Backspace'){
      button.setAttribute('aria-label','Borrar último dígito')
      button.innerHTML='<i data-lucide="delete"></i>'
    }else button.textContent=key
    button.onclick=()=>press(key)
    pad.append(button)
  }
  field.onkeydown=event=>{
    const key=event.key===','?'.':event.key
    if(!field.readOnly||event.ctrlKey||event.metaKey||event.altKey)return
    if(/^[0-9.]$/.test(key)||key==='Backspace'||key==='Delete'){
      event.preventDefault()
      press(key)
    }
  }
  $('clear').onclick=()=>{press('Delete');field.focus()}
  field.oninput=()=>{$('error').textContent=''}
  return ()=>{
    const mode=preference(compact.matches?'touch':'desktop')
    display(mode?mode==='pad':compact.matches)
    replace=true
  }
}
