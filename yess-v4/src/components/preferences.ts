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
  const media=matchMedia('(prefers-color-scheme: dark)')
  function apply(){setTheme(preference('theme')==='auto'?media.matches:preference('theme')!=='light')}
  media.onchange=apply
  apply()
  input('themeMode').onchange=()=>{remember('theme',input('themeMode').value);apply()}
  $('theme').onclick=()=>{
    const dark=document.documentElement.dataset.theme!=='dark'
    setTheme(dark)
    input('themeMode').value=dark?'dark':'light'
    remember('theme',dark?'dark':'light')
  }

  mountLoanPad("loan")
  mountLoanPad("service")
  mountLoanPad("budget")
  mountLoanPad("saving")
  mountLoanPad("audit")
  mountLoanPad("sim")
  const primary=input('amount'),cost=input('termTotal')
  let field=primary
  const pad=$('pad')
  const compact=matchMedia('(max-width:640px), (pointer:coarse)')
  let replace=true
  function display(integrated:boolean){
    for(const el of [primary,cost,input('drawCost')]){
      el.readOnly=integrated
      el.inputMode=integrated?'none':'decimal'
    }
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
    if(field===primary&&key!=='Delete'&&key!=='Backspace'){
      const op=/^[+*/%−×÷-]$/.test(key)
      let s=replace&&!op?'':field.value
      if(key==='.'&&(!s||/[+*/−×÷-]$/.test(s)))s+='0'
      const next=s+key
      if(next.length>80||(!op&&!/^\d{0,10}(?:[.,]\d{0,2})?$/.test(next.split(/[+*/−×÷-]/).pop()!)))return
      field.value=next
    }else field.value=nextAmount(field,key,replace)
    replace=false
    field.dispatchEvent(new Event('input',{bubbles:true}))
    field.scrollLeft=field.scrollWidth
    $('error').textContent=''
  }
  keys(pad,press)
  for(const key of ['+','−','×','÷','%']){
    const btn=document.createElement('button')
    btn.type='button'
    btn.textContent=key
    btn.onclick=()=>{activate(primary);press(key)}
    $('operators').append(btn)
  }
  function activate(el:HTMLInputElement){
    if(field!==el)replace=true
    field=el
    if(el===primary)$('operators').after(pad)
    else $('purchase').append(pad)
  }
  for(const el of [primary,cost,input('drawCost')])el.onfocus=()=>activate(el)
  primary.onkeydown=cost.onkeydown=input('drawCost').onkeydown=event=>{
    const key=event.key===','?'.':event.key
    if(!field.readOnly||event.ctrlKey||event.metaKey||event.altKey)return
    if((field===primary&&/^[+*/%-]$/.test(key))||/^[0-9.]$/.test(key)||key==='Backspace'||key==='Delete'){
      event.preventDefault()
      press(key)
    }
  }
  $('clear').onclick=()=>{activate(primary);press('Delete');field.focus()}
  field.oninput=event=>{if(event.isTrusted)replace=false;$('error').textContent=''}
  return ()=>{
    activate(primary)
    const mode=preference(compact.matches?'touch':'desktop')
    display(mode?mode==='pad':compact.matches)
    replace=true
  }
}

function nextAmount(field:HTMLInputElement,key:string,replace:boolean){
    let next=field.value.replace(',','.')
    if(key==='Backspace')next=next.slice(0,-1)
    else if(key==='Delete')next=''
    else{
      if(replace)next=''
      if(key==='.')next=(next||'0')+'.'
      else next=next==='0'?key:next+key
      if(!/^\d{0,10}(\.\d{0,2})?$/.test(next))return field.value
    }
    return next
}
function keys(pad:HTMLElement,press:(k:string)=>void){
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
}

// Comparte el teclado y la preferencia con el formulario de movimientos.
export function mountLoanPad(prefix:string){
  const dialog=$(prefix+'Dialog'),tray=$(prefix+'Keyboard')
  const compact=matchMedia('(max-width:640px), (pointer:coarse)')
  let target:HTMLInputElement|undefined,replace=true
  const hide=()=>{tray.hidden=true;target=undefined}
  const press=(key:string)=>{
    if(!target)return
    target.value=nextAmount(target,key,replace)
    replace=false
    target.dispatchEvent(new Event('input',{bubbles:true}))
  }
  keys($(prefix+'Pad'),press)
  $('hide'+prefix[0]!.toUpperCase()+prefix.slice(1)+'Pad').onclick=()=>{target?.blur();hide()}
  tray.onpointerdown=ev=>ev.preventDefault()
  dialog.addEventListener('focusin',ev=>{
    const el=ev.target
    if(el instanceof Node&&tray.contains(el))return
    if(prefix==='service'&&el instanceof HTMLElement&&el.matches('summary,select,button')&&!tray.hidden){
      el.addEventListener('click',hide,{once:true})
      return
    }
    // El cambio de altura antes del clic puede desplazar la casilla bajo el dedo.
    if((prefix==='saving'||prefix==='sim'||prefix==='budget')&&el instanceof HTMLInputElement&&el.type==='checkbox'&&!tray.hidden){
      el.addEventListener('click',hide,{once:true})
      return
    }
    hide()
    if(!(el instanceof HTMLInputElement)||el.dataset.money!=='yes')return
    target=el
    replace=true
    tray.hidden=false
    el.scrollIntoView({block:'nearest'})
  })
  dialog.addEventListener('input',ev=>{
    if(ev.target===target)replace=false
  })
  dialog.addEventListener('close',hide)
  const observer=new MutationObserver(()=>{
    const pref=preference(compact.matches?'touch':'desktop')
    if(pref?pref!=='pad':!compact.matches)return
    dialog.querySelectorAll<HTMLInputElement>('input[inputmode=decimal]').forEach(el=>{
      el.dataset.money='yes'
      el.inputMode='none'
    })
  })
  observer.observe($(prefix+'Fields'),{childList:true,subtree:true})
}
