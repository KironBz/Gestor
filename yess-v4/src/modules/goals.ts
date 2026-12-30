import {estimate,history,priceInfo,summary} from './goalInsights'
import {fundingFields,setupSources,fundingDetail,savingsForm} from './funding'
import {byPriority,level,reorder} from '../core/goals'
import {extras,fillExtras,readExtras,details,grip} from './wishes'
import {acquisitionForm,purchases,type Start} from './acquisitions'
import {dateLabel} from '../components/format'
import {$,input,pesos,safe} from '../components/ui'
import {amount,enabled,find,own,path,today,type Book} from '../core/ledger'
import {active,contribute,report,saveGoal,types,type SavingGoal} from '../core/goals'
import './goals.css'

const val=(id:string)=>input(id).value.trim()
const fmt=(d:string)=>dateLabel(d)
const raw=(n:number)=>(n/100).toFixed(2)
const icon=(g:SavingGoal)=>g.type==='Ahorro'?'🐷':g.type==='Fondo de emergencia'?'🛟':'🛍️'
const tabFor=(g:SavingGoal)=>g.acquisition?2:g.completed||g.archived?3:active(g)?0:1

export function mountSavings(get:()=>Book,commit:(b:Book)=>void,transfer:(from:string,to:string,preset?:string)=>void,start:Start,scenarioKey:()=>string){
  const panel=$<HTMLDialogElement>('savings'),dialog=$<HTMLDialogElement>('savingDialog')
  let tab=0
  const viewKey='yess.wishes.view'
  let grid=matchMedia('(max-width:700px)').matches
  try{grid=(localStorage.getItem(viewKey)??(grid?'grid':'list'))==='grid'}catch{}
  $('wishView').onclick=()=>{
    grid=!grid
    try{localStorage.setItem(viewKey,grid?'grid':'list')}catch{}
    draw()
  }
  $('wishFind').oninput=()=>draw()
  function clear(){input('wishFind').value=''}
  function form(title:string,html:string,save:()=>void){
    $('savingTitle').textContent=title
    $('savingFields').innerHTML=html
    $('savingError').textContent=''
    $('savingForm').onsubmit=ev=>{
      ev.preventDefault()
      try{save();dialog.close()}catch(e){$('savingError').textContent=(e as Error).message}
    }
    dialog.showModal()
    $('savingFields').scrollTop=0
  }
  function store(g:SavingGoal){
    const next=saveGoal(get(),g)
    const prev=tab
    clear()
    tab=tabFor(g)
    try{commit(next)}catch(e){tab=prev;throw e}
  }
  const acquire=(g:SavingGoal)=>acquisitionForm(get,g,form,start,store)
  function edit(g?:SavingGoal){
    const b=get(),goals=b.goals??[]
    const accounts=b.items.filter(a=>a.type==='account'&&own(a)&&(enabled(b,a)||a.id===g?.account))
    const destinations=new Set<string>()
    if(g?.destination)destinations.add(g.destination)
    for(const c of b.cycles??[])for(const r of c.rounds)for(const x of r)destinations.add(x.name)
    form(g?'Editar '+(active(g)?'meta':'deseo'):'Nuevo deseo',
      '<label>Nombre<input id="wishName" maxlength="90" placeholder="Laptop"></label>'+
      '<label>¿Para qué lo quiero?<input id="wishPurpose" maxlength="160" placeholder="Ej. Simulaciones de la escuela"></label>'+
      '<label>Tipo<select id="wishType">'+types.map(t=>'<option>'+t+'</option>').join('')+'</select></label>'+
      '<label><span id="wishLabel">Precio estimado · MXN</span><input id="wishPrice" inputmode="decimal" placeholder="Opcional hasta activar"></label>'+
      '<label id="wishBuyBox">Precio objetivo de compra · MXN<input id="wishBuyAt" inputmode="decimal" placeholder="Opcional"></label>'+
      '<small id="wishSuggest"></small><label>Prioridad<select id="wishLevel"><option>Alta</option><option selected>Media</option><option>Baja</option></select></label>'+
      '<label>Orden dentro del nivel · 1 es primero<input type="number" id="wishPriority" min="1" step="1"></label>'+
      '<label>Fecha deseada (opcional)<input type="date" id="wishDue"></label>'+
      extras(b,g)+
      '<label>Notas<textarea id="wishNote" maxlength="800"></textarea></label>'+
      '<label>Seguimiento<select id="wishAccount"><option value="">Manual</option></select></label>'+fundingFields+
      '<label>Destino de Mi reparto (opcional)<select id="wishRow"><option value="">Sin vínculo</option></select></label>'+
      '<label id="sinceLabel">Desde el mes de<input type="month" id="wishSince"></label><p class="help" id="wishHint"></p>'+
      (!g?'<label class="tick"><input type="checkbox" id="startWish"> Activar como meta ahora</label>':''),
      ()=>{
        const name=val('wishName'),priority=Number(val('wishPriority')),account=val('wishAccount')||undefined,destination=val('wishRow')||undefined
        if(!name||!Number.isSafeInteger(priority)||priority<1)throw Error('Escribe un nombre y una prioridad a partir de 1.')
        if(g?.history?.length&&account)throw Error('Conserva el seguimiento manual para mantener tus aportaciones.')
        store({...g,...readExtras(b,g),id:g?.id??crypto.randomUUID(),name,priority,account,sources:readSources(),destination,since:destination?val('wishSince'):undefined,
          buyAt:val('wishType')==='Compra'&&val('wishBuyAt')?amount(val('wishBuyAt')):undefined,
          type:val('wishType') as SavingGoal['type'],target:val('wishPrice')?amount(val('wishPrice')):0,due:val('wishDue')||undefined,
          note:val('wishNote'),active:g?active(g):input('startWish').checked,archived:false,completed:false})
      })
    if(g)fillExtras(g)
    else input("startWish").disabled=goals.filter(active).length>=5
    function suggest(){
      const high=Number(val('wishPrice').replace(',','.'))>=500
      $('wishSuggest').textContent=g&&active(g)?'':goals.filter(active).length>=5?'Tienes cinco metas activas. Puedes guardarlo como deseo.':
        high?'Por el monto, podrías activarlo como meta. Tú decides.':'Puedes activar una meta escolar de cualquier importe.'
    }
    $('wishPrice').oninput=suggest
    input('wishName').value=g?.name??''
    input('wishType').value=g?.type??types[0]
    input('wishBuyAt').value=g?.buyAt?raw(g.buyAt):''
    input('wishPrice').value=g?.target?raw(g.target):''
    suggest()
    input('wishPriority').value=String(g?.priority||goals.length+1)
    input('wishDue').value=g?.due??''
    input('wishNote').value=g?.note??''
    const acc=$<HTMLSelectElement>('wishAccount'),row=$<HTMLSelectElement>('wishRow')
    accounts.forEach(a=>acc.add(new Option(path(b,a),a.id)))
    destinations.forEach(name=>row.add(new Option(name,name)))
    acc.value=g?.account??''
    acc.disabled=!!g?.history?.length
    row.value=g?.destination??''
    input('wishSince').value=g?.since??today().slice(0,7)
    function hint(){
      $('wishBuyBox').hidden=val('wishType')!=='Compra'
      $('wishLabel').textContent=val('wishType')===types[0]?'Precio estimado · MXN':'Objetivo · MXN'
      $('sinceLabel').hidden=!row.value
      $('wishHint').textContent=acc.value?'Primero se calculan porcentajes del saldo directo. El resto cubre montos fijos por prioridad. Las marcas de reparto son una referencia.':
        row.value?'Las marcas de ese destino se suman al avance manual desde el mes elegido. Evita registrar la misma aportación dos veces.':
        'El avance manual no modifica tus cuentas. Puedes crear destinos en Mi reparto.'
    }
    acc.onchange=row.onchange=$('wishType').onchange=hint
    const readSources=setupSources(b,g,acc)
    hint()
  }
  function add(g:SavingGoal){
    if(g.account){
      const b=get(),a=find(b,g.account)
      if(!enabled(b,a))throw Error('Reactiva la cuenta para aportar.')
      const choices=b.items.filter(x=>x.type==='account'&&x.id!==a.id&&enabled(b,x)&&(own(x)||x.card?.status==='Activa'))
      const source=choices.find(x=>x.id===a.parent)||choices.find(x=>x.id===b.primary)||choices.find(own)||choices[0]
      if(!source)throw Error('Revisa la cuenta de origen.')
      transfer(source.id,a.id)
      return
    }
    form(g.name,'<label>Operación<select id="savingKind"><option>Aportar</option><option>Retirar</option></select></label>'+
      '<label>Importe en pesos<input id="savingAmount" inputmode="decimal"></label><label>Fecha<input id="savingDate" type="date"></label>'+
      '<label>Nota<input id="savingNote" maxlength="160"></label><p class="help">Solo modifica el progreso manual de esta meta.</p>',()=>{
        commit(contribute(get(),g,{date:val('savingDate'),cents:amount(val('savingAmount'))*(val('savingKind')==='Retirar'?-1:1),note:val('savingNote')}))
      })
    input('savingDate').value=input('savingDate').max=today()
  }
  $('savingHome').onclick=()=>show()
  function show(focus?:string){
    const goals=get().goals??[]
    const selected=goals.find(x=>x.id===focus)
    tab=selected?tabFor(selected):goals.some(active)?0:goals.some(g=>g.acquisition)?2:1
    clear()
    $<HTMLDetailsElement>('goalOverview').open=false
    panel.showModal()
    draw()
    panel.querySelector('.fields')!.scrollTop=0
    if(focus)Array.from($('savingList').children).find(el=>(el as HTMLElement).dataset.goal===focus)?.scrollIntoView({block:'start'})
  }
  const overview=$<HTMLDetailsElement>('goalOverview')
  overview.ontoggle=()=>{if(overview.open)summary($('goalStats'),get(),scenarioKey())}
  $('fundSavings').onclick=()=>savingsForm(get(),form,commit)
  $('newWish').onclick=()=>edit()
  $('savingTabs').querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{clear();tab=i;draw()})
  function draw(){
    const b=get(),goals=b.goals??[],count=goals.filter(active).length
    $('savingHome').innerHTML='<span>Metas y deseos</span><span>'+count+' de 5 activas ›</span>'
    if(!panel.open)return
    if(overview.open)summary($('goalStats'),b,scenarioKey())
    $('savingTabs').querySelectorAll('button').forEach((btn,i)=>btn.setAttribute('aria-pressed',String(tab===i)))
    $('fundSavings').hidden=tab!==0||!count
    $('savingCount').textContent=count+' de 5 activas'
    $('savingAlert').textContent=''
    const list=$('savingList')
    list.replaceChildren()
    $('wishTools').hidden=tab===2
    $('wishView').textContent=grid?'☰ Lista':'⊞ Cuadrícula'
    list.classList.toggle('wishGrid',grid&&tab!==2)
    const norm=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    const query=norm(val('wishFind'))
    const rows=goals.filter(g=>tabFor(g)===tab&&(!query||norm([g.name,g.purpose,g.collection,g.shop,g.note,...(b.tags??[]).filter(t=>g.tagIds?.includes(t.id)).map(t=>t.name)].join(' ')).includes(query))).sort(byPriority)
    if(query&&!rows.length){list.textContent='Sin coincidencias en esta sección.';return}
    if(tab===2)return purchases(b,rows,list,acquire,store,n=>savingsForm(b,form,commit,n),transfer)
    if(!rows.length)list.innerHTML='<div class="loanBox">'+['Activa un deseo para empezar a ahorrar.','Anota algo que quieras comprar o una cantidad que quieras ahorrar.','','Aquí aparecerán tus metas cumplidas y los deseos archivados.'][tab]+'</div>'
    for(const g of rows){
      const box=document.createElement('section'),r=report(b,g)
      box.className='loanBox'
      if(g.color)box.style.borderTop='3px solid '+g.color
      const name=g.account?path(b,find(b,g.account)):'Manual'
      const forecast=estimate(b,g,r)
      box.innerHTML='<div class="loanLine"><strong>'+safe(g.emoji||icon(g))+' '+safe(g.name)+'</strong><span>'+level(g)+' · #'+g.priority+'</span></div>'+
        (g.purpose?'<p class="purpose">'+safe(g.purpose)+'</p>':'')+

        (tab===0?'<progress max="'+g.target+'" value="'+Math.max(0,r.saved)+'"></progress><div class="loanLine"><strong>'+pesos(r.saved)+' de '+pesos(g.target)+'</strong></div>'+
        (r.missing?'<em>Faltan '+pesos(r.missing)+'</em><em>'+forecast.brief+'</em>':'<strong>Objetivo alcanzado</strong>'+ (g.account?'<em>Usa Adquirir para vincular la compra o Cumplir para cerrar sin seguimiento.</em>':'')):
        '<strong>'+(g.target?pesos(g.target):'Importe por definir')+'</strong>'+(tab===3?'<em>'+(g.completed?'Cumplida':g.discarded?'Descartada':'Archivada')+'</em>':''))+
        (g.due?'<em>Fecha deseada · '+fmt(g.due)+'</em>':'')+
        (g.buyAt&&g.target&&g.target<=g.buyAt?'<em class="giPrice">Dentro del precio objetivo</em>':'')+
        details(b,g)+forecast.detail+priceInfo(g)+fundingDetail(b,g)+'<em>'+safe(g.type??types[0])+' · '+safe(name)+'</em>'+
        (g.destination?'<em>Mi reparto · '+safe(g.destination)+' · '+pesos(r.marked)+(g.account?' (referencia)':' (incluido)')+'</em>':'')+
        '</details>'
      const ops=document.createElement('div')
      ops.className='budgetOps'
      box.append(ops)
      const button=(label:string,fn:()=>void,primary=false)=>{
        const btn=document.createElement('button')
        btn.textContent=label
        if(primary)btn.className='primary'
        btn.onclick=()=>{try{fn()}catch(e){$('savingAlert').textContent=(e as Error).message;$('savingAlert').scrollIntoView()}}
        ops.append(btn)
      }
      if((!g.type||g.type==='Compra')&&!g.archived)button(g.completed?'Vincular compra':'Adquirir',()=>acquire(g))
      if(tab===3)button('Volver a Deseos',()=>store({...g,archived:false,discarded:false,completed:false,active:false,final:undefined}))
      else{
        if(active(g)){
          button(g.account?'Transferir':'Aportar',()=>{
            if(!g.sources||g.sources.length<2)return add(g)
            form('Elegir destino','<label>Cuenta de la meta<select id="goalTransfer"></select></label>',()=>add({...g,account:val('goalTransfer')}))
            for(const s of g.sources)$<HTMLSelectElement>('goalTransfer').add(new Option(path(b,find(b,s.account)),s.account))
          },true)
          if(!r.missing)button('Cumplir',()=>store({...g,active:false,completed:true,final:r.saved}))
          button('Volver a Deseos',()=>store({...g,active:false}))
        }else button('Activar',()=>store({...g,active:true}),true)
        button('Editar',()=>edit(g))
        button('Archivar',()=>store({...g,archived:true,active:false}))
        if(!active(g)){
          button('Descartar',()=>store({...g,archived:true,discarded:true,active:false}))
          box.querySelector('.wishInfo')!.append(ops.lastChild!)
        }
        if(!query)grip(box,g,rows,id=>{
          try{commit(reorder(get(),g.id,id))}catch(e){$('savingAlert').textContent=(e as Error).message}
        })
      }
      if(grid&&rows.length>1){
        const info=box.querySelector('.wishInfo')!
        for(const btn of Array.from(ops.children))if(!btn.classList.contains('primary'))info.append(btn)
      }
      history(box,g,r)
      box.dataset.goal=g.id
      list.append(box)
    }
  }
  return {draw,show}
}
