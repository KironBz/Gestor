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
const tabs:Record<string,string>={activityBlock:'moves',loanHome:'loans',budgetHome:'bags'}
const styles={blue:'Azul',walnut:'Nogal'}
export function mountShell(get:()=>Book,commit:(b:Book)=>void,render:()=>void){
  const nav=$('nav'),first=nav.querySelector('button')!
  const mobile=matchMedia('(max-width:640px), (pointer:coarse)').matches
  const keyboard=mobile?'touch':'desktop'
  const order=[...new Set([...(readPref('blocks')||'').split(',').filter(k=>Object.hasOwn(labels,k)),...Object.keys(labels)])]
  const mode=(key:string)=>readPref('block.'+key)||'on'
  function appearance(style:string){
    document.documentElement.dataset.style=style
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
  function arrange(){
    $('blockList').replaceChildren()
    $('allLinks').replaceChildren()
    order.forEach((id,i)=>{
      const title=labels[id]!,tab=tabs[id],state=mode(id)
      $('blocks').append($(id))
      $(id).hidden=state!=='on'
      if(tab)$(tab+'Nav').hidden=state!=='on'
      if(state!=='off')action($('allLinks'),title+'  ›',()=>{
        if(tab)route(tab)
        else if(id==='quickBlock')$('allTemplates').click()
        else if(id==='accountBlock')$('manage').click()
        else $(id).click()
      })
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
          order.splice(i,1);order.splice(i+step,0,id)
          savePref('blocks',order.join(','));arrange()
        })
        button.disabled=!order[i+step]
        button.setAttribute('aria-label',(step<0?'Subir ':'Bajar ')+title)
      }
      $('blockList').append(row)
    })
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
    $('home').classList.toggle('moving',next==='moves')
    $('activityBlock').hidden=next!=='moves'&&mode('activityBlock')!=='on'
    $('screenName').textContent=next==='moves'?'Movimientos':'Balance'
    for(const btn of $('destinations').querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.id===next+'Nav'))
    if(next==='loans'||next==='bags'){
      const loan=next==='loans'
      slot.append($(loan?'loans':'budgets'))
      $(loan?'loanHome':'budgetHome').click()
    }
    if(next==='settings'){
      const b=get()
      input('themeMode').value=readPref('theme')||'dark'
      input('autoMode').checked=$('autoToggle').getAttribute('aria-pressed')==='true'
      options(b,b.items.filter(a=>a.type==='account'&&own(a)&&enabled(b,a)),'defaultAccount',b.primary)
    }
    window.scrollTo(0,0)
  }
  for(const btn of $('destinations').querySelectorAll('button'))btn.onclick=()=>route(btn.id.slice(0,-3))
  $('gear').onclick=$('moreSettings').onclick=()=>route('settings')
  $('manageTags').onclick=()=>$('tagHome').click()
  $('allMoves').onclick=()=>route('moves')
  nav.addEventListener('directory',()=>route('directory'))
  arrange()
  route('balance')
  return route
}
