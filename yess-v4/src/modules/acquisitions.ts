import {acquisitionReport,indirect,role,type Acquisition} from '../core/acquisitions'
import {find,path,today,type Book,type Entry} from '../core/ledger'
import type {SavingGoal} from '../core/goals'
import {dateLabel} from '../components/format'
import {$,input,pesos,safe} from '../components/ui'

type Mode='cash'|'card'|'loan'|'mixed'
export type Start=(kind:Exclude<Mode,'mixed'>,g:SavingGoal,cents:number)=>HTMLDialogElement
type Form=(title:string,body:string,save:()=>void)=>void
const name=(b:Book,e:Entry)=>[dateLabel(e.date),e.title||(e.to?'Disposición':find(b,e.category).name),
  e.loan?find(b,e.person!).name:path(b,find(b,e.account))+(e.to?' → '+path(b,find(b,e.to)):''),pesos(e.cents)].join(' · ')
const line=(label:string,n:number)=>'<div class="loanLine"><span>'+label+'</span><strong>'+pesos(n)+'</strong></div>'
const percent=(n:number,d:number)=>Math.round(n*100/d)+' %'
function amounts(r:ReturnType<typeof acquisitionReport>){
  return line('Precio real',r.price)+line('Recursos propios · '+percent(r.own,r.price),r.own)+
    line('Financiado · '+percent(r.principal,r.price),r.principal)+
    (r.cost!==r.price?line('Intereses y cargos',r.cost-r.price)+line('Costo total',r.cost):'')+
    line('Pendiente de pago',r.left)
}
export function acquisitionForm(get:()=>Book,g:SavingGoal,form:Form,start:Start,store:(g:SavingGoal)=>void){
  const b=get(),current=g.acquisition,r=current&&acquisitionReport(b,current)
  const blocked=new Set(b.goals?.filter(x=>x.id!==g.id).flatMap(x=>[x.acquisition?.expense,x.acquisition?.source]))
  const entries=b.entries.filter(e=>!blocked.has(e.id)&&e.date<=today()&&role(b,e)).sort((a,b)=>b.date.localeCompare(a.date))
  const select=(id:string)=>$<HTMLSelectElement>(id)
  const field=(id:string)=>'<div id="'+id+'Area"><label><span id="'+id+'Title"></span><select id="'+id+'"></select></label><button type="button" id="'+id+'New"></button></div>'
  let mode:Mode=r?.source?r.own?'mixed':r.source.loan?'loan':'card':'cash'
  let link:Acquisition={}
  form((current?'Editar compra · ':'Adquirir · ')+g.name,
    '<div class="purchaseForm"><label>Forma de compra<select id="acqMode"><option value="cash">Contado</option><option value="card">Tarjeta de crédito</option><option value="loan">Préstamo</option><option value="mixed">Mixta · recursos propios y crédito</option></select></label>'+
    '<label id="acqKindBox">Financiamiento<select id="acqKind"><option value="card">Tarjeta de crédito</option><option value="loan">Préstamo</option></select></label>'+
    '<p class="help">Vincula movimientos completos. Si registras uno nuevo, se conservará aunque canceles el vínculo.</p>'+
    '<input id="acqFind" type="search" placeholder="Buscar movimiento…" aria-label="Buscar movimientos">'+
    field('acqDebt')+'<p id="acqExplain" class="help"></p>'+field('acqCash')+
    '<div class="loanBox" id="acqPreview" aria-live="polite"></div></div>',()=>{
      const result=review()
      if(!result)throw Error($('acqPreview').textContent||'Revisa los movimientos.')
      store({...g,active:false,completed:false,archived:false,acquisition:link})
    })
  const debt=select('acqDebt'),cash=select('acqCash'),kind=select('acqKind')
  select('acqMode').value=mode
  kind.value=r?.source?.loan?'loan':'card'
  function fill(sel:HTMLSelectElement,what:string,initial:string|undefined){
    const q=input('acqFind').value.trim().toLowerCase()
    sel.replaceChildren(new Option('Seleccionar movimiento…',''))
    for(const e of entries)if(role(b,e)===what){
      const label=name(get(),e)
      if(initial===e.id||!q||label.toLowerCase().includes(q))sel.add(new Option(label,e.id))
    }
    sel.value=initial??''
    if(!sel.value)sel.selectedIndex=0
  }
  function review(){
    const source=mode==='cash'?undefined:entries.find(e=>e.id===debt.value)
    const via=source&&indirect(source)
    const needsCash=mode==='cash'||mode==='mixed'||!!via
    $('acqCashArea').hidden=!needsCash
    $('acqCashTitle').textContent=via?'Gasto completo pagado con esos fondos':mode==='mixed'?'Gasto de la parte pagada de contado':'Gasto de contado'
    $('acqExplain').textContent=via?'El préstamo o la disposición aporta fondos. El precio real será el gasto completo, sin volver a sumar lo financiado.':
      mode==='mixed'?'Suma el cargo y la parte de contado solo si los pagaste por separado.':''
    link={source:mode==='cash'?undefined:debt.value||undefined,expense:needsCash?cash.value||undefined:undefined}
    const preview=$('acqPreview')
    $('savingError').textContent=''
    try{
      if((mode!=='cash'&&!link.source)||(needsCash&&!link.expense))throw Error('Selecciona los movimientos para ver el desglose.')
      const result=acquisitionReport(get(),link)
      if(mode==='mixed'&&!result.own)throw Error('Esta compra está financiada al 100 %. Elige Tarjeta o Préstamo.')
      if(mode!=='mixed'&&result.own&&result.source)throw Error('Selecciona Mixta para incluir el importe cubierto con recursos propios.')
      preview.innerHTML=amounts(result)+[result.source,result.expense].map(e=>e?'<p class="help">'+safe(name(get(),e))+'</p>':'').join('')+'<em>Guardar el vínculo no mueve dinero.</em>'
      return result
    }catch(e){preview.textContent=(e as Error).message}
  }
  function refresh(source=debt.value,expense=cash.value){
    mode=select('acqMode').value as Mode
    if(mode==='card'||mode==='loan')kind.value=mode
    $('acqKindBox').hidden=mode!=='mixed'
    $('acqDebtArea').hidden=mode==='cash'
    $('acqDebtTitle').textContent=kind.value==='card'?'Compra o disposición de tarjeta':'Préstamo recibido o compra financiada'
    $('acqDebtNew').textContent=kind.value==='card'?'+ Registrar compra con tarjeta':'+ Registrar préstamo'
    $('acqCashNew').textContent='+ Registrar gasto'
    fill(debt,kind.value,source)
    fill(cash,'cash',expense)
    review()
  }
  select('acqMode').onchange=kind.onchange=()=>refresh()
  input('acqFind').oninput=()=>refresh()
  debt.onchange=cash.onchange=review
  function create(what:Parameters<Start>[0]){
    try{
      const e=mode==='cash'?undefined:entries.find(x=>x.id===debt.value)
      const cents=what==='cash'&&e?(indirect(e)?Math.max(g.target,e.cents):Math.max(0,g.target-e.cents)):what!=='cash'&&mode==='mixed'?0:g.target
      const before=new Set(get().entries.map(e=>e.id))
      const account=e?.to||e?.account||g.account
      const dialog=start(what,what==='cash'&&e&&indirect(e)?{...g,account}:g,cents)
      dialog.addEventListener('close',()=>{
        const next=get(),row=next.entries.find(x=>!before.has(x.id)&&role(next,x)===what)
        if(!row){
          if(next.entries.some(x=>!before.has(x.id)))$('savingError').textContent='Movimiento guardado. Revisa la forma de compra para vincularlo.'
          return
        }
        entries.unshift(row)
        input('acqFind').value=''
        refresh(what==='cash'?debt.value:row.id,what==='cash'?row.id:cash.value)
      },{once:true})
    }catch(e){$('savingError').textContent=(e as Error).message}
  }
  $('acqDebtNew').onclick=()=>create(kind.value==='loan'?'loan':'card')
  $('acqCashNew').onclick=()=>create('cash')
  refresh(current?.source,current?.expense)
}

