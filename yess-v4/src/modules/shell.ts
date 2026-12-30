import {mountNav} from './navigation'
import {$,input} from '../components/ui'
import {readPref,savePref} from '../components/format'
import {own,enabled,type Book} from '../core/ledger'
import {options} from './directory'
import './shell.css'
import './walnut.css'

const labels:Record<string,string>={
  quickBlock:'Registro rápido',loanHome:'Préstamos y deudas',activityBlock:'Movimientos',
  accountBlock:'Mis cuentas',budgetHome:'Sobres y reparto',cardHome:'Tarjetas',
  serviceHome:'Suscripciones',savingHome:'Metas y deseos',worthHome:'Balance patrimonial',
  calendarHome:'Calendario',reportsHome:'Balance y gráficas',forecastHome:'Proyecciones',diagnosticHome:'Diagnóstico'
}

const styles={blue:'Azul',walnut:'Nogal'}
export function mountShell(get:()=>Book,commit:(b:Book)=>void,render:()=>void,activity:()=>void){
  const nav=$('nav'),first=nav.querySelector('button')!
  const mobile=matchMedia('(max-width:640px), (pointer:coarse)').matches
  const keyboard=mobile?'touch':'desktop'
  const order=[...new Set([...(readPref('blocks')||'').split(',').filter(k=>Object.hasOwn(labels,k)),...Object.keys(labels)])]
  const mode=(key:string)=>readPref('block.'+key)||'on'
  function appearance(style:string){
    document.documentElement.dataset.style=style
    const img=$<HTMLImageElement>('yessLogo')
    const icon=style==='walnut'?'/nogal-192.png':'/zafiro-192.png'
    img.src=img.dataset[style]||icon
    $<HTMLLinkElement>('appIcon').href=img.src
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',style==='walnut'?'#33231c':'#10223b')
    for(const btn of $('palette').querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.dataset.style===style))
  }
  for(const [style,name] of Object.entries(styles)){
    const btn=document.createElement('button')
    btn.dataset.style=style
    btn.textContent=name
    btn.onclick=()=>{savePref('style',style);appearance(style)}
    $('palette').append(btn)
  }
  const chosen=readPref('style')
  const style=chosen==='forest'||chosen==='walnut'?'walnut':'blue'
  if(chosen&&chosen!==style)savePref('style',style)
  appearance(style)
  for(const key of ['weekStart','dateStyle','keyboardMode']){
    const pref=key==='keyboardMode'?keyboard:key
    input(key).value=readPref(pref)??(key==='keyboardMode'?(mobile?'pad':'system'):key==='weekStart'?'Domingo':'YYYY/MM/DD')
    $(key).onchange=()=>{savePref(pref,input(key).value);render()}
  }
  $('autoMode').onchange=()=>$('autoToggle').click()
  $('defaultAccount').onchange=()=>{
    const b=get()
    try{commit({...b,primary:input('defaultAccount').value,revision:b.revision+1})}
    catch(e){input('defaultAccount').value=b.primary;alert((e as Error).message)}
  }
  function action(el:HTMLElement,text:string,fn:()=>void){
    const btn=document.createElement('button')
    btn.textContent=text;btn.onclick=fn;el.append(btn)
    return btn
  }
  input('rememberPanels').checked=readPref('rememberPanels')==='yes'
  $('rememberPanels').onchange=()=>savePref('rememberPanels',input('rememberPanels').checked?'yes':'no')
  const updateMenu=mountNav(route,labels,mode)
  input('smartBlocks').checked=readPref('smartBlocks')==='yes'||(!readPref('smartBlocks')&&!readPref('blocks'))
  input('smartBlocks').onchange=()=>{
    savePref('smartBlocks',input('smartBlocks').checked?'yes':'no')
    arrange();render()
  }
  function prioritize(){
    const b=get()
    if(!b||!input('smartBlocks').checked)return
    const weights:Record<string,number>={accountBlock:100,quickBlock:99,activityBlock:98}
    const credit=new Set(b.items.filter(a=>a.card).map(a=>a.id))
    for(const e of b.entries.slice(0,40)){
      const id=e.renewal?'serviceHome':e.loan?'loanHome':credit.has(e.account)||credit.has(e.to||e.account)?'cardHome':e.to?'budgetHome':''
      if(id)weights[id]=(weights[id]??0)+1
    }
    if(b.cycles?.length)weights.budgetHome=(weights.budgetHome??0)+3
    if(b.goals?.some(g=>g.active))weights.savingHome=2
    for(const id of [...order].sort((a,b)=>(weights[b]??0)-(weights[a]??0)))$('blocks').append($(id))
  }
  function arrange(){
    $('blockList').replaceChildren()
    updateMenu()
    order.forEach((id,i)=>{
      const title=labels[id]!,state=mode(id)
      $('blocks').append($(id))
      $(id).hidden=state!=='on'
      const row=document.createElement('div')
      const label=document.createElement('label')
      label.textContent=title
      const select=document.createElement('select')
      select.setAttribute('aria-label','Visibilidad de '+title)
      select.append(new Option('Visible','on'),new Option('Solo en Más','more'),new Option('Desactivado','off'))
      select.value=state
      select.onchange=()=>{savePref('block.'+id,select.value);arrange()}
      label.append(select);row.append(label)
      for(const step of [-1,1]){
        const button=action(row,step<0?'↑':'↓',()=>{
          input('smartBlocks').checked=false;savePref('smartBlocks','no')
          order.splice(i,1);order.splice(i+step,0,id)
          savePref('blocks',order.join(','));arrange()
        })
        button.disabled=!order[i+step]
        button.setAttribute('aria-label',(step<0?'Subir ':'Bajar ')+title)
      }
      $('blockList').append(row)
    })
    prioritize()
    $('entryLoans').dataset.off=String(mode('loanHome')==='off')
  }
  function route(next:string){
    const slot=$('screenSlot'),old=slot.querySelector('dialog')
    if(old){old.close();document.body.append(old)}
    if(next!=='directory'&&!$('directory').hidden)first.click()
    $('home').hidden=next!=='balance'&&next!=='moves'
    $('settingsPage').hidden=next!=='settings'
    $('morePage').hidden=next!=='more'
    nav.hidden=next!=='directory'&&next!=='settings'
    const switchList=$('home').classList.contains('moving')!==(next==='moves')
    $('home').classList.toggle('moving',next==='moves')
    if(switchList)activity()
    $('activityBlock').hidden=next!=='moves'&&mode('activityBlock')!=='on'
    $('screenName').textContent=next==='moves'?'Movimientos':'Balance'
    for(const btn of $('destinations').querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.id===next+'Nav'))
    const debt=next==='loans'||next==='cards'
    $('debtTabs').hidden=!debt||mode('cardHome')==='off'||mode('loanHome')==='off'
    $('showDebts').setAttribute('aria-pressed',String(next==='loans'))
    $('showCredit').setAttribute('aria-pressed',String(next==='cards'))
    if(next==='cards'&&$('cardsNav').hidden)$('loansNav').setAttribute('aria-pressed','true')
    if(debt||next==='bags'){
      slot.append($(debt?next:'budgets'))
      $(next==='cards'?'cardHome':debt?'loanHome':'budgetHome').click()
    }
    if(next==='balance')prioritize()
    if(next==='more'){input('searchTools').value='';updateMenu()}
    if(next==='settings'){
      const b=get()
      input('themeMode').value=readPref('theme')||'dark'
      input('autoMode').checked=$('autoToggle').getAttribute('aria-pressed')==='true'
      options(b,b.items.filter(a=>a.type==='account'&&own(a)&&enabled(b,a)),'defaultAccount',b.primary)
    }
    window.scrollTo(0,0)
  }

  $('gear').onclick=$('moreSettings').onclick=()=>route('settings')
  $('manageTags').onclick=()=>$('tagHome').click()
  $('allMoves').onclick=()=>route('moves')
  nav.addEventListener('directory',()=>route('directory'))
  arrange()
  route('balance')
  return route
}
