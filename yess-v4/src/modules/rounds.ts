import {openServicePlan} from './servicePlan'
import {$,input,pesos,safe} from '../components/ui'
import {amount,today,type Book} from '../core/ledger'
import {month,moveMonth} from '../core/subscriptions'
import {cycle,mark,template,total,type Goal} from '../core/rounds'

const example:Goal[]=[
  {name:'Gasto libre',target:5000,saved:0},{name:'Ahorro',target:3000,saved:0},
  {name:'Suscripciones',target:7000,saved:0},{name:'Deudas',target:10000,saved:0}
]
const raw=(n:number)=>(n/100).toFixed(2)
const label=(m:string)=>new Date(m+'-01T12:00:00').toLocaleDateString('es-MX',{month:'long',year:'numeric'})
type Form=(title:string,html:string,save:()=>void)=>void
export function mountRounds(get:()=>Book,commit:(b:Book)=>void,form:Form){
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
  $('showPockets').onclick=()=>show(false)
  function reset(){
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
      '<p class="help">'+(c?'Los cambios aplican desde la ronda '+(index+1)+' hasta la 4 de '+label(m)+'.':'Ejemplo editable para las cuatro rondas de '+label(m)+'.')+'</p>'+
      '<div id="roundRows"></div><button type="button" id="newGoal">+ Destino</button><strong id="goalSum"></strong><p class="help">Ordena por prioridad con ↑. El total es lo que planeas repartir en cada ronda.</p>',
      ()=>commit(template(b,m,index,read())))
    const list=$('roundRows')
    function sum(){
      try{
        const n=total(read(),'target')
        $('goalSum').textContent=pesos(n)+' por ronda'
      }catch{$('goalSum').textContent='Completa los importes.'}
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
      sum()
    }
    rows.forEach(g=>add(g))
    list.oninput=sum
    $('newGoal').onclick=()=>add()
  }
  function draw(){
    const b=get(),c=cycle(b,m),goals=c?.rounds[index]
    const inherited=c&&!b.cycles?.some(x=>x.month===m)
    host.innerHTML='<div class="loanLine"><button id="prevCycle" aria-label="Mes anterior">‹</button><strong>'+label(m)+'</strong><button id="nextCycle" aria-label="Mes siguiente">›</button></div>'
    for(const [id,step] of [['prevCycle',-1],['nextCycle',1]] as const)$(id).onclick=()=>{m=moveMonth(m,step);index=0;draw()}
    const suggest=document.createElement("button")
    suggest.textContent="Preparar reparto de suscripciones ›"
    suggest.id="roundPlanOpen"
    suggest.onclick=()=>openServicePlan(b,commit,m)
    host.append(suggest)
    const content=document.createElement('div')
    host.append(content)
    if(!goals||!c){
      content.innerHTML='<div class="loanBox"><strong>¿Cómo repartes tu semana?</strong><p>Define cuánto quieres juntar para cada destino. Repite la lista cuatro veces al mes, cada vez desde cero.</p><button class="primary" id="makeRound">Crear plantilla</button></div>'
      $('makeRound').onclick=edit
      return
    }
    const target=total(goals,'target'),saved=total(goals,'saved')
    const all=c.rounds.flat()
    content.innerHTML='<div class="roundTabs" id="roundTabs">'+c.rounds.map((r,i)=>'<button aria-pressed="'+(i===index)+'">R'+(i+1)+(r.every(g=>g.saved>=g.target)?' ✓':'')+'</button>').join('')+'</div>'+
      '<div class="loanBox roundBox"><div class="loanLine"><strong>Ronda '+(index+1)+'</strong><strong>'+pesos(saved)+' / '+pesos(target)+'</strong></div>'+
      '<progress max="'+target+'" value="'+saved+'"></progress><em>'+(target===saved?'Todo distribuido':pesos(target-saved)+' por distribuir')+'</em>'+
      '<div id="roundGoals"></div></div><div id="roundAlert" role="alert"></div>'+
      '<em>Toca el cuadro para completar o desmarcar. Toca el importe para ajustar lo reunido. Esta lista no mueve dinero entre cuentas.</em>'+
      '<div class="loanLine"><button id="editRound">Editar plantilla</button>'+(inherited?'<button id="useRound">Usar este mes</button>':'')+'</div>'+
      '<details class="loanBox"><summary>Mes · '+pesos(total(all,'saved'))+' de '+pesos(total(all,'target'))+'</summary><div id="roundMonth"></div></details>'
    $('roundTabs').querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{index=i;draw()})
    $('editRound').onclick=edit
    if(inherited)$('useRound').onclick=()=>commit(template(b,m,0,goals))
    const stats=new Map<string,Goal[]>()
    for(const g of all){
      const list=stats.get(g.name)??[]
      list.push(g)
      stats.set(g.name,list)
    }
    for(const [name,items] of stats){
      const el=document.createElement('div')
      el.className='loanLine'
      el.innerHTML='<span>'+safe(name)+'</span><strong>'+pesos(total(items,'saved'))+' / '+pesos(total(items,'target'))+'</strong>'
      $('roundMonth').append(el)
    }
    goals.forEach((g,i)=>{
      const el=document.createElement('div'),done=g.saved>=g.target
      el.className='roundLine'
      el.innerHTML='<button class="goalCheck" role="checkbox" aria-checked="'+done+'">'+(done?'✓':g.saved?'−':'')+'</button>'+
        '<button class="goalEdit"><span>'+safe(g.name)+'<em>Meta '+pesos(g.target)+'</em></span><strong>'+pesos(g.saved)+' ›</strong></button>'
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
      }
      $('roundGoals').append(el)
    })
  }
  return {reset,draw}
}