export function purchases(b:Book,goals:SavingGoal[],list:HTMLElement,edit:(g:SavingGoal)=>void,store:(g:SavingGoal)=>void){
  const rows=goals.map(g=>({g,r:acquisitionReport(b,g.acquisition!)}))
    .sort((a,b)=>Number(!!b.r.left)-Number(!!a.r.left)||b.r.date.localeCompare(a.r.date))
  if(!rows.length){list.innerHTML='<div class="loanBox">Usa Adquirir en una meta o deseo para seguir tus compras y pagos aquí.</div>';return}
  const price=rows.reduce((n,x)=>n+x.r.price,0),own=rows.reduce((n,x)=>n+x.r.own,0)
  list.innerHTML='<section class="loanBox">'+line('Compras · '+rows.length,price)+line('Recursos propios · '+percent(own,price),own)+line('Financiado · '+percent(price-own,price),price-own)+line('Por liquidar',rows.reduce((n,x)=>n+x.r.left,0))+'</section>'
  for(const {g,r} of rows){
    const box=document.createElement('section')
    box.className='loanBox purchased'
    box.innerHTML='<em>'+dateLabel(r.date)+' · '+(r.left?'En liquidación':'Cumplida')+'</em><div class="loanLine"><strong>'+safe(g.name)+'</strong><strong>'+pesos(r.price)+'</strong></div>'+
      '<em>Adquisición · 100 %</em><progress value="100" max="100"></progress>'+
      '<em>Liquidación · '+r.percent+' %'+(r.count>1?' · '+r.covered+' de '+r.count+' cuotas':'')+'</em><progress max="'+r.cost+'" value="'+(r.cost-r.left)+'"></progress>'+
      line('Pendiente',r.left)+'<details><summary>Desglose e historial</summary>'+
      (g.target?line('Precio estimado',g.target):'')+amounts(r)+
      (r.source?'<em>La liquidación incluye el pago inicial y los abonos aplicados a esta deuda.</em>':'')+
      [r.source,r.expense].map(e=>e?'<p>'+safe(name(b,e))+'</p>':'').join('')+
      r.events.map(e=>line(dateLabel(e.date)+' · '+e.label,e.cents)).join('')+
      '<div class="budgetOps"><button>Editar vínculos</button><button>Desvincular</button></div></details>'
    const [change,remove]=box.querySelectorAll('button')
    change!.onclick=()=>edit(g)
    remove!.onclick=()=>{
      if(confirm('¿Quitar el seguimiento y volver a Deseos? Se conservarán los movimientos y las deudas.'))
        store({...g,acquisition:undefined,final:undefined})
    }
    list.append(box)
  }
}
