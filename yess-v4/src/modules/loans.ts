import {loanEvent,loanView} from '../core/loanView'
import {dateLabel,rememberPanel,readPref,savePref} from '../components/format'
import {$,input,pesos,safe} from '../components/ui'
import {amount,enabled,find,own,today,type Book,type Entry} from '../core/ledger'
import {forgive,weightFor} from '../core/thirdParty'
import {createLoan,exceeds,feeFor,financed,monthly,owed,policy,progress,schedule,settle,types,undo,type Loan,type Policy} from '../core/loans'
import {options} from './directory'
import './loans.css'

const val=(id:string)=>input(id).value.trim()
const shortDate=(d:string)=>dateLabel(d)
const num=(n:number)=>(n/100).toFixed(2)
const cash=(id:string)=>amount(val(id))
const opt=(a:string[])=>a.map(x=>'<option>'+safe(x)+'</option>').join('')
const field=(id:string,label:string,value='',type='text')=>'<label>'+label+'<input id="'+id+'" type="'+type+'" value="'+value+'" '+(type==='text'?'inputmode="decimal" placeholder="0.00"':'')+'></label>'
const pick=(id:string,title:string,items:string[])=>'<label>'+title+'<select id="'+id+'">'+opt(items)+'</select></label>'
const line=(k:string,v:string)=>'<div class="loanLine"><span>'+safe(k)+'</span><strong>'+safe(v)+'</strong></div>'
const tag=(title:string,value:string)=>'<div><em>'+title+'</em><strong>'+value+'</strong></div>'
const starts=(b:Book)=>b.entries.filter(e=>e.loan?.opening)
const name=(b:Book,e:Entry)=>find(b,e.person!).name
function meter(b:Book,m:string){
  const {limit}=policy(b),{total,actual}=monthly(b,m)
  return '<div class="loanLine"><span>Compromisos</span><strong>'+pesos(total)+' / '+pesos(limit)+'</strong></div>'+
    '<progress max="'+limit+'" value="'+total+'"></progress><em>'+(total>limit?'Exceso de ':'Margen de ')+pesos(Math.abs(limit-total))+'</em>'+(actual!==total?'<em>Compromisos sin ponderar · '+pesos(actual)+'</em>':'')
}
export function mountLoans(get:()=>Book,commit:(b:Book)=>void,sync:()=>void,notify:(msg:string)=>void){
  const panel=$<HTMLDialogElement>('loans'),dialog=$<HTMLDialogElement>('loanDialog')
  let grouped=readPref('loanView')==='people'
  const expanded=new Set<string>(),details=new Set<string>()
  const search=input('loanSearch')
  const selectView=(value:boolean)=>{
    grouped=value
    savePref('loanView',value?'people':'list')
    drawList()
  }
  $('loanFlat').onclick=()=>selectView(false)
  $('loanPeople').onclick=()=>selectView(true)
  $('loanOrder').onchange=search.oninput=()=>drawList()
  const period=()=>val('period')||today().slice(0,7)
  input('period').value=period()
  let save:()=>void
  function form(title:string,html:string,action:()=>void,account=false){
    save=action
    $('loanHeading').textContent=title
    $('loanFields').innerHTML=html
    $('loanHint').textContent=$('loanError').textContent=''
    $('accountArea').hidden=!account
    const b=get()
    options(b,b.items.filter(x=>x.type==='account'&&own(x)&&enabled(b,x)),'loanAccount',b.primary)
    sync()
    dialog.showModal()
    dialog.querySelector('.fields')!.scrollTop=0
  }
  $('loanForm').onsubmit=ev=>{
    ev.preventDefault()
    try{save()}catch(e){$('loanError').textContent=e instanceof Error?e.message:'No se pudo guardar.'}
  }
  function store(next:Book,check=false,status?:string){
    if(next.entries!==get().entries&&next.entries[0]!.date>today())throw Error('Usa una fecha de operación hasta hoy. Los vencimientos sí pueden ser futuros.')
    const p=policy(next)
    if(check&&p.mode!=='Informativo'){
      const m=exceeds(get(),next)
      if(m){
        const msg='En '+m+' comprometerías '+pesos(monthly(next,m).total)+' de '+pesos(p.limit)+'.'
        if(p.mode==='Restrictivo')throw Error(msg+' Revisa el límite.')
        if(!confirm(msg+' ¿Continuar?'))return
      }
    }
    commit(next)
    if(status){search.value='';input('statusLoan').value=status;draw()}
    dialog.close()
    if(!panel.open)notify('Cambios guardados')
    else if(status)panel.querySelector('.fields')!.scrollTop=0
  }
  function draw(focus?:string){
    const b=get()
    $('loanHome').innerHTML='<div class="loanLine"><b>Préstamos y deudas</b><span>Ver →</span></div>'+meter(b,today().slice(0,7))
    if(!panel.open)return
    const m=period(),s=monthly(b,m)
    $('metrics').innerHTML='<div class="loanBox">'+meter(b,m)+
      '<details><summary>Desglose del mes</summary>'+line('Abonos pagados',pesos(s.paid))+line('Cuotas por cubrir',pesos(s.due))+line('Fijos y renovaciones',pesos(s.recurring))+line('Sin ponderar',pesos(s.actual))+line('Ajuste por terceros','−'+pesos(s.discount))+
      '<hr>'+line('Ingresos',pesos(s.income))+line('Gastos',pesos(s.expense))+line('Financiamiento recibido',pesos(s.received))+line('Capital devuelto',pesos(s.returned))+line('Capital prestado',pesos(s.lent))+line('Capital recuperado',pesos(s.recovered))+line('Flujo neto',pesos(s.flow))+
      line('Por pagar al cierre',pesos(s.debt))+line('Por cobrar al cierre',pesos(s.credit))+
      '<em>Incluye pagos y cuotas de tarjetas. Los fijos son previsiones. Las renovaciones con tarjeta cuentan al vencer el pago. Las deudas libres cuentan cuando pagas.</em></details></div>'
    rememberPanel($('metrics').querySelector('details')!,'loan')
    $('metrics').insertAdjacentHTML('beforeend','<div id="loanSummary" class="loanTotals"></div>')
    drawList(focus)
  }
  function drawList(focus?:string){
    const b=get(),container=$('loanList')
    const {list,groups,totals,debit,credit}=loanView(b,val('statusLoan'),val('loanOrder'),search.value,document.documentElement.dataset.amounts!=='hidden')
    $('loanSummary').innerHTML=tag('Debo hoy',pesos(debit))+tag('Me deben hoy',pesos(credit))
    $('loanFlat').setAttribute('aria-pressed',String(!grouped))
    $('loanPeople').setAttribute('aria-pressed',String(grouped))
    $('loanCount').textContent=list.length+(list.length===1?' préstamo':' préstamos')+(grouped?' · '+groups.length+(groups.length===1?' persona':' personas'):'')
    const cards=list.map(({e,s,out,due:date},i)=>{
      const next=s.dues.find(d=>d.remaining),t=totals.get(e.person!)!
      const n=t.collect-t.pay,pct=100*s.paid/s.loan.final
      const can=out?t.collect:t.pay
      const purchase=s.loan.purchase?b.entries.find(x=>x.id===s.loan.purchase):undefined
      const part=purchase?.parts?.find(p=>p.claim?.id===e.id)
      const link=part?'<em>'+safe(find(b,purchase!.account).name)+' · '+safe(part.title||find(b,part.category).name)+'</em>':purchase?'<em>💳 '+safe(find(b,purchase.account).name)+' · '+purchase.claim!.weight+' % sobre lo pendiente</em>':''
      const status=s.dues.length?s.dues.filter(d=>!d.remaining).length+' de '+s.dues.length+' cuotas'+(s.waived?' resueltas':'')+(next?' · '+pesos(next.applied)+' de '+pesos(next.cents-next.forgiven):''):Math.floor(pct)+(s.waived?' % resuelto':' % pagado')
      const log=[...s.payments,e].map((x,i)=>{
        const event=loanEvent(x)
        return '<div class="loanEvent"><div class="loanLine"><span>'+safe(shortDate(x.date))+' · '+event.label+'</span><strong data-flow="'+event.color+'">'+event.sign+pesos(x.cents)+'</strong></div>'+
        '<em>'+safe(x.account?find(b,x.account).name:'Sin flujo de efectivo')+(x.loan!.fee?' · Intereses y cargos '+pesos(x.loan!.fee):'')+'</em></div>'+
        (i===0&&!(part&&x===e)?'<button data-do="undo">'+(x===e?(purchase?'Eliminar compra y préstamo':'Eliminar préstamo'):x.loan!.waived?'Deshacer condonación':'Deshacer último abono')+'</button>':'')}).join('')
      return '<article class="loanBox" data-row="'+i+'"><em>'+safe(s.loan.type)+(grouped?'':' · '+safe(name(b,e)))+' · '+safe(shortDate(e.date))+'</em>'+line(e.title===s.loan.type?(out?'Por pagar':'Por cobrar'):e.title,pesos(s.remaining))+
        '<progress max="'+s.loan.final+'" value="'+s.paid+'"></progress><em>'+status+'</em>'+link+(s.waived?line('Condonado',pesos(s.waived)):'')+
        (date&&s.remaining?'<em>'+(date<today()?'Venció':'Siguiente pago')+' · '+shortDate(date)+' · '+pesos(next?.remaining??s.remaining)+'</em>':'')+
        '<details><summary>Detalle e historial</summary><h4>Desglose</h4>'+(purchase&&!part?line('Precio de compra',pesos(purchase.cents))+line('Cargos de tarjeta',pesos(purchase.terms?.fee||0)):line('Original',pesos(e.cents)))+line('Total pactado',pesos(s.loan.final))+line('Capital pendiente',pesos(s.capital))+line('Intereses y cargos pendientes',pesos(s.fees))+
        (s.dues.length?'<h4>Cuotas</h4>':'')+s.dues.map(d=>line(shortDate(d.date),(d.remaining?pesos(d.remaining)+' pendiente':d.forgiven?'Resuelta':'Cubierta ✓')+(d.forgiven?' · '+pesos(d.forgiven)+' condonado':''))).join('')+'<h4>Historial</h4>'+log+'</details>'+
        (s.remaining?(grouped?'':'<em>Neto con '+safe(name(b,e))+' · '+pesos(Math.abs(n))+(n>0?' a favor':n<0?' por pagar':'')+'</em>')+'<div class="loanLine">'+
        (!out?'<button data-do="forgive">Condonar</button>':'')+
        (can?'<button data-do="offset">Compensar</button>':'<span></span>')+'<button class="primary" data-do="pay">'+(out?'Abonar':'Cobrar')+'</button></div>':'')+'</article>'
    })
    container.innerHTML=(grouped?groups.map(g=>{
      const n=g.indices.length
      return '<details class="loanGroup"><summary><span>'+safe(g.person.emoji+' '+g.person.name)+'<small>'+n+(n===1?' préstamo':' préstamos')+'</small></span>'+
        '<span>'+(g.collect?'<small>Por cobrar <strong>'+pesos(g.collect)+'</strong></small>':'')+
        (g.pay?'<small>Por pagar <strong>'+pesos(g.pay)+'</strong></small>':'')+(!g.collect&&!g.pay?'Liquidado':'')+'</span></summary>'+
        g.indices.map(i=>cards[i]).join('')+'</details>'
    }).join(''):cards.join(''))||'<p class="help">'+(search.value?'Sin coincidencias. Prueba con otro nombre o importe.':'Sin préstamos en esta vista.')+'</p>'
    container.querySelectorAll<HTMLDetailsElement>('.loanGroup').forEach((group,i)=>{
      const id=groups[i]!.person.id
      group.open=expanded.has(id)
      group.ontoggle=()=>{if(group.isConnected)group.open?expanded.add(id):expanded.delete(id)}
    })
    container.querySelectorAll('article').forEach(el=>{
      const {e,s}=list[Number(el.dataset.row)]!,purchase=s.loan.purchase
      if(focus===e.id)el.dataset.focusLoan='yes'
      const detail=el.querySelector('details')!
      detail.open=details.has(e.id)
      detail.ontoggle=()=>{if(detail.isConnected)detail.open?details.add(e.id):details.delete(e.id)}
      el.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{
        if(btn.dataset.do==='forgive'){
          form('Condonar deuda',line(name(b,e),pesos(s.remaining))+field('waive','Importe a condonar',num(s.remaining))+field('waiveDate','Fecha',today(),'date')+
            '<p class="help">El importe propuesto condona todo el saldo. Cámbialo para cubrir solo las últimas cuotas. Quedará en el historial sin generar un gasto ni mover efectivo.'+(purchase?' La deuda con el banco se conserva completa.':'')+'</p>',()=>{
              const n=cash('waive')
              store(forgive(b,e,val('waiveDate'),n),false,n===s.remaining?'Liquidados':undefined)
            })
          return
        }
        if(btn.dataset.do!=='undo')return pay(e,btn.dataset.do==='offset')
        const last=progress(b,e).payments[0]||e
        if(confirm(last===e&&purchase?'¿Eliminar también la compra de la tarjeta y revertir su saldo?':last.loan!.pair?'¿Deshacer ambos lados de la compensación?':'¿Eliminar este registro y revertir su movimiento?')){
          try{const reverted=undo(b,last);input('statusLoan').value='Activos';commit(reverted)}catch(err){alert((err as Error).message)}
        }
      })
    })
  }
  function show(id?:string){

    const all=starts(get()),e=all.find(x=>x.id===id)
    input('statusLoan').value=e&&!progress(get(),e).remaining?'Liquidados':'Activos'
    if(!panel.open){if(panel.parentElement?.id==='screenSlot')panel.show();else panel.showModal()}
    search.value=''
    expanded.clear();details.clear()
    draw(id)
    panel.querySelector('.fields')!.scrollTop=0
    if(e){
      const card=panel.querySelector<HTMLElement>('[data-focus-loan]')!
      const parent=card.closest<HTMLDetailsElement>('.loanGroup')
      if(parent)parent.open=true
      card.querySelector('details')!.open=!e.loan?.opening?.purchase
      card.scrollIntoView({block:'start'})
    }
  }
  $('loanHome').onclick=$('entryLoans').onclick=()=>show()
  $('period').onchange=$('statusLoan').onchange=()=>draw()
  $('addLoan').onclick=()=>{
    const b=get()
    form('Nuevo préstamo',pick('loanType','Operación',[...types])+pick('party','Persona o institución<button type="button" class="addPerson" data-people="party">Buscar o crear ＋</button>',[])+
      '<label id="newParty" hidden>Nombre<input id="partyName" maxlength="50"></label><label>Concepto opcional<input id="concept" maxlength="60" placeholder="Ej. Laptop"></label>'+
      '<div class="loanGrid amounts">'+field('principal','Monto original')+field('final','Total opcional')+'</div>'+
      field('origin','Fecha de origen',today(),'date')+pick('plan','Pagos',['Libres','Fecha límite','Cuotas fijas','Personalizados'])+
      '<div id="schedule"></div>',()=>{
        let next=get(),person=val('party')
        if(!person){
          person=crypto.randomUUID()
          next={...next,items:[...next.items,{id:person,name:val('partyName'),type:'person',role:'Ambos',emoji:'👤',color:'#629af7'}]}
        }
        const date=val('origin'),cents=cash('principal'),final=val('final')?cash('final'):cents
        const l:Loan={type:val('loanType') as Loan['type'],final,plan:[]}
        if(val('plan')==='Fecha límite'){
          if(!val('deadline'))throw Error('Indica la fecha límite.')
          l.deadline=val('deadline')
        }
        if(val('plan')==='Cuotas fijas')l.plan=schedule(final,Number(val('count')),date,val('freq'),val('first'))
        if(val('plan')==='Personalizados')l.plan=Array.from($('schedule').querySelectorAll('.customDue'),row=>({
          date:row.querySelectorAll('input')[0]!.value,cents:amount(row.querySelectorAll('input')[1]!.value)}))
        const after=createLoan(next,l,person,date,cents,val('loanAccount'),val('concept'))
        store(after,owed(l),'Activos')
      },true)
    options(b,b.items.filter(x=>x.type==='person'&&enabled(b,x)),'party')
    $<HTMLSelectElement>('party').add(new Option('+ Nueva persona o institución',''))
    const toggle=()=>{
      $('newParty').hidden=!!val('party')
      $('accountArea').hidden=types.indexOf(val('loanType') as Loan['type'])>=3
      $('loanHint').textContent=$('accountArea').hidden?'Registra el gasto y la deuda. Tu cuenta cambia al abonar.':'Se genera un movimiento de financiamiento en esta cuenta.'
    }
    $('party').onchange=$('loanType').onchange=toggle
    toggle()
    $('plan').onchange=()=>{
      const box=$('schedule')
      box.innerHTML=''
      if(val('plan')==='Fecha límite')box.innerHTML=field('deadline','Liquidar antes de','','date')
      if(val('plan')==='Cuotas fijas')box.innerHTML='<div class="loanGrid">'+field('count','Cuotas','3','number')+pick('freq','Frecuencia',['Mensual','Quincenal','Semanal'])+'</div>'+field('first','Primer pago opcional','','date')+'<em>Vacío para iniciar un periodo después del origen. Quincenal equivale a 15 días.</em>'
      if(val('plan')==='Personalizados'){
        box.innerHTML='<button id="more" type="button">+ Añadir cuota</button>'
        const add=()=>{
          const row=document.createElement('div')
          row.className='customDue'
          row.innerHTML='<input aria-label="Fecha" type="date"><input aria-label="Importe" inputmode="decimal" placeholder="0.00"><button type="button" aria-label="Quitar cuota">✕</button>'
          row.querySelector('button')!.onclick=()=>{if(box.children.length>2)row.remove()}
          box.insertBefore(row,$('more'))
        }
        $('more').onclick=add
        add()
      }
    }
  }
  function pay(e:Entry,offset:boolean){
    const b=get(),s=progress(b,e),out=owed(s.loan)
    const others=starts(b).filter(x=>x.person===e.person&&owed(x.loan!.opening!)!==out&&progress(b,x).remaining)
    const suggested=offset?Math.min(s.remaining,progress(b,others[0]!).remaining):s.dues.find(x=>x.remaining)?.remaining??s.remaining
    form(offset?'Compensar':out?'Registrar abono':'Registrar cobro',line(name(b,e)+' · '+e.title,pesos(s.remaining))+
      (offset?pick('against','Cruzar con',others.map(x=>x.title+' · '+x.date+' · '+pesos(progress(b,x).remaining))):'')+
      field('paid','Importe',num(suggested))+field('payDate','Fecha',today(),'date')+
      '<div id="feeArea">'+field('charge','Intereses y cargos incluidos')+'<em>Propuesta proporcional. Ajusta el desglose según tu comprobante.</em></div>'+
      '<div id="excess" hidden>'+pick('extraChoice','¿Cómo registrar el excedente?',['Seleccionar','Ingreso por intereses','Corregir importe'])+'</div>',()=>{
        const n=cash('paid'),extra=Math.max(0,n-s.remaining)
        if(extra&&(offset||out||val('extraChoice')!=='Ingreso por intereses'))throw Error('Revisa el excedente antes de guardar.')
        const other=offset?others[$<HTMLSelectElement>('against').selectedIndex]:undefined
        const after=settle(get(),e,val('payDate'),n,val('loanAccount'),amount(val('charge'),true),other,extra)
        store(after,false,n>=s.remaining?'Liquidados':undefined)
      },!offset)
    $('feeArea').hidden=!s.fees
    const suggest=()=>{
      try{
        const n=cash('paid')
        input('charge').value=num(feeFor(s,n))
        $('excess').hidden=out||offset||n<=s.remaining
        $('loanHint').textContent=offset?'Reduce ambas deudas sin mover dinero entre cuentas.':'Capital · '+pesos(Math.min(n,s.remaining)-feeFor(s,n))
      }catch{$('loanHint').textContent=''}
    }
    $('paid').oninput=suggest
    $('charge').oninput=()=>{
      try{$('loanHint').textContent='Capital · '+pesos(Math.min(cash('paid'),s.remaining)-amount(val('charge'),true))}catch{$('loanHint').textContent=''}
    }
    if(offset)$('against').onchange=()=>{
      input('paid').value=num(Math.min(s.remaining,progress(b,others[$<HTMLSelectElement>('against').selectedIndex]!).remaining))
      suggest()
    }
    suggest()
  }
  $('configure').onclick=()=>{
    const b=get(),p=policy(b)
    form('Límite y compromisos',field('limit','Límite mensual',num(p.limit))+field('generalWeight','Compras para terceros (%)',String(weightFor(b)),'number')+'<em>Aplica a compras nuevas. Puedes cambiarlo por persona o por compra.</em>'+pick('modeLoan','Al adquirir compromisos',['Informativo','Preventivo','Restrictivo'])+
      '<p class="help">Informativo muestra el margen. Preventivo pide confirmación al superar el límite. Restrictivo bloquea nuevos compromisos fechados que lo excedan. Siempre puedes registrar pagos.</p>'+
      '<h3>Otros fijos</h3><em>Solo reservan margen. Para registrar renovaciones usa Suscripciones en Mi día.</em><div id="rules"></div><button type="button" id="addRule">+ Compromiso mensual</button>',()=>{
        const rules=Array.from($('rules').children,row=>{
          const [name,cents,start,end]=row.querySelectorAll('input')
          return {name:name!.value.trim(),cents:amount(cents!.value),start:start!.value,end:end!.value}
        })
        if(rules.some(r=>b.subscriptions?.some(s=>s.name.toLowerCase()===r.name.toLowerCase()&&(!r.end||r.end>=s.start.slice(0,7))&&(!s.end||s.end>=r.start))))throw Error('Ya hay una suscripción con ese nombre en el periodo.')
        const next={...b,revision:b.revision+1,policy:{weight:val('generalWeight')===''?75:Number(val('generalWeight')),limit:cash('limit'),mode:val('modeLoan') as Policy['mode'],rules}}
        store(next,true)
      })
    input('modeLoan').value=p.mode
    function append(rule?:Policy['rules'][number]){
      const row=document.createElement('div')
      row.className='loanBox'
      row.innerHTML='<label>Concepto<input maxlength="55" placeholder="Meli+"></label><label>Importe<input inputmode="decimal"></label><label>Desde<input type="month"></label><label>Hasta (opcional)<input type="month"></label><button type="button">Quitar</button>'
      const fields=row.querySelectorAll('input')
      fields[0]!.value=rule?.name||''
      fields[1]!.value=rule?num(rule.cents):''
      fields[2]!.value=rule?.start||period()
      fields[3]!.value=rule?.end||''
      row.querySelector('button')!.onclick=()=>row.remove()
      $('rules').append(row)
    }
    p.rules.forEach(append)
    $('addRule').onclick=()=>append()
  }
  return {draw,show}
}
