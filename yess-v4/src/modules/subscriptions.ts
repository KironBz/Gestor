import {alerts,arrange,preferences,readPreferences} from './serviceInsights'
import {removeSplit} from '../core/split'
import {configureShares,shareLabel} from './serviceShares'
import {openServicePlan} from './servicePlan'
import {mountRenewals} from './renewals'
import {manualReview,pending as unresolved,timeline} from '../core/renewals'
import {actions} from '../core/subscriptions'
import {dateLabel} from '../components/format'
import {$,input,pesos,safe} from '../components/ui'
import {amount,enabled,find,own,path,today,update,validate,type Book} from '../core/ledger'
import {exceeds,monthly,policy,undo} from '../core/loans'
import {month,moveMonth,omit,receipt,register,saveService,scheduleDate,price,periods,chain,income,suggested,status,nextDue,types,states,modes,type Service} from '../core/subscriptions'
import {options} from './directory'
import './subscriptions.css'

const val=(id:string)=>input(id).value.trim()
const current=()=>month(today())
const fmt=(d:string)=>dateLabel(d)
const frequency=['','Mensual','Bimestral','Trimestral','','','Semestral','','','','','','Anual']
const menu=(id:string,items:readonly string[])=>'<select id="'+id+'">'+items.map(x=>'<option>'+x+'</option>').join('')+'</select>'
function cadence(s:Service){
  return s.days===7?'Semanal':s.days===15?'Quincenal':s.days?'Cada '+s.days+' días':frequency[s.every]||'Cada '+s.every+' meses'
}
function firstEditable(b:Book,s:Service,m:string){
  const last=b.entries.filter(e=>e.renewal?.service===s.id).map(e=>scheduleDate(s,e.renewal!.period)).sort().at(-1)
  const min=last?new Date(Date.parse(last)+86400000).toISOString().slice(0,10):s.start
  return nextDue(s,min>m+'-01'?min:m+'-01')
}
function totals(b:Book,m:string){
  let paid=0,pending=0,expected=0
  for(const s of b.subscriptions||[])for(const {period,date} of periods(s,m)){
    if(s.skips.includes(period))continue
    const e=receipt(b,s,period)
    if(income(s)){if(!e)expected+=suggested(b,s,date)}
    else if(e)paid+=e.cents
    else pending+=suggested(b,s,date)
  }
  return {paid,pending,expected}
}
function details(s:Service,b:Book){
  const versions=b.subscriptions!.filter(x=>chain(x)===chain(s))
  const first=versions.map(x=>x.since||x.start).sort()[0]!
  const registered=b.entries.filter(e=>e.renewal&&versions.some(x=>x.id===e.renewal?.service)).reduce((sum,e)=>sum+e.cents,0)
  const history=versions.flatMap(x=>[
    {from:x.start,cents:x.cents},...(x.prices||[]).filter(p=>!x.until||p.from<x.until)
  ]).sort((a,b)=>a.from.localeCompare(b.from))
  let prev:number|undefined
  const lines=history.map(p=>{
    if(p.cents===prev)return ''
    const diff=prev?p.cents-prev:0
    const factor=365/(s.days||365*s.every/12)
    const variation=prev&&diff?' · '+(diff>0?'+':'')+(diff*100/prev).toFixed(1)+'% · ≈ '+pesos(Math.round(diff*factor/12))+'/mes · '+pesos(Math.round(diff*factor))+'/año':''
    prev=p.cents
    return '<em>'+fmt(p.from)+' · '+pesos(p.cents)+variation+'</em>'
  }).join('')
  return '<details class="svcInfo"><summary>Precios y detalles</summary><em>Inicio · '+fmt(first)+'</em><em>Registrado · '+pesos(registered)+'</em>'+lines+
    (s.notes?'<p>'+safe(s.notes)+'</p>':'')+(s.link?'<a target="_blank" rel="noopener noreferrer">Administrar servicio ↗</a>':'')+'</details>'
}
const setup='<label>Registro de cada renovación'+menu('svcAction',actions)+'</label><p class="help" id="svcActionHelp"></p><label>Tipo'+menu('svcType',types)+'</label><label>Estado'+menu('svcState',states)+'</label>'+
  '<label>Frecuencia<select id="svcEvery">'+frequency.map((x,i)=>x?'<option value="'+i+'">'+x+'</option>':'').join('')+
  '<option value="week">Semanal</option><option value="half">Quincenal · cada 15 días</option><option value="custom">Personalizada</option></select></label>'+
  '<div id="svcInterval" hidden><label>Cada<input type="number" min="1" id="svcCount" value="1"></label>'+menu('svcUnit',['días','semanas','meses'])+'</div>'+
  '<label>Importe'+menu('svcKind',['Fijo','Variable'])+'</label><label id="svcVariable" hidden>Al registrar'+menu('svcMode',modes.slice(1))+'</label>'+
  '<label>Fin del servicio'+menu('svcFinish',['Cancelar manualmente','Fin automático','Último mes de pago'])+'</label>'+
  '<label id="svcCancelBox">Recordarme cancelar el (opcional)<input id="svcCancel" type="date"></label>'+
  '<label id="svcEndBox" hidden>Último mes incluido<input type="month" id="svcEnd"></label>'+
  '<details id="svcMore"><summary>Promociones, precios y personalización</summary>'+
  '<label>Inicio del contrato<input id="svcSince" type="date"></label><label>Prueba gratis hasta (inclusive)<input id="svcTrial" type="date"></label>'+
  '<p class="help">Durante la prueba se omiten los cobros. Usa el precio normal como importe base. Para una promoción, indica aquí el nuevo precio y su fecha.</p>'+
  '<label>Nuevo precio en MXN<input id="svcPrice" inputmode="decimal"></label><label>Aplicar desde<input type="date" id="svcFrom"></label><div id="svcPrices"></div>'+
  '<label>Incluye sin costo adicional<input id="svcBenefits" placeholder="Separa los beneficios con comas"></label>'+
  '<label>Emoji<input id="svcEmoji" maxlength="16" placeholder="Usar el de la categoría"></label><label>Color<input type="color" id="svcColor"></label>'+
  '<label>Enlace de administración<input type="url" id="svcLink" placeholder="https://"></label><label>Notas<input id="svcNotes" maxlength="600"></label></details>'
