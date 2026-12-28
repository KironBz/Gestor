import {readPref,savePref} from '../components/format'
import {$,input} from '../components/ui'
import './privacy.css'

const money='input:is([inputmode="decimal"],[inputmode="none"],[data-money="yes"])'
export function mountPrivacy(render:()=>void){
  const root=document.documentElement,eye=$('eye'),hide=input('hideAmounts'),reports=input('codeReports')
  function conceal(){
    document.querySelectorAll('[data-reveal]').forEach(el=>el.removeAttribute('data-reveal'))
  }
  function apply(hidden:boolean){
    conceal()
    root.dataset.amounts=hidden?'hidden':'shown'
    hide.checked=hidden
    const title=hidden?'Mostrar importes':'Ocultar importes'
    eye.setAttribute('aria-label',title)
    eye.title=title
    eye.setAttribute('aria-pressed',String(hidden))
  }
  function change(hidden:boolean){
    apply(hidden)
    savePref('amounts',hidden?'hidden':'shown')
    $('message').hidden=true
    render()
  }
  apply(readPref('amounts')==='hidden')
  eye.onclick=()=>change(!hide.checked)
  hide.onchange=()=>change(hide.checked)
  reports.checked=readPref('coded')==='yes'
  reports.onchange=()=>savePref('coded',reports.checked?'yes':'no')

  // Autofocus and automatic suggestions never reveal a prefilled field.
  function reveal(el:EventTarget|null){
    if(!hide.checked||!(el instanceof HTMLInputElement)||!el.matches(money))return
    conceal()
    el.dataset.reveal='yes'
  }
  $('pad').addEventListener('pointerdown',event=>{
    if(hide.checked&&document.activeElement?.matches(money))event.preventDefault()
  })
  document.addEventListener('click',ev=>reveal(ev.target),true)
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Enter'&&ev.target instanceof HTMLInputElement&&ev.target.matches(money)&&hide.checked&&!ev.target.dataset.reveal){
      ev.preventDefault();reveal(ev.target)
    }
  },true)
  document.addEventListener('input',ev=>{if(ev.isTrusted)reveal(ev.target)},true)
  document.addEventListener('focusout',ev=>{
    if(ev.target instanceof HTMLInputElement)delete ev.target.dataset.reveal
  },true)
  document.addEventListener('close',conceal,true)
  window.addEventListener('blur',conceal)
}
