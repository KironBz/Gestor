import {priceInfo} from './goalInsights'
import {pool,sources} from '../core/funding'
import {acquisitionReport,indirect,linkedIds,role,type Acquisition} from '../core/acquisitions'
import {enabled,own,find,path,today,type Book,type Entry} from '../core/ledger'
import type {SavingGoal} from '../core/goals'
import {dateLabel} from '../components/format'
import {$,input,pesos,safe} from '../components/ui'

type Mode='gift'|'cash'|'card'|'loan'|'mixed'
export type Start=(kind:Exclude<Mode,'mixed'|'gift'>,g:SavingGoal,cents:number)=>HTMLDialogElement
type Form=(title:string,body:string,save:()=>void)=>void
const name=(b:Book,e:Entry)=>[dateLabel(e.date),e.title||(e.to?'Disposición':find(b,e.category).name),
  e.loan?find(b,e.person!).name:path(b,find(b,e.account))+(e.to?' → '+path(b,find(b,e.to)):''),pesos(e.cents)].join(' · ')
const line=(label:string,n:number)=>'<div class="loanLine"><span>'+label+'</span><strong>'+pesos(n)+'</strong></div>'
const percent=(n:number,d:number)=>d?Math.round(n*100/d)+' %':'—'
function amounts(r:ReturnType<typeof acquisitionReport>){
  if(!r.price)return '<strong>Regalo recibido</strong><p>Sin gasto ni deuda. Tu dinero permanece en sus cuentas.</p>'
  return line('Precio real',r.price)+(r.others?line('Tu parte',r.price-r.others)+line('Parte de otras personas',r.others):'')+line('Recursos propios · '+percent(r.own,r.price),r.own)+
    line('Financiado · '+percent(r.principal,r.price),r.principal)+
    (r.cost!==r.price?line('Intereses y cargos',r.cost-r.price)+line('Costo total',r.cost):'')+
    line('Pendiente de pago',r.left)
}
export function acquisitionForm(get:()=>Book,g:SavingGoal,form:Form,start:Start,store:(g:SavingGoal)=>void){
  const b=get(),current=g.acquisition,r=current&&acquisitionReport(b,current)
  const blocked=new Set(b.goals?.filter(x=>x.id!==g.id).flatMap(x=>linkedIds(x.acquisition)))
  const entries=b.entries.filter(e=>!blocked.has(e.id)&&e.date<=today()&&role(b,e)).sort((a,b)=>b.date.localeCompare(a.date))
  const select=(id:string)=>$<HTMLSelectElement>(id)
  const field=(id:string)=>'<div id="'+id+'Area"><label><span id="'+id+'Title"></span><select id="'+id+'"></select></label><button type="button" id="'+id+'New"></button></div>'
  let mode:Mode=current?.gift?'gift':r?.source?r.own?'mixed':r.source.loan?'loan':'card':'cash'
  let link:Acquisition={}
  form((current?'Editar compra · ':'Adquirir · ')+g.name,
    '<div class="purchaseForm"><label>¿Cómo lo obtuviste?<select id="acqMode"><option value="cash">Contado</option><option value="card">Tarjeta de crédito</option><option value="loan">Préstamo</option><option value="mixed">Mixta · recursos propios y crédito</option><option value="gift">Me lo regalaron</option></select></label>'+
    '<label id="giftBox">Fecha del regalo<input id="giftDate" type="date"></label>'+
    '<div id="paidBox">'+
    '<label id="acqKindBox">Financiamiento<select id="acqKind"><option value="card">Tarjeta de crédito</option><option value="loan">Préstamo</option></select></label>'+
    '<p class="help">Elige un movimiento ya registrado o crea uno. Si es compartida, vincula el gasto dividido o usa Dividir compra al registrarlo. Los movimientos nuevos se guardan aunque canceles el vínculo.</p>'+
    '<input id="acqFind" type="search" placeholder="Buscar movimiento…" aria-label="Buscar movimientos">'+
    field('acqDebt')+'<p id="acqExplain" class="help"></p>'+field('acqCash')+
    '<div id="extraArea"><div id="extraRows"></div><button type="button" id="addCash">+ Vincular otro gasto de contado</button></div></div>'+
    '<details class="productData"><summary>Producto y condición (opcional)</summary><label>Modelo o descripción<input id="actualProduct" maxlength="100" placeholder="Ej. Infinix"></label><label class="tick"><input type="checkbox" id="usedProduct"> De segunda mano</label></details>'+
    '<div class="loanBox" id="acqPreview" aria-live="polite"></div></div>',()=>{
      const result=review()
      if(!result)throw Error($('acqPreview').textContent||'Revisa los movimientos.')
      store({...g,active:false,completed:false,archived:false,acquisition:link})
    })
  input('giftDate').max=today()
  input('giftDate').value=current?.gift??today()
  input('actualProduct').value=current?.product??''
  input('usedProduct').checked=!!current?.used
  input('giftDate').onchange=()=>review()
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
  const extra=()=>Array.from($('extraRows').querySelectorAll('select'))
  function addCash(id?:string){
    const row=document.createElement('div')
    const choice=document.createElement('select')
    choice.setAttribute('aria-label','Otro gasto de contado')
    fill(choice,'cash',id)
    choice.onchange=()=>review()
    const remove=document.createElement('button')
    remove.type='button';remove.textContent='Quitar'
    remove.onclick=()=>{row.remove();review()}
    row.append(choice,remove)
    $('extraRows').append(row)
  }
  current?.more?.forEach(addCash)
  $('addCash').onclick=()=>{addCash();review()}
  function review(){
    const gift=mode==='gift'
    $('giftBox').hidden=!gift
    $('paidBox').hidden=gift
    const product=input('actualProduct').value.trim()||undefined,used=input('usedProduct').checked||undefined
    if(gift){
      $('savingError').textContent=''
      link={gift:input('giftDate').value,product,used}
      try{
        const result=acquisitionReport(get(),link)
        $('acqPreview').innerHTML=amounts(result)
        return result
      }catch(e){$('acqPreview').textContent=(e as Error).message;return}
    }
    const source=mode==='cash'?undefined:entries.find(e=>e.id===debt.value)
    const via=source&&indirect(source)
    const needsCash=mode==='cash'||mode==='mixed'||!!via
    $('extraArea').hidden=$('acqCashArea').hidden=!needsCash
    $('acqCashTitle').textContent=via?'Gasto completo pagado con esos fondos':mode==='mixed'?'Gasto de la parte pagada de contado':'Gasto de contado'
    $('acqExplain').textContent=via?'El préstamo o la disposición aporta fondos. El precio real será el gasto completo, sin volver a sumar lo financiado.':
      mode==='mixed'?'Suma el cargo y la parte de contado solo si los pagaste por separado.':''
    const more=needsCash?extra().map(x=>x.value):[]
    link={product,used,more:more.length?more:undefined,source:mode==='cash'?undefined:debt.value||undefined,expense:needsCash?cash.value||undefined:undefined}
    const preview=$('acqPreview')
    $('savingError').textContent=''
    try{
      if(more.includes('')||(mode!=='cash'&&!link.source)||(needsCash&&!link.expense))throw Error('Selecciona los movimientos para ver el desglose.')
      const result=acquisitionReport(get(),link)
      if(mode==='mixed'&&!result.own)throw Error('Esta compra está financiada al 100 %. Elige Tarjeta o Préstamo.')
      if(mode!=='mixed'&&result.own&&result.source)throw Error('Selecciona Mixta para incluir el importe cubierto con recursos propios.')
      preview.innerHTML=amounts(result)+difference(g,result)+[result.source,result.expense,...result.more].map(e=>e?'<p class="help">'+safe(name(get(),e))+'</p>':'').join('')+'<em>Guardar el vínculo no mueve dinero.</em>'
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
    extra().forEach(x=>fill(x,'cash',x.value))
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

type Receipt=ReturnType<typeof acquisitionReport>
function difference(g:SavingGoal,r:Receipt){
  if(!g.target||!r.price)return ''
  const delta=g.target-(r.cost-r.others)
  if(!delta)return '<em>Coincide con tu estimación.</em>'
  return line(delta>0?'Por debajo de lo previsto':'Por encima de lo previsto',Math.abs(delta))
}

export function purchases(b:Book,goals:SavingGoal[],list:HTMLElement,edit:(g:SavingGoal)=>void,store:(g:SavingGoal)=>void,assign:(amount:number)=>void,transfer:(from:string,to:string,preset?:string)=>void){
  const rows=goals.map(g=>({g,r:acquisitionReport(b,g.acquisition!)}))
    .sort((a,b)=>Number(!!b.r.left)-Number(!!a.r.left)||b.r.date.localeCompare(a.r.date))
  if(!rows.length){list.innerHTML='<div class="loanBox">Elige Adquirir en un deseo o meta para registrar una compra o un regalo.</div>';return}
  const due=rows.reduce((n,x)=>n+x.r.left,0)
  list.innerHTML='<section class="loanBox">'+line('Pendiente por pagar',due)+'<em>'+rows.filter(x=>x.r.left).length+' con deuda · '+rows.filter(x=>!x.r.left).length+' sin deuda</em></section>'
  for(const {g,r} of rows){
    const box=document.createElement('section'),link=g.acquisition!,gift=!!link.gift
    const delta=g.target-(r.cost-r.others)
    box.className='loanBox purchased'
    box.innerHTML='<div class="loanLine"><strong>'+safe(g.emoji||(gift?'🎁':'🛍️'))+' '+safe(g.name)+'</strong><span>'+dateLabel(r.date)+'</span></div>'+
      '<em>Ya lo tienes · '+(gift?'Regalo recibido':r.left?'En liquidación':'Cumplida')+'</em>'+
      (link.product||link.used?'<p>'+safe([link.product,link.used?'Segunda mano':''].filter(Boolean).join(' · '))+'</p>':'')+
      (gift?'<strong>Sin gasto ni deuda</strong>':
       (r.others?line('Tu parte',r.price-r.others)+line('De otras personas',r.others):line('Precio real',r.price))+
       (r.source?line('Pendiente con '+safe(r.source.loan?find(b,r.source.person!).name:find(b,r.source.account).name),r.left)+
       '<progress max="'+r.cost+'" value="'+(r.cost-r.left)+'"></progress><em>Liquidación · '+r.percent+' %'+(r.count>1?' · '+r.covered+' de '+r.count+' cuotas':'')+'</em>':'<em>Pagado de contado</em>')+
       difference(g,r))+
      '<details><summary>'+(gift?'Detalles del regalo':'Desglose e historial')+'</summary>'+
      (g.target?line('Precio estimado',g.target):'')+amounts(r)+priceInfo(g)+
      (g.startedOn?'<em>Inicio de meta · '+dateLabel(g.startedOn)+'</em>':'')+
      (g.prices??[]).map(x=>line(dateLabel(x.date)+' · Precio registrado',x.cents)).join('')+
      (g.changes??[]).map(x=>'<em>'+safe(dateLabel(x.date)+' · '+x.text)+'</em>').join('')+
      (g.history??[]).map(x=>line(safe(dateLabel(x.date)+' · '+(x.note||'Aportación')),x.cents)).join('')+
      (r.others?'<p>La parte de otras personas se cobra en Deudas. Cobrarla no paga la tarjeta.</p>':'')+
      (r.source?'<em>La liquidación incluye el pago inicial y los abonos aplicados a esta deuda.</em>':'')+
      [r.source,r.expense,...r.more].map(e=>e?'<p>'+safe(name(b,e))+'</p>':'').join('')+
      (r.source&&!r.left&&r.events.length?'<em>Último abono aplicado · '+dateLabel(r.events[0]!.date)+'</em>':'')+
      r.events.map(e=>line(dateLabel(e.date)+' · '+e.label,e.cents)).join('')+
      '<div class="budgetOps"><button>'+(gift?'Editar regalo':'Editar vínculos')+'</button><button>Desvincular</button></div></details>'
    const [change,remove]=box.querySelectorAll('button')
    change!.onclick=()=>edit(g)
    remove!.onclick=()=>{
      if(confirm('¿Quitar el seguimiento y volver a Deseos? Se conservarán los movimientos y las deudas.'))
        store({...g,acquisition:undefined,final:undefined})
    }
    if(!gift&&delta>0&&!r.left){
      const reserved=sources(g).map(s=>find(b,s.account)).filter(a=>a.reserved&&enabled(b,a)&&pool(b,a.id).free>0)
      const available=b.items.filter(a=>a.type==='account'&&own(a)&&enabled(b,a)&&!a.reserved)
      if(reserved.length&&available.length){
        const section=document.createElement('div')
        section.className='purchaseForm'
        section.innerHTML='<p>Si conservas la diferencia en un apartado, puedes dejarla ahí o preparar una transferencia.</p><label>Desde<select></select></label><label>Al disponible de<select></select></label><button type="button">Preparar transferencia</button>'
        const [from,to]=section.querySelectorAll('select')
        for(const a of reserved)from!.add(new Option(path(b,a),a.id))
        for(const a of available)to!.add(new Option(path(b,a),a.id))
        section.querySelector('button')!.onclick=()=>{
          const n=Math.min(delta,pool(b,from!.value).free)
          transfer(from!.value,to!.value,(n/100).toFixed(2))
        }
        box.querySelector('.budgetOps')!.before(section)
      }
    }
    if(!gift&&delta>0&&!r.left&&b.goals?.some(x=>x.active)){
      const button=document.createElement('button')
      button.className='reviewSavings'
      button.textContent='Revisar ahorro para otra meta ›'
      button.onclick=()=>assign(delta)
      box.querySelector('details')!.before(button)
    }
    list.append(box)
  }
}
