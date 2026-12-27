import {$,input,pesos,safe} from '../components/ui'
import {amount,enabled,find,own,path,today,update,validate,type Book} from '../core/ledger'
import {exceeds,monthly,policy,undo} from '../core/loans'
import {month,moveMonth,omit,receipt,register,saveService,scheduleDate,stopService,type Service} from '../core/subscriptions'
import {options} from './directory'
import './subscriptions.css'

const val=(id:string)=>input(id).value.trim()
const current=()=>month(today())
const fmt=(d:string)=>new Date(d+'T12:00:00').toLocaleDateString('es-MX',{month:'short',day:'numeric',year:'numeric'})
const frequency=['','Mensual','Bimestral','Trimestral','','','Semestral','','','','','','Anual']
function totals(b:Book,m:string){
  let paid=0,pending=0
  for(const s of b.subscriptions||[]){
    if(!scheduleDate(s,m)||s.skips.includes(m))continue
    const e=receipt(b,s,m)
    if(e)paid+=e.cents
    else pending+=s.cents
  }
  return {paid,pending}
}

export function mountServices(get:()=>Book,commit:(b:Book)=>void,sync:()=>void,loan:(id:string)=>void){
  const panel=$<HTMLDialogElement>('services'),dialog=$<HTMLDialogElement>('serviceDialog')
  const period=()=>val('serviceMonth')||current()
  function show(m=current(),focus?:string){
    input('serviceMonth').value=m
    if(!panel.open)panel.showModal()
    draw()
    panel.querySelector('.fields')!.scrollTop=0
    if(focus)Array.from($('serviceList').children).find(el=>(el as HTMLElement).dataset.service===focus)?.scrollIntoView({block:'start'})
  }
  $('serviceHome').onclick=()=>show()
  $('servicePrev').onclick=()=>show(moveMonth(period(),-1))
  $('serviceNext').onclick=()=>show(moveMonth(period(),1))
  input('serviceMonth').onchange=()=>show(period())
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
    if(!panel.open)return
    const m=period(),{paid,pending}=totals(b,m)
    $('serviceNotice').textContent=''
    $('serviceSummary').innerHTML='<div class="loanLine"><span>Pendiente <strong>'+pesos(pending)+'</strong></span><span>Registrado <strong>'+pesos(paid)+'</strong></span></div><em>Por mes de renovación. Las tarjetas cuentan para tu límite al vencimiento.</em>'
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
    const listForMonth=(b.subscriptions||[]).filter(s=>month(s.start)<=m&&(!s.end||s.end>=m))
    const next=(s:Service)=>{
      if(month(s.start)>m)return s.start
      for(let i=0;i<s.every;i++){
        const date=scheduleDate(s,moveMonth(m,i))
        if(date)return date
      }
      return ''
    }
    for(const s of listForMonth.sort((a,b)=>next(a).localeCompare(next(b)))){
      const date=scheduleDate(s,m),e=receipt(b,s,m),skip=s.skips.includes(m)
      const who=e?e.person:s.person,a=find(b,e?.account||s.account),c=find(b,e?.category||s.category)
      const status=e?'Registrado · '+fmt(e.date):skip?'Omitido':!date?'Próximo · '+(next(s)?fmt(next(s)):'Sin más cargos'):(date<today()?'Por confirmar':'Pendiente')+' · '+fmt(date)
      const action=box('<div class="loanLine"><strong>'+safe(c.emoji+' '+s.name)+'</strong><strong>'+pesos(e?.cents??s.cents)+'</strong></div>'+
        '<div class="serviceState">'+status+' · '+frequency[s.every]+'</div><em>'+safe(path(b,c)+' · '+path(b,a)+(who?' · A cargo de '+find(b,who).name:''))+'</em>'+
        (s.benefits.length?'<em>Incluye '+safe(s.benefits.join(', '))+'</em>':''))
      $<HTMLElement>('serviceList').lastElementChild!.setAttribute('data-service',s.id)
      if(e){
        const claim=e.claim
        if(!s.end||s.end>m)action('Mes siguiente',()=>show(moveMonth(m,1)))
        if(claim)action('Ver cobro',()=>loan(claim.id))
        else action('Desvincular',()=>{
          if(confirm('¿Conservar el gasto en Actividad y dejar esta renovación pendiente?'))
            commit(validate({...b,revision:b.revision+1,entries:b.entries.map(x=>x===e?{...x,renewal:undefined}:x)}))
        })
        action('Revertir cargo',()=>{
          if(confirm('¿Eliminar el gasto de Actividad y su posible cuenta por cobrar?'))
            commit(claim?undo(b,b.entries.find(x=>x.id===claim.id)!):update(b,e.id))
        })
      }else if(date){
        if(!skip)action('Registrar cargo',()=>form(s,true),true)
        action(skip?'Reactivar':'Omitir este mes',()=>apply(omit(b,s,m)))
      }
      if(!e){
        if(date&&!skip)action('Editar',()=>form(s))
        action('Finalizar',()=>{
          if(confirm('¿Dejar de prever '+s.name+' desde '+m+' inclusive? Esto solo cambia YESS.'))commit(stopService(b,s,m))
        })
      }
    }
    if(!listForMonth.length)box('<strong>Sin servicios en este mes</strong><em>Agrega un servicio y confirma cada cargo cuando se realice.</em>')
    policy(b).rules.forEach((r,i)=>{
      if(r.start<=m&&(!r.end||r.end>=m))box('<strong>'+safe(r.name)+' · '+pesos(r.cents)+'</strong><em>Fijo sin seguimiento de cargos</em>')('Convertir fijo',()=>form(undefined,false,i))
    })
  }
  function form(s?:Service,pay=false,fixed?:number){
    const b=get(),m=period(),r=fixed===undefined?undefined:policy(b).rules[fixed]
    const first=s?scheduleDate(s,m)||s.start:m===current()?today():m+'-01'
    const categories=b.items.filter(x=>x.type==='category'&&x.scope!=='Ingreso'&&enabled(b,x))
    $('serviceHeading').textContent=pay?s!.name:s?'Editar servicio':r?'Convertir fijo':'Nuevo servicio'
    $('serviceError').textContent=''
    $('serviceGroup').hidden=pay
    $('serviceHint').textContent=pay?'Los cambios solo afectan este cargo. Si eliges otra persona, se creará una cuenta por cobrar.':s?'Los cambios se aplican desde la primera fecha indicada.':r?'Sustituye al fijo desde el primer mes de cobro.':'YESS espera tu confirmación antes de registrar cada gasto.'
    $('serviceFields').innerHTML=(pay?'':(!r&&!s?'<div class="serviceOps"><button type="button" id="meli">Meli+</button><button type="button" id="googleIA">Google IA Pro</button></div>':'')+
      '<label>Servicio<input id="svcName" maxlength="70" required></label>')+
      '<label>Importe en MXN<input id="svcAmount" inputmode="decimal" placeholder="0.00" required></label>'+
      '<label>'+(pay?'Fecha real del cargo':'Primer cobro')+'<input type="date" id="svcDate" required></label>'+
      (pay?'':'<label>Frecuencia<select id="svcEvery">'+frequency.map((x,i)=>x?'<option value="'+i+'">'+x+'</option>':'').join('')+'</select></label><label>Incluye sin costo adicional<input id="svcBenefits" placeholder="Separa los beneficios con comas"></label><label>Último mes (opcional)<input id="svcEnd" type="month"></label>')+
      '<label>¿Quién cubre el gasto?<button type="button" class="addPerson" data-people="svcWho">Buscar o crear ＋</button><select id="svcWho"></select></label>'+(pay?'<label id="svcMatch" hidden>Gasto coincidente<select id="svcExisting"></select></label>':'')
    options(b,b.items.filter(x=>x.type==='account'&&(own(x)||x.card)&&enabled(b,x)),'serviceAccount',s?.account||b.primary)
    options(b,categories,'serviceCategory',s?.category||categories.find(c=>c.name==='Otro')?.id||'')
    options(b,b.items.filter(x=>x.type==='person'&&enabled(b,x)),'svcWho',s?.person)
    const who=$<HTMLSelectElement>('svcWho')
    who.prepend(new Option('Yo',''))
    who.value=s?.person||''
    input('svcDate').value=first
    input('svcAmount').value=s||r?((s||r)!.cents/100).toFixed(2):''
    if(!pay){
      input('svcName').value=s?.name||r?.name||''
      input('svcBenefits').value=s?.benefits.join(', ')||''
      input('svcEvery').value=String(s?.every||1)
      input('svcEnd').value=s?.end||r?.end||''
      if(!s&&!r)for(const [id,name,benefit,category] of [['meli','Meli+','Disney+','Ocio'],['googleIA','Google IA Pro','','Educación']] as const){
        $(id).onclick=()=>{
          input('svcName').value=name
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
        if(who.value)return
        let cents:number
        try{cents=amount(val('svcAmount'))}catch{return}
        for(const e of b.entries)if(e.kind==='Gasto'&&!e.person&&!e.claim&&!e.renewal&&!e.loan&&!e.review&&!e.parts&&!e.terms&&e.account===val('serviceAccount')&&e.date===val('svcDate')&&e.cents===cents)
          select.add(new Option('Vincular · '+(e.title||path(b,find(b,e.category))),e.id))
        if(select.length){
          select.prepend(new Option('Elige cómo registrarlo',''))
          select.add(new Option('Crear otro gasto','new'))
          select.value=''
          $('svcMatch').hidden=false
        }
      }
      for(const id of ['svcAmount','svcDate','svcWho'])$(id).oninput=matches
      $('serviceAccount').onchange=matches
      matches()
    }
    if(!pay)$('serviceAccount').onchange=null
    sync()
    $('saveService').textContent=pay?'Confirmar cargo':'Guardar'
    $('serviceForm').onsubmit=ev=>{
      ev.preventDefault()
      try{
        const account=val('serviceAccount'),person=who.value||undefined,start=val('svcDate')
        if(pay){
          const match=val('svcExisting')
          if(!$('svcMatch').hidden&&!match)throw Error('Elige si quieres vincular el gasto existente.')
          commit(register(get(),s!,m,start,val('svcAmount'),account,person,match==='new'?undefined:match))
        }else{
          const draft:Service={id:crypto.randomUUID(),name:val('svcName'),start,end:val('svcEnd')||undefined,account,person,category:val('serviceCategory'),every:Number(val('svcEvery')),cents:amount(val('svcAmount')),benefits:val('svcBenefits').split(',').map(x=>x.trim()).filter(Boolean),skips:[]}
          if(!apply(saveService(get(),draft,s,fixed)))return
          show(month(start))
        }
        dialog.close()
      }catch(e){$('serviceError').textContent=(e as Error).message}
    }
    dialog.showModal()
    dialog.querySelector('.fields')!.scrollTop=0
  }
  return {draw,show}
}
