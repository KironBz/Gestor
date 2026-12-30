import {input,pesos,safe} from '../components/ui'
import {dateLabel} from '../components/format'
import type {Book} from '../core/ledger'
import {level,type SavingGoal} from '../core/goals'

const attr=(s:string)=>safe(s).replaceAll('"','&quot;')
const read=(id:string)=>input(id).value.trim()||undefined
const tags=(b:Book,g?:SavingGoal)=>(b.tags??[]).filter(t=>!t.archived||g?.tagIds?.includes(t.id))
export function extras(b:Book,g?:SavingGoal){
  const collections=new Set(b.goals?.map(x=>x.collection).filter(Boolean))
  return '<details class="wishExtras"><summary>Personalizar y organizar</summary>'+
    '<label>Colección<input list="collections" id="wishCollection" maxlength="50" placeholder="Universidad"></label><datalist id="collections">'+
    [...collections].map(x=>'<option value="'+attr(x!)+'"></option>').join('')+'</datalist>'+
    '<label>Emoji<input id="wishEmoji" maxlength="16" placeholder="💻"></label>'+
    '<label>Color<select id="wishColor"><option value="">Del tema</option>'+
    ['#87bfff','#77dbb9','#efb271','#cb9ce6','#ef8790'].map((v,i)=>'<option value="'+v+'">'+['🔵 Azul','🟢 Menta','🟠 Ámbar','🟣 Amatista','🔴 Coral'][i]+'</option>').join('')+'</select></label>'+
    '<label>Tienda<input id="wishShop" maxlength="90"></label><label>Enlace al producto<input type="url" id="wishUrl" placeholder="https://" maxlength="2048"></label>'+
    (tags(b,g).length?'<small>Hasta dos etiquetas</small>':'')+tags(b,g).map((t,i)=>'<label class="tick"><input id="wishTag'+i+'" type="checkbox" '+(g?.tagIds?.includes(t.id)?'checked':'')+'>'+safe(t.emoji+' '+t.name)+'</label>').join('')+'</details>'
}
export function fillExtras(g:SavingGoal){
  input('wishLevel').value=level(g)
  input('wishPurpose').value=g.purpose??''
  input('wishCollection').value=g.collection??''
  input('wishEmoji').value=g.emoji??''
  input('wishColor').value=g.color??''
  input('wishShop').value=g.shop??''
  input('wishUrl').value=g.url??''
}
export function readExtras(b:Book,g?:SavingGoal){
  return {purpose:read('wishPurpose'),level:read('wishLevel') as SavingGoal['level'],collection:read('wishCollection'),
    emoji:read('wishEmoji'),color:read('wishColor'),shop:read('wishShop'),url:read('wishUrl'),
    tagIds:tags(b,g).filter((_,i)=>input('wishTag'+i).checked).map(t=>t.id)}
}
export function details(b:Book,g:SavingGoal){
  const info=[g.collection,g.shop,...tags(b,g).filter(t=>g.tagIds?.includes(t.id)).map(t=>t.emoji+' '+t.name)].filter(Boolean).join(' · ')
  return '<details class="wishInfo"><summary>Detalles</summary>'+
    (info?'<p>'+safe(info)+'</p>':'')+(g.url?'<a href="'+attr(g.url)+'" target="_blank" rel="noopener noreferrer">Ver producto ↗</a>':'')+
    (g.note?'<p class="help">'+safe(g.note)+'</p>':'')+
    (g.prices?.length?'<strong>Precios registrados</strong>'+[...g.prices].reverse().map(x=>'<em>'+dateLabel(x.date)+' · '+pesos(x.cents)+'</em>').join(''):'')
}
export function grip(box:HTMLElement,g:SavingGoal,rows:SavingGoal[],move:(id:string)=>void){
  const group=rows.filter(x=>level(x)===level(g)),i=group.indexOf(g)
  if(group.length<2)return
  const handle=document.createElement('button')
  handle.className='wishGrip'
  handle.setAttribute('aria-label','Ordenar '+g.name)
  handle.textContent='⠿'
  box.querySelector('.loanLine')!.prepend(handle)
  let target:HTMLElement|undefined
  const reset=()=>{target?.classList.remove('wishDrop');target=undefined;handle.classList.remove('moving')}
  handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);handle.classList.add('moving')}
  handle.onpointermove=e=>{
    if(!handle.hasPointerCapture(e.pointerId))return
    target?.classList.remove('wishDrop')
    target=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-goal]')??undefined
    if(target!==box)target?.classList.add('wishDrop')
  }
  handle.onpointerup=()=>{const id=target?.dataset.goal;reset();if(id&&id!==g.id)move(id)}
  handle.onlostpointercapture=handle.onpointercancel=reset
  const info=box.querySelector('.wishInfo')!
  for(const dir of [-1,1]){
    const other=group[i+dir]
    if(!other)continue
    const btn=document.createElement('button')
    btn.textContent=dir<0?'↑ Subir':'↓ Bajar'
    btn.onclick=()=>move(other.id)
    info.append(btn)
  }
  handle.onclick=()=>{if(!info.hasAttribute('open'))info.setAttribute('open','')}
}
