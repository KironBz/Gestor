import {historyPanel} from './roundHistory'
import {adviceForm,exampleAdvice} from './roundAdvice'
import {copyForm,distributeForm,januaryRounds,label,type Form} from './repartition'
import {openServicePlan} from './servicePlan'
import {$,input,pesos,safe} from '../components/ui'
import {amount,today,type Book} from '../core/ledger'
import {month,moveMonth} from '../core/subscriptions'
import {cycle,mark,template,total,type RoundScope,type Goal} from '../core/rounds'

const example:Goal[]=[
  {name:'Gasto libre',target:5000,saved:0},{name:'Ahorro',target:3000,saved:0},
  {name:'Suscripciones',target:7000,saved:0},{name:'Deudas',target:10000,saved:0}
]
const raw=(n:number)=>(n/100).toFixed(2)
export function mountRounds(real:()=>Book,save:(b:Book)=>void,form:Form){
  let sample:Book|undefined
  const get=()=>sample??real()
  function commit(b:Book){
    if(sample){sample=b;draw()}
    else save(b)
  }
  let m=month(today()),index=0
  const host=$('roundPanel')
  function show(on:boolean){
    host.hidden=!on
    $('pocketPanel').hidden=on
    $('showRounds').setAttribute('aria-pressed',String(on))
    $('showPockets').setAttribute('aria-pressed',String(!on))
    host.parentElement!.scrollTop=0
  }
  $('showRounds').onclick=()=>show(true)
  $('showPockets').onclick=()=>{if(sample){reset();draw()}show(false)}
  function reset(){
    sample=undefined
    m=month(today())
    const rounds=cycle(get(),m)?.rounds??[]
    index=0
    rounds.forEach((goals,i)=>{if(goals.some(g=>g.saved))index=i})
    show(true)
  }
  function edit(){
    const b=get(),c=cycle(b,m)
    const rows=c?.rounds[index]??example
    const read=()=>Array.from($('roundRows').children,el=>({
      name:el.querySelector<HTMLInputElement>('.goalName')!.value.trim(),
      target:amount(el.querySelector<HTMLInputElement>('.goalAmount')!.value),saved:0
    }))
    form(c?'Editar reparto':'Crear reparto',
      (c?'<label>Aplicar en '+label(m)+'<select id="roundScope"><option value="one">Solo R'+(index+1)+'</option>'+
        (index<3?'<option value="remaining" selected>Desde R'+(index+1)+' hasta R4</option>':'')+
        (index?'<option value="all">Las cuatro rondas</option>':'')+'</select></label><p class="help">Se conservan los importes reunidos en cada destino.</p>':
        '<label>Plantilla inicial<select id="roundPreset"><option value="base">Ejemplo general · $250</option><option value="jan">Ejemplo de enero · $250</option></select></label><p class="help">Se repite en las cuatro rondas de '+label(m)+'. Cambiar de ejemplo sustituye esta lista sin guardar.</p>')+
      '<div id="roundRows"></div><button type="button" id="newGoal">+ Destino</button><strong id="goalSum"></strong><p class="help">Ordena por prioridad con ↑. El total es lo que planeas repartir en cada ronda.</p>',
      ()=>commit(template(b,m,index,read(),scope())))
    function scope():RoundScope{return c?input('roundScope').value as RoundScope:'all'}
    const list=$('roundRows')
    function sum(){
      try{
        const n=total(read(),'target')
        const range=scope()
        const projected=c?c.rounds.reduce((sum,r,i)=>{
          const replace=range==='all'||i===index||range==='remaining'&&i>index
          return sum+(replace?n:total(r,'target'))
        },0):4*n
        $('goalSum').textContent=pesos(n)+' por ronda · '+pesos(projected)+' en el mes'
      }catch(e){$('goalSum').textContent=(e as Error).message}
    }
    function add(g?:Goal){
      const el=document.createElement('div')
      el.className='roundEdit'
      el.innerHTML='<input class="goalName" aria-label="Destino" placeholder="Destino" maxlength="60"><input class="goalAmount" aria-label="Objetivo en pesos" placeholder="MXN" inputmode="decimal"><button type="button" aria-label="Subir prioridad">↑</button><button type="button" aria-label="Quitar destino">×</button>'
      const [name,value]=el.querySelectorAll('input')
      name!.value=g?.name??''
      value!.value=g?raw(g.target):''
      const [up,remove]=el.querySelectorAll('button')
      up!.onclick=()=>{if(el.previousElementSibling)list.insertBefore(el,el.previousElementSibling)}
      remove!.onclick=()=>{el.remove();sum()}
      list.append(el)
    }
    rows.forEach(g=>add(g))
    sum()
    list.oninput=sum
    if(c)$('roundScope').onchange=sum
    else $('roundPreset').onchange=()=>{
      const initial=input('roundPreset').value==='jan'?januaryRounds().cycles![0]!.rounds[1]!:example
      list.replaceChildren()
      initial.forEach(g=>add(g))
      sum()
    }
    $('newGoal').onclick=()=>{add();sum()}
  }
  function draw(){
    const b=get(),c=cycle(b,m),goals=c?.rounds[index]
    const inherited=c&&!b.cycles?.some(x=>x.month===m)
    host.innerHTML='<div class="loanLine"><button id="prevCycle" aria-label="Mes anterior">‹</button><strong>'+label(m)+'</strong><button id="nextCycle" aria-label="Mes siguiente">›</button></div>'
    for(const [id,step] of [['prevCycle',-1],['nextCycle',1]] as const)$(id).onclick=()=>{m=moveMonth(m,step);index=0;draw()}
    host.classList.toggle('roundDemo',!!sample)
    const tools=document.createElement('div')
    tools.className='roundTools'
    function button(id:string,text:string,fn:()=>void){
      const el=document.createElement('button')
      el.id=id;el.textContent=text;el.onclick=fn
      tools.append(el)
    }
    function exampleMonth(){
      sample=januaryRounds()
      m='2027-01';index=0;draw()
    }
    if(sample){
      $('prevCycle').hidden=$('nextCycle').hidden=true
      host.insertAdjacentHTML('beforeend','<div class="exampleNotice"><strong>Demo · $250 por ronda</strong><small>'+(c?.closedOn?'Mes de prueba cerrado.':'Prueba pasar $5 de Ahorro a Suscripciones.')+' Al salir se descartan los cambios.</small></div>')
      button('resetRoundsDemo','Reiniciar',exampleMonth)
      button('leaveRoundsDemo','Salir de la demo',()=>{reset();draw()})
    }else{
      button('tryRounds','Probar reparto de enero',exampleMonth)
      if(b.cycles?.some(x=>x.month!==m)&&!c?.rounds.some(r=>total(r,'saved')))
        button('copyCycle','Copiar otro mes',()=>copyForm(b,m,form,commit))
      button('roundPlanOpen','Preparar reparto de suscripciones ›',()=>openServicePlan(b,commit,m))
    }
    const history=()=>historyPanel(host,b,m,!!sample,form,commit,next=>{
      m=next;index=0;draw();host.parentElement!.scrollTop=0
    })
    if(c?.closedOn){
      if(sample)host.append(tools)
      history()
      return
    }
    const plan=document.createElement('button')
    plan.id='prepareAdvice'
    plan.textContent=sample?'Probar sugerencia con deudas y metas':'Sugerir reparto del mes'
    plan.onclick=()=>{
      try{
        if(sample)adviceForm(exampleAdvice(),'2027-01',form,()=>{},true)
        else adviceForm(b,m,form,commit)
      }catch(e){
        form('Revisar reparto','<p class="help">'+safe((e as Error).message)+'</p>',()=>{})
        $('saveBudget').textContent='Cerrar'
      }
    }
    host.append(plan)
    if(sample||!goals)host.append(tools)
    if(inherited)host.insertAdjacentHTML('beforeend','<small class="roundNote">Propuesta basada en la última ronda anterior. Se guarda al marcar o editar este mes.</small>')
    const content=document.createElement('div')
    host.append(content)
    if(!sample&&goals)host.append(tools)
    history()
    if(!goals||!c){
      content.innerHTML='<div class="loanBox"><strong>¿Cómo repartes tu semana?</strong><p>Define cuánto quieres juntar para cada destino. Repite la lista cuatro veces al mes, cada vez desde cero.</p><button class="primary" id="makeRound">Crear plantilla</button></div>'
      $('makeRound').onclick=edit
      return
    }
    const target=total(goals,'target'),saved=total(goals,'saved')
    const all=c.rounds.flat()
    const doneCount=goals.filter(g=>g.saved>=g.target).length
    const subtitle=target!==saved?pesos(target-saved)+' por distribuir':doneCount===goals.length?'Todo distribuido':'Total repartido · revisa los destinos pendientes'
    const canMove=goals.length>1&&saved>0
    content.innerHTML='<div class="roundTabs" id="roundTabs">'+c.rounds.map((r,i)=>'<button aria-pressed="'+(i===index)+'">R'+(i+1)+(r.every(g=>g.saved>=g.target)?' ✓':'')+'</button>').join('')+'</div>'+
      '<div class="loanBox roundBox"><div class="loanLine"><strong>Ronda '+(index+1)+'</strong><strong>'+pesos(saved)+' / '+pesos(target)+'</strong></div>'+
      '<progress aria-label="Reunido en la ronda" max="'+target+'" value="'+saved+'"></progress><div class="loanLine"><em>'+subtitle+'</em><small>'+doneCount+' de '+goals.length+'</small></div>'+
      '<div id="roundGoals"></div>'+(canMove?'<button id="redistribute" class="roundMove">Redistribuir</button>':'')+'</div><div id="roundAlert" role="alert"></div>'+
      '<em>Toca el cuadro para completar o desmarcar. Toca el importe para ajustar lo reunido. Esta lista no mueve dinero entre cuentas.</em>'+
      '<div class="loanLine"><button id="editRound">Editar plantilla</button>'+(inherited?'<button id="useRound">Usar este mes</button>':'')+'</div>'+
      '<details class="loanBox"><summary>Mes · '+pesos(total(all,'saved'))+' de '+pesos(total(all,'target'))+'</summary><div id="roundMonth"></div></details>'
    $('roundTabs').querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{index=i;draw()})
    if(canMove)$('redistribute').onclick=()=>distributeForm(b,m,index,form,commit)
    $('editRound').onclick=edit
    if(inherited)$('useRound').onclick=()=>commit(template(b,m,0,goals))
    $('roundMonth').innerHTML='<progress aria-label="Reunido en el mes" max="'+total(all,'target')+'" value="'+total(all,'saved')+'"></progress>'
    const stats=new Map<string,Goal[]>()
    for(const g of all){
      const list=stats.get(g.name.trim().toLowerCase())??[]
      list.push(g)
      stats.set(g.name.trim().toLowerCase(),list)
    }
    for(const items of stats.values()){
      const name=items[0]!.name
      const el=document.createElement('div')
      el.className='loanLine'
      el.innerHTML='<span>'+safe(name)+'</span><strong>'+pesos(total(items,'saved'))+' / '+pesos(total(items,'target'))+'</strong>'
      $('roundMonth').append(el)
    }
    goals.forEach((g,i)=>{
      const el=document.createElement('div'),done=g.saved>=g.target
      el.className='roundLine'
      const delta=g.saved-g.target
      const state=delta>0?'Sobran '+pesos(delta):delta===0?'Completo':g.saved?'Faltan '+pesos(-delta):''
      el.dataset.state=done?'done':g.saved?'partial':'empty'
      el.innerHTML='<button class="goalCheck" role="checkbox" aria-checked="'+done+'">'+(done?'✓':g.saved?'−':'')+'</button>'+
        '<button class="goalEdit"><span>'+safe(g.name)+'<em>Meta '+pesos(g.target)+'</em>'+(state?'<small>'+state+'</small>':'')+'</span><strong>'+pesos(g.saved)+' ›</strong></button>'
      const [check,adjust]=el.querySelectorAll('button')
      check!.setAttribute('aria-label',g.name)
      const set=(n:number)=>commit(mark(b,m,index,i,n))
      check!.onclick=()=>{
        try{set(done?0:g.target)}catch(e){$('roundAlert').textContent=(e as Error).message}
      }
      adjust!.onclick=()=>{
        form(g.name,'<p class="help">Ronda '+(index+1)+' · Meta '+pesos(g.target)+' · Reunido '+pesos(g.saved)+'</p>'+
          '<label>Actualizar avance<select id="goalMode"><option value="add">Sumar aportación</option><option value="set">Cambiar total reunido</option><option value="sub">Retirar del reparto</option></select></label>'+
          '<label>Importe en pesos<input id="roundValue" inputmode="decimal" placeholder="0.00"></label><p class="help">Puedes repartir hasta '+pesos(target-saved)+' más en esta ronda. Desmarcar devuelve todo el importe al reparto.</p>',()=>{
            const mode=input('goalMode').value
            const value=amount(input('roundValue').value,mode==='set')
            const next=mode==='add'?g.saved+value:mode==='sub'?g.saved-value:value
            if(next<0)throw Error('El total reunido no puede ser negativo.')
            set(next)
          })
        const preview=document.createElement('div')
        preview.className='loanLine'
        preview.id='roundPreview'
        $('roundValue').parentElement!.after(preview)
        function showValue(){
          const mode=input('goalMode').value
          try{
            const value=amount(input('roundValue').value,true)
            const result=mode==='set'?value:g.saved+(mode==='add'?value:-value)
            const remaining=target-saved+g.saved-result
            preview.textContent=value<0||result<0?'Revisa el importe.':remaining<0?'Faltan '+pesos(-remaining)+' en esta ronda.':
              'Quedarán '+pesos(result)+' en '+g.name+' y '+pesos(remaining)+' por distribuir.'
          }catch{preview.textContent=''}
        }
        $('goalMode').onchange=$('roundValue').oninput=showValue
      }
      $('roundGoals').append(el)
    })
  }
  return {reset,draw}
}