export function mountServices(get:()=>Book,commit:(b:Book)=>void,sync:()=>void,loan:(id:string)=>void,authorize:(id:string)=>void,runAuto:()=>void,authorized:(id:string)=>boolean){
  const panel=$<HTMLDialogElement>('services'),dialog=$<HTMLDialogElement>('serviceDialog')
  const period=()=>val('serviceMonth')||current()
  function show(m=current(),focus?:string){
    input('serviceMonth').value=m
    if(!panel.open)panel.showModal()
    draw()
    panel.querySelector('.fields')!.scrollTop=0
    if(focus){
      const el=Array.from($('serviceList').querySelectorAll<HTMLElement>('[data-service]')).find(x=>x.dataset.service===focus)
      const tile=el?.closest('details')
      if(tile)tile.open=true
      tile?.scrollIntoView({block:'start'})
    }
  }
  const renewals=mountRenewals(get,apply,show)
  $('serviceHome').onclick=()=>{runAuto();show()}
  $('servicePrev').onclick=()=>show(moveMonth(period(),-1))
  $('serviceNext').onclick=()=>show(moveMonth(period(),1))
  input('serviceMonth').onchange=()=>show(period())
  $('svcPlanOpen').onclick=()=>openServicePlan(get(),commit,period())
  function view(grid:boolean,save=true){
    $('serviceList').classList.toggle('svcGrid',grid)
    $('svcGrid').setAttribute('aria-pressed',String(grid))
    $('svcRows').setAttribute('aria-pressed',String(!grid))
    if(save)localStorage.setItem('yess.serviceView',grid?'grid':'list')
  }
  view(localStorage.getItem('yess.serviceView')!=='list',false)
  $('svcGrid').onclick=()=>view(true)
  $('svcRows').onclick=()=>view(false)
  $('serviceNew').onclick=()=>form()
  function apply(next:Book){
    const p=policy(next)
    if(p.mode!=='Informativo'){
      const m=exceeds(get(),next)
      if(m){
        const msg='En '+m+' comprometerías '+pesos(monthly(next,m).total)+' de '+pesos(p.limit)+'.'
        if(p.mode==='Restrictivo')throw Error(msg+' Revisa el límite.')
        if(!confirm(msg+' ¿Continuar?'))return false
      }
    }
    commit(next)
    return true
  }
  function draw(){
    const b=get(),now=totals(b,current())
    $('serviceHome').innerHTML='<span>Suscripciones</span><span>'+(now.pending?pesos(now.pending)+' pendientes':now.paid?'Al día':'Gestionar')+' ›</span>'
    alerts(b,show)
    if(!panel.open)return
    const m=period(),{paid,pending,expected}=totals(b,m)
    $('serviceNotice').textContent=''
    $('serviceSummary').innerHTML='<div class="svcMonth"><span>Comprometido<strong>'+pesos(pending+paid)+'</strong></span><span>Registrado<strong>'+pesos(paid)+'</strong></span><span>Pendiente<strong>'+pesos(pending)+'</strong></span></div>'+
      '<progress max="'+(pending+paid||1)+'" value="'+paid+'"></progress>'+(expected?'<em>Ingresos previstos · '+pesos(expected)+'</em>':'')+'<em>Por mes de renovación. La tarjeta cuenta al vencimiento.</em>'
    const list=$('serviceList')
    list.replaceChildren()
    function box(html:string){
      const el=document.createElement('section')
      el.className='loanBox'
      el.innerHTML=html
      list.append(el)
      const ops=document.createElement('div')
      ops.className='serviceOps'
      el.append(ops)
      return (label:string,fn:()=>void,primary=false)=>{
        const btn=document.createElement('button')
        btn.textContent=label
        if(primary)btn.className='primary'
        btn.onclick=()=>{try{fn()}catch(e){$('serviceNotice').textContent=(e as Error).message;$('serviceNotice').scrollIntoView()}}
        ops.append(btn)
      }
    }
    const services=b.subscriptions||[]
    const listForMonth=services.filter(s=>s.until?periods(s,m).length:month(s.start)<=m&&(!s.end||s.end>=m))
    const extra=services.filter(s=>!s.until&&!listForMonth.includes(s))
    const rows=listForMonth.flatMap(s=>{
      const dates=periods(s,m)
      return (dates.length?dates:[{date:'',period:m}]).map(x=>({...x,s}))
    }).sort((a,b)=>a.date.localeCompare(b.date))
    const edited=new Set<string>()
    const histories=new Set<string>()
    for(const s of services.filter(x=>!x.until)){
      const overdue=timeline(b,chain(s),today()).filter(r=>r.date<today()&&unresolved(b,r))
      if(!overdue.length)continue
      const btn=document.createElement('button')
      btn.className='svcOverdue'
      btn.textContent=s.name+' · '+overdue.length+' por confirmar ›'
      btn.onclick=()=>renewals.history(s,m)
      $('serviceSummary').append(btn)
    }
    const latest=new Map(services.filter(x=>!x.until).map(x=>[chain(x),x]))
    for(const {s,period:key,date} of rows){
      const e=receipt(b,s,key),skip=s.skips.includes(key)
      const who=s.sharing?undefined:e?e.person:s.person,a=find(b,e?.account||s.account),c=find(b,e&&!e.loan?e.category:s.category)
      const next=nextDue(s,m+'-01')
      const state=status(s,today())
      const exception=s.exceptions?.find(x=>x.period===key)
      const label=e?'Registrado · '+fmt(e.date):skip?safe((exception?.reason||'Omitido')+(exception?.note?' · '+exception.note:'')):!date?(!s.until&&state==='Activa'&&next&&(!s.end||month(next)<=s.end)?'Próximo · '+fmt(next):'Sin cobro este mes'):(date<today()?'Por confirmar':'Pendiente')+' · '+fmt(date)
      const n=e?.cents??suggested(b,s,date||next||s.start)
      const action=box('<div class="loanLine"><strong>'+safe((s.emoji||c.emoji)+' '+s.name)+'</strong><strong class="'+(income(s)?'income':'')+'">'+(income(s)?'+':'')+pesos(n)+'</strong></div>'+
        '<div class="serviceState">'+label+' · '+cadence(s)+'</div><em>'+state+(s.cancel&&!s.until&&s.state==='Pendiente de cancelar'?' · Cancelar el '+fmt(s.cancel):'')+
        (s.trial&&state==='En prueba'?' hasta '+fmt(s.trial):'')+' · '+safe(s.type||'Suscripción')+'</em>'+
        '<em>'+safe(path(b,c)+(s.sharing?.mode==='owed'?'':' · '+path(b,a))+(who?' · '+find(b,who).name:''))+'</em>'+
        (s.every===12&&!s.days?'<em>Equivalente mensual · '+pesos(Math.round(n/12))+'</em>':'')+
        (s.benefits.length?'<em>Incluye '+safe(s.benefits.join(', '))+'</em>':'')+details(s,b))
      const el=list.lastElementChild as HTMLElement
      el.dataset.service=s.id
      if(s.color)el.style.borderLeft='4px solid '+s.color
      if(s.link)el.querySelector('a')!.href=s.link
      if(s.sharing){
        const line=document.createElement('em')
        line.textContent=e?.parts?'Mi parte '+pesos(e.parts.reduce((n,p)=>n+(p.person?0:p.cents),0)):shareLabel(b,s,n)
        el.querySelector('.serviceState')!.after(line)
      }
      if(!histories.has(chain(s))){
        histories.add(chain(s))
        action('Historial y pendientes',()=>renewals.history(s,m))
      }
      if(!e&&!skip&&s.action===actions[2]){
        const line=document.createElement('em')
        line.textContent=s.holds?.includes(key)?'Requiere confirmación':authorized(s.id)?'Automático en este dispositivo':'Automático en otro dispositivo'
        el.querySelector('.serviceState')!.after(line)
      }
      if(e){
        const claim=e.claim
        if(!s.end||s.end>m)action('Mes siguiente',()=>show(moveMonth(m,1)))
        if(e.loan)action('Ver deuda',()=>loan(e.id))
        else if(e.parts){
          for(const p of e.parts)if(p.claim)action('Cobrar · '+find(b,p.person!).name,()=>loan(p.claim!.id))
        }
        else if(claim)action('Ver cobro',()=>loan(claim.id))
        else action('Desvincular',()=>{
          if(confirm('¿Conservar el movimiento en Actividad y dejar esta renovación pendiente?'))
            commit(manualReview(validate({...b,revision:b.revision+1,entries:b.entries.map(x=>x===e?{...x,renewal:undefined}:x)}),s,key))
        })
        action('Revertir registro',()=>{
          if(confirm('¿Eliminar el movimiento de Actividad y su posible cuenta por cobrar?'))
            commit(manualReview(e.parts?removeSplit(b,e):e.loan?undo(b,e):claim?undo(b,b.entries.find(x=>x.id===claim.id)!):update(b,e.id),s,key))
        })
      }else if(date){
        if(!skip)action(s.action===actions[1]?'Registrar manualmente':income(s)?'Registrar ingreso':'Registrar cargo',()=>form(s,true,undefined,key),true)
        action(skip?'Reactivar':s.days?'Omitir fecha':'Omitir este mes',()=>skip?apply(manualReview(omit(b,s,key),s,key)):renewals.skip([{service:s,date,period:key}]))
      }
      const target=latest.get(chain(s))
      if(target&&!edited.has(target.id)&&(!s.until||!listForMonth.includes(target))){
        edited.add(target.id)
        action('Editar',()=>form(target))
      }
    }
    if(extra.some(x=>!edited.has(x.id))){
      const more=document.createElement('details')
      more.innerHTML='<summary>Otros servicios · '+extra.filter(x=>!edited.has(x.id)).length+'</summary>'
      for(const s of extra){
        if(edited.has(s.id))continue
        const btn=document.createElement('button')
        btn.textContent=s.name+' · '+status(s,today())+' · Editar'
        btn.onclick=()=>form(s)
        const log=document.createElement('button')
        log.textContent='Historial · '+s.name
        log.onclick=()=>renewals.history(s,m)
        more.append(btn,log)
      }
      list.append(more)
    }
    if(!listForMonth.length)box('<strong>Sin servicios en este mes</strong><em>Agrega un servicio y confirma cada cargo cuando se realice.</em>')
    policy(b).rules.forEach((r,i)=>{
      if(r.start<=m&&(!r.end||r.end>=m))box('<strong>'+safe(r.name)+' · '+pesos(r.cents)+'</strong><em>Fijo sin seguimiento de cargos</em>')('Convertir fijo',()=>form(undefined,false,i))
    })
    arrange(b,m,show)
  }
  function form(s?:Service,pay=false,fixed?:number,key=period()){
    const b=get(),m=period(),r=fixed===undefined?undefined:policy(b).rules[fixed]
    const inc=!!s&&income(s)
    const first=s?pay?scheduleDate(s,key):firstEditable(b,s,m):m===current()?today():m+'-01'
    const prices=s?.prices?.filter(x=>x.from>first)||[]
    const categories=b.items.filter(x=>x.type==='category'&&x.scope!==(inc?'Gasto':'Ingreso')&&enabled(b,x))
    $('serviceHeading').textContent=pay?s!.name:s?'Editar servicio':r?'Convertir fijo':'Nuevo servicio'
    $('serviceError').textContent=''
    $('serviceGroup').hidden=pay
    $('serviceHint').textContent=pay&&inc?'Solo se modifica este ingreso.':pay?'Los cambios solo afectan este cargo. Si eliges otra persona, se creará una cuenta por cobrar.':s?'Editas a partir de '+fmt(first)+'. Los movimientos ya registrados se conservan. La cancelación en YESS no cancela el servicio con el proveedor.':r?'Sustituye al fijo desde el primer mes de cobro.':'YESS espera tu confirmación antes de registrar cada gasto.'
    $('serviceFields').innerHTML=(pay?'':(!r&&!s?'<div class="serviceOps"><button type="button" id="meli">Meli+</button><button type="button" id="googleIA">Google IA Pro</button></div>':'')+
      '<label>Servicio<input id="svcName" maxlength="70" required></label>')+
      '<label><span id="svcAmountLabel">Importe en MXN</span><input id="svcAmount" inputmode="decimal" placeholder="0.00" required></label>'+
      '<label>'+(pay?'Fecha real':s?'Próxima renovación':'Primer cobro')+'<input type="date" id="svcDate" required></label>'+
      (pay?'':setup)+
      '<label><span id="svcWhoLabel">'+(inc?'Persona relacionada':'¿Quién cubre el gasto?')+'</span><button type="button" class="addPerson" data-people="svcWho">Buscar o crear ＋</button><select id="svcWho"></select></label>'+(pay?'<label id="svcMatch" hidden>Movimiento coincidente<select id="svcExisting"></select></label>':'')
    options(b,b.items.filter(x=>x.type==='account'&&(own(x)||x.card&&!inc)&&enabled(b,x)),'serviceAccount',s?.account||b.primary)
    options(b,categories,'serviceCategory',s?.category||categories.find(c=>c.name==='Otro')?.id||'')
    options(b,b.items.filter(x=>x.type==='person'&&enabled(b,x)),'svcWho',s?.person)
    const who=$<HTMLSelectElement>('svcWho')
    who.prepend(new Option('Yo',''))
    who.value=s?.person||''
    input('svcDate').value=pay&&(first>today()||s?.action===actions[1])?today():first
    input('svcAmount').value=pay&&(s?.mode==='Manual'||s?.action===actions[1])?'':s?((pay?suggested(b,s,first):price(s,first))/100).toFixed(2):r?(r.cents/100).toFixed(2):''
    if(!pay)input('svcType').value=s?.type||types[0]
    const readShares=configureShares(b,s,pay)
    if(!pay){
      input('svcName').value=s?.name||r?.name||''
      input('svcBenefits').value=s?.benefits.join(', ')||''
      input('svcAction').value=s?.action||actions[0]
      input('svcType').value=s?.type||types[0]
      input('svcState').value=s?.state||'Activa'
      input('svcEvery').value=s?.days?s.days===7?'week':s.days===15?'half':'custom':s&&!frequency[s.every]?'custom':String(s?.every||1)
      input('svcUnit').value=s?.days?'días':'meses'
      input('svcCount').value=String(s?.days||s?.every||1)
      input('svcKind').value=s?.mode&&s.mode!=='Fijo'?'Variable':'Fijo'
      input('svcMode').value=s?.mode&&s.mode!=='Fijo'?s.mode:'Manual'
      input('svcEnd').value=s?.end||r?.end||''
      input('svcFinish').value=s?.finish||(val('svcEnd')?'Último mes de pago':'Cancelar manualmente')
      input('svcSince').value=s?.since||''
      input('svcCancel').value=s?.cancel||''
      input('svcTrial').value=s?.trial||''
      input('svcColor').value=s?.color||'#579ad9'
      input('svcEmoji').value=s?.emoji||''
      input('svcNotes').value=s?.notes||''
      input('svcLink').value=s?.link||''
      const refresh=()=>{
        $('svcActionHelp').textContent=val('svcAction')===actions[2]?'Solo importes fijos. Se registra al abrir YESS en este dispositivo desde hoy. No cobra al banco.':val('svcAction')===actions[1]?'Aviso en YESS. Escribe el importe al registrar.':'Revisa y ajusta los datos antes de confirmar.'
        $('svcAmountLabel').textContent=val('svcKind')==='Fijo'?'Importe en MXN':'Estimación para planear en MXN'
        $('svcInterval').hidden=val('svcEvery')!=='custom'
        $('svcVariable').hidden=val('svcKind')==='Fijo'
        $('svcCancelBox').hidden=val('svcFinish')!=='Cancelar manualmente'
        $('svcEndBox').hidden=!$('svcCancelBox').hidden
      }
      refresh()
      for(const id of ['svcEvery','svcKind','svcFinish','svcAction'])$(id).onchange=refresh
      $('svcState').onchange=()=>{
        if(val('svcState')==='Pendiente de cancelar'){input('svcFinish').value='Cancelar manualmente';refresh()}
        else input('svcCancel').value=''
      }
      $('svcCancel').onchange=()=>{if(val('svcCancel'))input('svcState').value='Pendiente de cancelar'}
      if(s?.end&&s.end<month(first)){
        input('svcFinish').value='Cancelar manualmente'
        refresh()
        $('serviceHint').textContent='La vigencia anterior terminó. Al guardar con estado Activa reanudas el seguimiento desde '+fmt(first)+'.'
      }
      $('svcType').onchange=()=>{
        const inc=val('svcType')==='Ingreso recurrente'
        options(b,b.items.filter(x=>x.type==='account'&&(own(x)||x.card&&!inc)&&enabled(b,x)),'serviceAccount')
        options(b,b.items.filter(x=>x.type==='category'&&x.scope!==(inc?'Gasto':'Ingreso')&&enabled(b,x)),'serviceCategory')
        $('svcWhoLabel').textContent=inc?'Persona relacionada':'¿Quién cubre el gasto?'
        sync()
      }
      for(const p of prices){
        const btn=document.createElement('button')
        btn.type='button'
        btn.textContent=fmt(p.from)+' · '+pesos(p.cents)+' · Quitar cambio'
        btn.onclick=()=>{prices.splice(prices.indexOf(p),1);btn.remove()}
        $('svcPrices').append(btn)
      }
      if(!s&&!r)for(const [id,name,benefit,category] of [['meli','Meli+','Disney+','Ocio'],['googleIA','Google IA Pro','','Educación']] as const){
        $(id).onclick=()=>{
          input('svcName').value=name
          input('svcName').dispatchEvent(new Event('input'))
          input('svcBenefits').value=benefit
          input('serviceCategory').value=categories.find(x=>x.name===category)?.id||''
          sync()
        }
      }
    }else{
      input('svcDate').max=today()
      const matches=()=>{
        const select=$<HTMLSelectElement>('svcExisting')
        select.replaceChildren()
        $('svcMatch').hidden=true
        if(who.value||s?.sharing)return
        let cents:number
        try{cents=amount(val('svcAmount'))}catch{return}
        for(const e of b.entries)if(e.kind===(inc?'Ingreso':'Gasto')&&!e.adjustment&&!e.batch&&!e.cardAction&&!e.person&&!e.claim&&!e.renewal&&!e.loan&&!e.review&&!e.parts&&!e.terms&&e.account===val('serviceAccount')&&e.date===val('svcDate')&&e.cents===cents)
          select.add(new Option('Vincular · '+(e.title||path(b,find(b,e.category))),e.id))
        if(select.length){
          select.prepend(new Option('Elige cómo registrarlo',''))
          select.add(new Option('Crear otro movimiento','new'))
          select.value=''
          $('svcMatch').hidden=false
        }
      }
      for(const id of ['svcAmount','svcDate','svcWho'])$(id).oninput=matches
      $('serviceAccount').onchange=matches
      matches()
    }
    if(pay&&s?.sharing)$('serviceHint').textContent='El registro usará las condiciones compartidas de este periodo.'
    if(!pay)$('serviceAccount').onchange=null
    sync()
    $('saveService').textContent=pay?inc?'Confirmar ingreso':'Confirmar cargo':'Guardar'
    $('serviceForm').onsubmit=ev=>{
      ev.preventDefault()
      try{
        const sharing=readShares(),account=val('serviceAccount'),person=sharing?undefined:who.value||undefined,start=val('svcDate')
        if(pay){
          const match=val('svcExisting')
          if(!$('svcMatch').hidden&&!match)throw Error('Elige si quieres vincular el movimiento existente.')
          if(!apply(register(get(),s!,key,start,val('svcAmount'),account,person,match==='new'?undefined:match)))return
        }else{
          const cadence=val('svcEvery'),count=Number(val('svcCount')),unit=val('svcUnit')
          const days=cadence==='week'?7:cadence==='half'?15:cadence==='custom'&&unit!=='meses'?count*(unit==='semanas'?7:1):undefined
          const every=cadence==='custom'&&unit==='meses'?count:days!==undefined?1:Number(cadence)
          const finish=val('svcFinish'),manual=finish==='Cancelar manualmente'
          const end=manual?undefined:val('svcEnd')
          if(!manual&&!end)throw Error('Indica el último mes incluido.')
          const from=val('svcFrom')
          if(!!from!==!!val('svcPrice')||from&&from<start)throw Error('Indica el nuevo precio y su fecha a partir del primer cobro.')
          if(!manual&&val('svcState')==='Pendiente de cancelar')throw Error('Elige cancelación manual o cambia el estado.')
          if(!manual&&from&&month(from)>end!)throw Error('El nuevo precio comienza después del último pago.')
          const changes=prices.filter(x=>x.from>=start&&x.from!==from)
          if(from)changes.push({from,cents:amount(val('svcPrice'))})
          changes.sort((a,b)=>a.from.localeCompare(b.from))
          const action=val('svcAction') as Service['action']
          const auto=action===actions[2]
          if(auto&&val('svcKind')!=='Fijo')throw Error('Para importes variables elige un registro con confirmación.')
          const draft:Service={
            ...readPreferences(),sharing,action,autoFrom:auto?today():undefined,
            id:crypto.randomUUID(),name:val('svcName'),start,end,finish,account,person,category:val('serviceCategory'),every,days,
            type:val('svcType') as Service['type'],state:val('svcState') as Service['state'],
            mode:val('svcKind')==='Fijo'?'Fijo':val('svcMode') as Service['mode'],
            cents:amount(val('svcAmount')),benefits:val('svcBenefits').split(',').map(x=>x.trim()).filter(Boolean),skips:[],
            prices:changes,trial:val('svcTrial')||undefined,since:val('svcSince')||s?.since||(s&&s.start<start?s.start:undefined),
            cancel:manual?val('svcCancel')||undefined:undefined,emoji:val('svcEmoji')||undefined,color:val('svcColor'),
            notes:val('svcNotes'),link:val('svcLink')||undefined,
            anchor:s&&!days&&!s.days&&start===first?s.anchor||Number(s.start.slice(-2)):undefined
          }
          const proposed=saveService(get(),draft,s,fixed,first)
          if(auto&&!confirm('¿Registrar automáticamente '+draft.name+' en este dispositivo desde hoy? Solo se crearán movimientos en YESS.'))return
          if(auto)authorize(draft.id)
          if(!apply(proposed))return
          if(auto)runAuto()
          show(month(start))
        }
        dialog.close()
      }catch(e){$('serviceError').textContent=(e as Error).message}
    }
    if(!pay){
      const fields=$('serviceFields')
      const extras=document.createElement('details')
      extras.id='svcExtras'
      extras.innerHTML='<summary>Estado, importe variable y cancelación</summary>'
      const state=$('svcState').parentElement!
      for(const item of [state,$('svcKind').parentElement!,$('svcVariable'),$('svcFinish').parentElement!,$('svcCancelBox'),$('svcEndBox')])extras.append(item)
      extras.open=!!s||!!r
      fields.insertBefore(extras,$('svcMore'))
      preferences(s)
    }
    dialog.showModal()
    dialog.querySelector('.fields')!.scrollTop=0
  }
  return {draw,show,confirmDate:(date:string,id:string,key:string)=>{show(date.slice(0,7),id);form(get().subscriptions!.find(x=>x.id===id),true,undefined,key);input("svcDate").value=date;input("svcDate").dispatchEvent(new Event("input"))}}
}
