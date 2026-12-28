import {$,input,pesos,safe} from '../components/ui'
import {dateLabel,readPref} from '../components/format'
import {balances,today,type Book} from '../core/ledger'
import {facts} from '../core/statistics'
import {calendar} from '../core/calendar'
import {shift} from '../core/budgets'
import {moveMonth} from '../core/subscriptions'
import {onDay} from '../core/cards'
import './overview.css'

export function summary(b:Book,date:string,monday:boolean){
  const offset=(new Date(date+'T12:00:00Z').getUTCDay()+(monday?6:0))%7
  const start=shift(date,-offset),month=date.slice(0,7),previous=moveMonth(month,-1)
  const until=onDay(previous,Number(date.slice(-2)))
  let income=0,expense=0,current=0,last=0
  for(const f of facts(b)){
    if(f.date>date)continue
    if(f.date>=start){
      if(f.income)income+=f.amount
      else expense+=f.amount
    }
    if(f.date.startsWith(month))current+=f.income?f.amount:-f.amount
    if(f.date.startsWith(previous)&&f.date<=until)last+=f.income?f.amount:-f.amount
  }
  return {start,income,expense,current,last,until}
}
function palettes(){
  const dlg=$<HTMLDialogElement>('colorPicker'),hex=input('hexValue')
  const tones=['#699bf6','#346adc','#275089','#0d9bb8','#31b7a4','#218562','#85ad44','#d5a23a','#e88b44','#ee6556','#d64d77','#e88aba','#a76fc7','#8054dc','#78625c','#ae7b51','#976943','#64748b','#374151','#dddfeb']
  let target:HTMLInputElement
  function preview(){
    const value=hex.value.trim().replace(/^#/,'')
    const valid=/^[a-f\d]{6}$/i.test(value)
    $('colorNote').textContent=valid?'':'Usa seis dígitos, por ejemplo #A76FC7.'
    for(const btn of $('swatches').querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.title==='#'+value.toLowerCase()))
    hex.style.borderLeft=valid?'24px solid #'+value:''
    return valid?'#'+value:''
  }
  for(const tone of tones){
    const btn=document.createElement('button')
    btn.style.background=tone;btn.title=tone;btn.setAttribute('aria-label',tone)
    btn.onclick=()=>{hex.value=tone;preview()}
    $('swatches').append(btn)
  }
  hex.oninput=preview
  $('useColor').onclick=()=>{
    const value=preview()
    if(!value)return
    target.value=value
    for(const name of ['input','change'])target.dispatchEvent(new Event(name,{bubbles:true}))
    dlg.close()
  }
  for(const field of document.querySelectorAll<HTMLInputElement>('input[type=color]')){
    const open=()=>{target=field;hex.value=field.value;preview();dlg.showModal()}
    field.onclick=ev=>{
      if(matchMedia('(max-width:960px), (pointer:coarse)').matches){ev.preventDefault();open()}
    }
    const btn=document.createElement('button')
    btn.type='button';btn.className='colorShortcut';btn.textContent='Paleta y HEX'
    btn.onclick=open
    field.after(btn)
  }
}
export function mountOverview(get:()=>Book){
  palettes()
  const tabs=Array.from($('overviewNav').querySelectorAll('button'))
  const hero=$('overview'),alt=$('heroAlt')
  const create=$('new')
  create.setAttribute('aria-label','Nuevo movimiento')
  document.body.append(create)
  let index=0,x=0,y=0
  const choose=(i:number)=>{index=(i+tabs.length)%tabs.length;draw()}
  tabs.forEach((btn,i)=>btn.onclick=()=>choose(i))
  hero.addEventListener('touchstart',ev=>{
    x=ev.touches[0]!.clientX;y=ev.touches[0]!.clientY
  },{passive:true})
  hero.addEventListener('touchend',ev=>{
    const t=ev.changedTouches[0]!,dx=t.clientX-x
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(t.clientY-y)*1.5)choose(index+(dx<0?1:-1))
  },{passive:true})
  let lastBook:Book|undefined,cache:ReturnType<typeof summary>,lastKey=''
  function draw(){
    const b=get(),d=today(),monday=readPref('weekStart')==='Lunes'
    if(b!==lastBook||lastKey!==d+String(monday)){
      cache=summary(b,d,monday);lastBook=b;lastKey=d+String(monday)
    }
    const {start,income,expense,current,last,until}=cache
    const metric=(name:string,n:number,style='')=>'<span>'+name+'<strong class="'+style+'">'+pesos(n)+'</strong></span>'
    const week=metric('Ingresos',income,'positive')+metric('Gastos',expense,'negative')
    $('weekly').innerHTML='<span>Esta semana<small>'+dateLabel(start)+' – '+dateLabel(d)+'</small></span>'+week+metric('Diferencia',income-expense)
    $('heroMoney').hidden=index!==0
    $('weekly').hidden=index===1
    alt.hidden=index===0
    tabs.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(index===i)))
    if(index===1)alt.innerHTML='Esta semana · '+dateLabel(start)+' – '+dateLabel(d)+'<h2>'+pesos(income-expense)+'</h2><div>'+week+'</div>'
    if(index===2){
      const events=calendar(b,d,shift(d,365),d,true).filter(r=>r.kind==='pay'||r.kind==='renew'&&r.date>=d)
      const next=events[0]
      alt.innerHTML=next?(next.date<d?'Pago vencido':'Próximo '+(next.kind==='renew'?'cargo':'pago'))+' · '+dateLabel(next.date)+'<h2>'+pesos(next.cents)+'</h2><span>'+safe(next.title+' · '+next.info)+'</span>':
        'Próximos 12 meses<h3>Sin pagos programados</h3>'
    }
    if(index===3)alt.innerHTML='Ingresos menos gastos · Mes en curso<h2>'+pesos(current)+'</h2><div>'+metric('Anterior al '+dateLabel(until),last)+metric('Variación',current-last)+'</div>'
    if(index===0)alt.replaceChildren()
    const {total,available}=balances(b)
    $('ownAmount').textContent=$('view').textContent?.startsWith('Disponible')?'Total propio · '+pesos(total):'Disponible · '+pesos(available)
  }
  return draw
}
