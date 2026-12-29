import {$,input,pesos,safe} from '../components/ui'
import {amount,balances,path,today,type Book} from '../core/ledger'
import {chain,income,month,moveMonth} from '../core/subscriptions'
import {applyPlan,includes,needs,planFor,proposal,unlink,type PlanLink} from '../core/servicePlan'
import {cycle} from '../core/rounds'
import {pockets} from '../core/budgets'
import {dateLabel} from '../components/format'
import './servicePlan.css'

const raw=(n:number)=>(n/100).toFixed(2)
export function openServicePlan(b:Book,commit:(book:Book)=>void,period?:string){
  const dialog=$<HTMLDialogElement>('svcPlan')
  const m=period&&period>month(today())?period:moveMonth(today(),1)
  const list=$<HTMLSelectElement>('planDestination'),all=input('planAll'),unit=input('planUnit')
  const links=planFor(b,m),rows=cycle(b,m)?.rounds[0]||[]
  const names=new Set([...rows.map(g=>g.name),...links.map(l=>l.destination)])
  if(![...names].some(x=>x.toLowerCase()==='suscripciones'))names.add('Suscripciones')
  list.replaceChildren(...[...names].map(n=>new Option(n,n)))
  list.value=links[0]?.destination||[...names].find(x=>x.toLowerCase()==='suscripciones')!
  $('planTitle').textContent='Preparar reparto · '+m
  const picker=$('planPick'),output=$('planPreview'),error=$('planError')
  const services=new Map(b.subscriptions?.filter(s=>!s.until&&!income(s)).map(s=>[chain(s),s.name]))
  const funds=balances(b).balance,available=pockets(b)
  const items=needs(b,m)
  for(const item of items)if(!services.has(item.id))services.set(item.id,item.name)
  const controls=new Map<string,{check:HTMLInputElement,box:HTMLElement,account:HTMLSelectElement,value:HTMLInputElement}>()
  function read(){
    const l:PlanLink={destination:list.value,all:all.checked,unit:Number(unit.value),ids:[],reserves:[]}
    for(const [id,c] of controls){
      c.check.disabled=all.checked
      if(!all.checked&&c.check.checked)l.ids.push(id)
      const annual=items.find(i=>i.id===id&&i.annual)
      c.box.hidden=!annual||!includes(l,id)
      if(!c.box.hidden&&annual&&c.value.value.trim()&&Number(c.value.value)!==0){
        if(!c.account.value)throw Error('Elige el apartado que contiene la reserva.')
        l.reserves.push({series:id,date:annual.date,pocket:c.account.value,cents:amount(c.value.value)})
      }
    }
    return l
  }
  function preview(){
    error.textContent=''
    output.replaceChildren()
    try{
      const l=read()
      const p=proposal(b,m,l,links.filter(x=>x.destination!==list.value))
      const prior=rows.find(r=>r.name===l.destination)?.target||0
      output.innerHTML='<strong>'+pesos(p.monthly)+' al mes · '+pesos(p.target)+' por ronda</strong><em>Antes '+pesos(prior)+' por ronda · Extra por redondeo '+pesos(p.target*4-p.monthly)+'</em>'+
        p.lines.map(x=>'<em>'+safe(x.name)+' · '+pesos(x.monthly)+(x.annual?' al mes hasta '+dateLabel(x.date)+' · '+pesos(x.cents)+' menos '+pesos(x.reserved)+' en '+x.months+' mes(es)':'')+'</em>').join('')
      if(!p.target)output.append('Sin importe pendiente. Aplicar retira este destino del mes elegido.')
    }catch(e){error.textContent=(e as Error).message}
  }
  function populate(){
    const link=links.find(x=>x.destination===list.value)
    $('planForget').hidden=!link
    unit.value=String(link?.unit||1)
    all.checked=link?.all??!links.length
    controls.clear()
    picker.replaceChildren()
    for(const [id,name] of services){
      const label=document.createElement('label'),check=document.createElement('input')
      check.type='checkbox'
      check.checked=!!link?.ids.includes(id)
      label.className='planChoice'
      label.append(check,name)
      const box=document.createElement('div')
      box.className='planReserve'
      box.innerHTML='<label>Apartado del sobre<select></select></label><label>Reservado solo para este cobro<input placeholder="0.00" inputmode="decimal"></label>'
      const account=box.querySelector('select')!,value=box.querySelector('input')!
      account.add(new Option('Sin reserva',''))
      for(const a of available)account.add(new Option((a.envelope?a.envelope+' · ':'')+path(b,a)+' · '+pesos(funds[a.id]||0),a.id))
      const r=link?.reserves.find(r=>r.series===id&&items.some(x=>x.id===id&&x.date===r.date))
      if(r){account.value=r.pocket;value.value=raw(r.cents)}
      controls.set(id,{check,box,account,value})
      picker.append(label,box)
    }
    preview()
  }
  list.onchange=populate
  all.onchange=unit.onchange=picker.oninput=preview
  $('planSave').onclick=()=>{
    try{
      const l=read()
      const next=applyPlan(b,m,l)
      if(!confirm('¿Aplicar el objetivo de '+list.value+' a las cuatro rondas de '+m+'?'))return
      commit(next)
      dialog.close()
    }catch(e){error.textContent=(e as Error).message}
  }
  $('planForget').onclick=()=>{
    try{commit(unlink(b,m,list.value));dialog.close()}catch(e){error.textContent=(e as Error).message}
  }
  populate()
  dialog.showModal()
  dialog.querySelector('.fields')!.scrollTop=0
}
