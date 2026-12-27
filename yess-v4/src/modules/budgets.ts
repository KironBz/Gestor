import {$,input,pesos,safe} from '../components/ui'
import {amount,enabled,find,own,path,today,type Book,type Item} from '../core/ledger'
import {budget,configure,createBag,monday,pockets,shift,status,summary,type Plan} from '../core/budgets'
import {monthly,policy} from '../core/loans'
import {mountRounds} from './rounds'
import './budgets.css'

const fmt=(d:string)=>new Date(d+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'short'})
const raw=(n:number)=>(n/100).toFixed(2)
const line=(name:string,value:string)=>'<div class="loanLine"><span>'+safe(name)+'</span><strong>'+safe(value)+'</strong></div>'
const names=(items:Item[])=>[...new Set(items.map(x=>x.envelope).filter((x):x is string=>!!x))]
const money=(v:number)=>'<input id="planAmount" inputmode="decimal" placeholder="0.00" value="'+(v?raw(v):'')+'">'
const places=(b:Book)=>b.items.filter(x=>x.type==='account'&&own(x)&&!x.reserved&&enabled(b,x))

export function mountBudgets(get:()=>Book,commit:(b:Book)=>void,entry:(from:string,to?:string,preset?:string)=>void){
  const panel=$<HTMLDialogElement>('budgets'),dialog=$<HTMLDialogElement>('budgetDialog')
  let date=today()
  const open=(d:string)=>{
    date=d
    if(!panel.open)panel.showModal()
    draw()
    panel.querySelector('.fields')!.scrollTop=0
  }
  const rounds=mountRounds(get,commit,form)
  $('budgetHome').onclick=()=>{rounds.reset();open(today())}
  $('thisWeek').onclick=()=>open(today())
  $('weekBack').onclick=()=>open(shift(date,-7))
  $('weekForward').onclick=()=>open(shift(date,7))
  $('addBudget').onclick=()=>edit()
  function form(title:string,html:string,save:()=>void){
    $('budgetTitle').textContent=title
    $('budgetFields').innerHTML=html
    $('budgetError').textContent=''
    $('budgetForm').onsubmit=ev=>{
      ev.preventDefault()
      try{save();dialog.close()}catch(e){$('budgetError').textContent=(e as Error).message}
    }
    dialog.showModal()
    $('budgetFields').scrollTop=0
  }
  $('editWeekly').onclick=()=>{
    const b=get(),{plans,weekly}=budget(b)
    form('Tope semanal','<label>Para repartir de lunes a domingo'+money(weekly)+'</label><p class="help">Aplica a todas las semanas. Es una referencia para planear. Tu saldo y tu límite de compromisos mensuales se mantienen aparte.</p>',()=>{
      commit(configure(b,plans,amount(input('planAmount').value,true)))
    })
  }
  function edit(previous?:Plan,bagName?:string){
    const b=get(),{plans}=budget(b),available=pockets(b),bags=names(available)
    const sources=places(b).filter(a=>!a.parent),free=available.filter(a=>!a.envelope)
    const checks=(list:Item[],key:string)=>list.map((a,i)=>'<label class="tick"><input type="checkbox" id="'+key+i+'">'+safe(path(b,a))+'</label>').join('')
    const selected=(list:Item[],key:string)=>list.filter((_,i)=>input(key+i).checked).map(x=>x.id)
    const choose=previous?'<strong>'+safe(previous.bag)+'</strong>':'<label>Sobre<select id="bagName">'+bags.map(x=>'<option>'+safe(x)+'</option>').join('')+'<option value="">+ Crear sobre</option></select></label>'+
      '<div id="newBag"><label>Nombre<input id="bagTitle" maxlength="50" placeholder="Transporte"></label><em>Crear un apartado en cero en</em>'+checks(sources,'source')+(free.length?'<em>O usar un apartado reservado existente</em>'+checks(free,'free'):'')+'</div>'
    const m=date.slice(0,7)
    form(previous?'Editar presupuesto':'Nuevo presupuesto',choose+'<label>Objetivo del ciclo · MXN'+money(previous?.target||0)+'</label>'+
      '<label>Desde<input id="planStart" type="date" value="'+(previous?.start||date)+'"></label><label>Cubrir hasta el<input type="date" id="planEnd" value="'+(previous?.end||shift(monday(date),27))+'"></label>'+
      '<p class="help">Incluye el saldo que ya guardaste. El plan se reparte entre esta semana y las siguientes. Guardar no mueve dinero.</p>'+
      '<div class="loanBox">'+line('Compromisos · '+m,pesos(monthly(b,m).total))+'<em>Referencia de préstamos, tarjetas y fijos. Límite mensual de '+pesos(policy(b).limit)+'.</em></div>'+
      (previous?'<button type="button" id="removePlan">Eliminar presupuesto</button>':''),()=>{
        const chosen=previous?.bag||input('bagName').value
        const bag=chosen||input('bagTitle').value.trim()
        const next=chosen?b:createBag(b,bag,selected(sources,'source'),selected(free,'free'))
        const p:Plan={id:previous?.id||crypto.randomUUID(),bag,start:input('planStart').value,end:input('planEnd').value,target:amount(input('planAmount').value),accounts:previous?.accounts||pockets(next).filter(x=>x.envelope===bag).map(x=>x.id)}
        commit(configure(next,[...plans.filter(q=>q!==previous),p]))
        if(date<p.start||date>p.end)open(p.start)
      })
    if(previous){
      $('removePlan').onclick=()=>{
        if(confirm('¿Eliminar solo el presupuesto? Se conservan los apartados, el dinero y sus movimientos.')){
          try{commit(configure(b,plans.filter(p=>p!==previous)));dialog.close()}catch(e){$('budgetError').textContent=(e as Error).message}
        }
      }
    }else{
      if(bagName)input('bagName').value=bagName
      const toggle=()=>{$('newBag').hidden=!!input('bagName').value}
      $('bagName').onchange=toggle
      toggle()
    }
  }
  function draw(){
    const b=get(),{weekly,plans}=budget(b),all=pockets(b).filter(a=>a.envelope)
    const d=panel.open?date:today(),start=monday(d),end=shift(start,6)
    const cut=end<today()?end:start>today()?shift(start,-1):today()
    const totals=summary(b,all,cut,start,end)
    const allocated=start>today()?0:totals.weekAdded
    const margin=weekly-Math.max(0,allocated)
    $('budgetHome').innerHTML='<span>Presupuestos y sobres</span><span>'+pesos(summary(b,all,today(),start,end).held)+' guardados ›</span>'
    if(!panel.open)return
    rounds.draw()
    $('weekLabel').textContent=fmt(start)+' – '+fmt(end)+' · '+end.slice(0,4)
    $('thisWeek').hidden=d===today()
    const reference=start>today()?start:end<today()?end:today()
    const active=plans.filter(p=>p.start<=end&&p.end>=start)
    const due=active.reduce((n,p)=>n+status(b,p,reference).suggested,0)
    $('budgetTotals').innerHTML='<div class="loanBox">'+line(margin<0?'Sobre el tope':'Por repartir',pesos(Math.abs(margin)))+
      '<progress max="'+Math.max(1,weekly)+'" value="'+Math.max(0,allocated)+'"></progress>'+line('Apartado neto',pesos(allocated)+' / '+pesos(weekly))+
      line('Utilizado esta semana',pesos(d>today()?0:totals.weekUsed))+
      (d>=today()?line('Aporte sugerido',pesos(due))+(due>margin?'<em>La propuesta supera el margen en '+pesos(due-margin)+'.</em>':''):'')+
      '<em>'+(d>today()?'Proyección con los movimientos registrados. ': '')+'El tope semanal es una guía. No representa saldo disponible.</em></div>'
    const list=$('budgetList')
    const previous=new Map(Array.from(list.querySelectorAll('select'),el=>[el.getAttribute('aria-label'),el.value]))
    list.replaceChildren()
    function card(bag:string,items:Item[],p?:Plan){
      const el=document.createElement('section')
      el.className='loanBox'
      const state=p?status(b,p,reference):undefined
      const snap=p&&reference>p.end?p.end:reference
      const held=summary(b,items,snap,start,end).held
      const amount=state?.suggested||0
      el.innerHTML='<div class="loanLine"><strong>✉️ '+safe(bag)+'</strong><strong>'+pesos(held)+'</strong></div>'+
        (p&&state?'<em>'+fmt(p.start)+' – '+fmt(p.end)+' · '+(reference>p.end?'Cerrado':reference<p.start?'Próximo':'En curso')+'</em>'+
        '<progress max="'+p.target+'" value="'+(held+state.used)+'"></progress>'+line('Objetivo del ciclo',pesos(p.target))+line('Aporte neto del ciclo',pesos(state.added))+line('Utilizado',pesos(state.used))+
        line(state.over?'Exceso de gasto':reference>p.end?'Faltó cubrir':'Falta cubrir',pesos(state.over||state.missing))+
        (state.schedule.length?'<details><summary>Plan semanal · '+pesos(amount)+' sugeridos</summary>'+state.schedule.map(x=>line(fmt(x.day),pesos(x.cents))).join('')+'<em>El primer tramo incluye el resto de la semana. Los centavos sobrantes van primero.</em></details>':''):'<em>Sin presupuesto en la fecha seleccionada</em>')+
        '<hr>'+items.map(a=>line(path(b,a),pesos(summary(b,[a],snap,start,end).held))).join('')
      list.append(el)
      const ops=document.createElement('div')
      ops.className='budgetOps'
      const btn=(label:string,fn:()=>void,primary=false)=>{
        const button=document.createElement('button')
        button.textContent=label
        button.onclick=fn
        if(primary)button.className='primary'
        ops.append(button)
      }
      const usable=items.filter(x=>enabled(b,x))
      if(reference===today()&&usable.length&&(!p||reference<=p.end&&reference>=p.start)){
        const select=document.createElement('select')
        select.setAttribute('aria-label','Apartado de '+bag)
        usable.forEach(x=>select.add(new Option(path(b,x),x.id)))
        const saved=previous.get(select.getAttribute('aria-label'))
        if(saved&&usable.some(a=>a.id===saved))select.value=saved
        if(usable.length>1){
          const label=document.createElement('label')
          label.textContent='Usar apartado'
          label.append(select)
          el.append(label)
        }
        const parent=()=>{
          const a=find(b,select.value),list=places(b)
          return list.find(x=>x.id===a.parent)?.id||list.find(x=>x.id===b.primary)?.id||list[0]?.id
        }
        if(places(b).length){
          btn('Apartar',()=>entry(parent()!,select.value,amount?raw(amount):''),true)
          btn('Liberar',()=>entry(select.value,parent()))
        }
        btn('Gastar',()=>entry(select.value))
      }
      btn(p?'Editar':'+ Presupuesto',()=>edit(p,bag))
      el.append(ops)
    }
    active.forEach(p=>card(p.bag,p.accounts.map(id=>find(b,id)),p))
    for(const bag of names(all)){
      const covered=active.some(p=>p.bag===bag&&(reference!==today()||reference>=p.start&&reference<=p.end))
      if(!covered)card(bag,all.filter(a=>a.envelope===bag))
    }
    if(!list.children.length)list.textContent='Crea un presupuesto para empezar a repartir tu semana.'
    const others=plans.filter(p=>!active.includes(p)).sort((a,b)=>b.end.localeCompare(a.end))
    if(others.length){
      const history=document.createElement('details')
      history.innerHTML='<summary>Otros ciclos · '+others.length+'</summary>'
      for(const p of others){
        const btn=document.createElement('button')
        const past=status(b,p,p.end)
        btn.textContent=p.bag+' · '+p.start+' – '+p.end+(p.end<today()&&past.missing?' · Faltaron '+pesos(past.missing):'')
        btn.onclick=()=>open(p.end<start?p.end:p.start)
        history.append(btn)
      }
      list.append(history)
    }
  }
  return {draw}
}
