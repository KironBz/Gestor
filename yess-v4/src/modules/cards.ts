import {calculate} from '../core/calculator'
import {actions,actionName,details,periods} from './cardPeriods'
import type {CardAction} from '../core/cards'
import {dateLabel,rememberPanel} from '../components/format'
import {amount,enabled,find,today,type Book,type Entry,type Kind} from '../core/ledger'
import {drawCommission,exposure,reduction,cards,installments,related,statement,type Card} from '../core/cards'
import {exceeds,policy} from '../core/loans'
import {$,input,pesos,safe} from '../components/ui'
import {movement} from '../components/movement'
import './cards.css'

const value=(id:string)=>input(id).value.trim()
const fmt=(c:number)=>(c/100).toFixed(2)
const date=(d:string)=>dateLabel(d)
const line=(label:string,v:string)=>'<div class="loanLine"><span>'+safe(label)+'</span><strong>'+safe(v)+'</strong></div>'

export function fillCard(c?:Card){
  input('drawUnit').value=c?.drawFee?.unit??'fixed'
  input('drawDefault').value=c?.drawFee?fmt(c.drawFee.value):''
  input('canAdvance').checked=!!c?.advances
  input('creditLine').value=c?fmt(c.limit):''
  input('cutDay').value=c?String(c.cut):''
  input('payDay').value=c?String(c.pay):''
  input('cardState').value=c?.status||'Activa'
  for(const key of ['issuer','network','digits'] as const)input(key).value=c?.[key]||''
  input('rate').value=c?.rate===undefined?'':String(c.rate)
  input('annualDate').value=c?.annualDate??''
  input('annual').value=c?.annual===undefined?'':fmt(c.annual)
  $<HTMLDetailsElement>('cardExtras').open=false
}
export function readCard(c?:Card):Card{
  return {drawFee:value('drawDefault')?{unit:value('drawUnit')==='percent'?'percent':'fixed',value:amount(value('drawDefault'),true)}:undefined,
    advances:input('canAdvance').checked,confirmed:c?.confirmed,limit:amount(value('creditLine')),cut:Number(value('cutDay')),pay:Number(value('payDay')),
    issuer:value('issuer'),network:value('network'),digits:value('digits'),status:value('cardState') as Card['status'],
    annualDate:value('annual')&&value('annualDate')||undefined,annual:value('annual')?amount(value('annual'),true):undefined,rate:value('rate')?Number(value('rate').replace(',','.')):undefined,
    since:c?.since||today(),minimums:c?.minimums||{}}
}
export function mountCards(get:()=>Book,commit:(b:Book)=>void,open:(k:Kind,e?:Entry,preset?:string,cardId?:string)=>void){
  const panel=$<HTMLDialogElement>('cards'),select=$<HTMLSelectElement>('cardSelect')
  let previous:Entry|undefined
  function draw(id=select.value){
    const b=get(),list=cards(b).filter(x=>enabled(b,x))
    const debt=list.reduce((n,x)=>n+statement(b,x,today()).net,0)
    $('cardHome').innerHTML='<span>💳 Tarjetas de crédito<em>'+(list.length?'Deuda total · '+pesos(debt):'Configura tu primera tarjeta')+'</em></span><span>Ver →</span>'
    if(!panel.open)return
    select.replaceChildren(...list.map(a=>new Option(a.emoji+' '+a.name,a.id)))
    $('cardTools').hidden=!list.length
    $('cardNotice').textContent=''
    select.hidden=!list.length
    const a=list.find(x=>x.id===id)||list[0]
    const body=$('cardBody')
    if(!a?.card){
      body.innerHTML='<p>Agrega una tarjeta para ver los cortes y las mensualidades. Si ya tienes una cuenta de crédito, edítala en Cuentas para configurar sus fechas.</p>'
      return
    }
    select.value=a.id
    const c=a.card,s=statement(b,a,today()),events=b.entries.filter(e=>e.account===a.id||e.to===a.id).sort((x,y)=>y.date.localeCompare(x.date))
    const future=s.slices.filter(x=>x.left&&x.cut>s.next)
    const upcoming=new Map<string,number>()
    for(const x of future)upcoming.set(x.due,(upcoming.get(x.due)||0)+x.left)
    const cutMin=c.minimums[s.cut]
    const labels=new Map(events.map(e=>[e.id,e.title||(!e.to?find(b,e.category).name:'Disposición · '+find(b,e.to).name)]))
    const ranges=exposure(b,s.slices,today())
    const rows=(due?:string)=>s.slices.map((x,i)=>{
      if(!x.left||!(due?x.due===due:x.cut<=s.cut))return ''
      const purchase=events.find(e=>e.id===x.id)
      const part=x.part===undefined?undefined:purchase?.parts?.[x.part]
      const counted=x.left-reduction(ranges[i]!,x.amount-x.left,x.amount)
      return line((part?.title||(part?find(b,part.category).name:labels.get(x.id))||'Saldo inicial')+(x.count>1?' · '+x.index+' de '+x.count:''),pesos(x.left))+
        ((part?.claim||purchase?.claim)?'<em>'+safe(find(b,(part?.person||purchase?.person)!).name)+' · Para tu límite '+pesos(counted)+'</em>':'')
    }).join('')
    body.innerHTML='<div class="plastic" style="--accent:'+a.color+'"><div class="loanLine"><strong>'+safe(a.emoji+' '+a.name)+'</strong><span>'+safe(c.status)+'</span></div>'+
      '<small>Crédito disponible</small><div class="creditNumber">'+pesos(s.available)+'</div>'+
      '<progress value="'+s.net+'" max="'+c.limit+'"></progress>'+line('Utilizado',pesos(s.net)+' / '+pesos(c.limit))+
      '<small>'+safe([c.issuer,c.network,c.digits?'•••• '+c.digits:''].filter(Boolean).join(' · '))+'</small></div>'+
      '<div class="cardOps"><button class="primary" id="buyCard" '+(c.status!=='Activa'?'disabled':'')+'>Comprar</button><button id="drawCard" '+(c.status!=='Activa'?'disabled':'')+'>Transferir o retirar</button><button id="payCard">Pagar</button><button id="rewardCard">Otros abonos</button></div>'+
      line('Deuda neta',pesos(s.net))+(s.credits?line('Saldo a favor',pesos(s.credits)):'')+
      '<section class="loanBox"><em>Corte del '+date(s.cut)+'</em>'+line('Facturado pendiente',pesos(s.billed))+line('Vencido primero',pesos(s.overdue))+line('Facturado sin vencer',pesos(s.billed-s.overdue))+
      (s.billed?'<details><summary>Cargos incluidos</summary>'+rows()+'</details>':'')+
      line('Fecha de pago del corte',date(s.due))+
      line('Mínimo pendiente',s.minimum===undefined?'Sin registrar':pesos(s.minimum))+
      '<details><summary>Registrar mínimo del corte</summary><label>Importe original del estado de cuenta<input id="minBill" inputmode="decimal" value="'+(cutMin===undefined?'':fmt(cutMin))+'"></label><button id="saveMin">Guardar mínimo</button><em id="minError" role="alert"></em></details>'+
      '<em>Estimación con tus movimientos. Confirma importes y fechas en el estado de cuenta.</em></section>'+
      '<details class="loanBox"><summary>Confirmar y comparar cortes</summary><em>La diferencia se conserva como referencia. Confirma con el total al cierre, antes de pagos posteriores.</em>'+periods(b,a,s)+'</details>'+
      '<details class="loanBox"><summary>En curso · '+pesos(s.current)+'</summary>'+line('Próximo corte',date(s.next))+line('Cargos después del corte',pesos(s.after))+
      [...new Set(s.slices.filter(x=>x.cut===s.next).map(x=>x.due))].map(d=>rows(d)).join('')+'</details>'+
      line('Cuotas posteriores',pesos(s.future))+
      '<details id="futurePayments" class="loanBox"><summary>Mensualidades futuras · '+upcoming.size+'</summary>'+
      ([...upcoming].map(([d,n])=>'<details><summary>'+date(d)+' · '+pesos(n)+'</summary>'+rows(d)+'</details>').join('')||'<em>Sin pagos futuros.</em>')+'</details>'+
      '<details class="loanBox" id="cardPayments"><summary>Pagos y abonos · '+s.history.size+'</summary>'+
      [...s.history.values()].reverse().map(r=>'<details><summary>'+date(r.entry.date)+' · '+actionName(r.entry)+' · '+pesos(r.entry.cents)+'</summary>'+details(b,r)+'</details>').join('')+'</details>'+
      '<h3>Movimientos</h3><em>Toca una compra para otra persona para ver su préstamo. Puedes diferir compras personales de contado pendientes.</em><div id="cardEvents">'+
      (events.map(e=>movement(b,e)).join('')||'<p>Sin movimientos.</p>')+'</div>'
    rememberPanel($<HTMLDetailsElement>('futurePayments'),'card')
    body.querySelectorAll<HTMLElement>('.closePeriod').forEach(box=>{
      box.querySelectorAll('button').forEach(button=>button.onclick=()=>{
        try{
          const confirmed={...c.confirmed},key=box.dataset.cut!
          if(button.hasAttribute('data-reset'))delete confirmed[key]
          else{
            const n=amount(box.querySelector('input')!.value,true)
            if(n<0)throw Error('Usa un importe de cero o mayor.')
            confirmed[key]=n
          }
          commit({...b,revision:b.revision+1,items:b.items.map(x=>x===a?{...a,card:{...c,confirmed}}:x)})
          const target=body.querySelector<HTMLDetailsElement>('[data-cut="'+key+'"]')!
          target.closest('details.loanBox')!.setAttribute('open','')
          target.open=true
        }catch(err){box.querySelector('em')!.textContent=(err as Error).message}
      })
    })
    $('buyCard').onclick=()=>open('Gasto',undefined,'',a.id)
    $('drawCard').onclick=()=>{
      open('Transferencia')
      input('account').value=a.id
      input('account').dispatchEvent(new Event('change',{bubbles:true}))
      $('caption').textContent='Transferir o retirar · '+a.name
    }
    $('payCard').onclick=()=>open('Transferencia',undefined,s.billed?fmt(s.billed):'',a.id)
    $('rewardCard').onclick=()=>open('Ingreso',undefined,'',a.id)
    $('saveMin').onclick=()=>{
      try{
        const minimums={...c.minimums}
        if(value('minBill'))minimums[s.cut]=amount(value('minBill'),true)
        else delete minimums[s.cut]
        if((minimums[s.cut]??0)<0)throw Error('Revisa el mínimo.')
        commit({...b,revision:b.revision+1,items:b.items.map(x=>x===a?{...a,card:{...c,minimums}}:x)})
      }catch(e){$('minError').textContent=(e as Error).message}
    }
    $('cardEvents').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>open(events[i]!.kind,events[i]))
  }
  function show(id?:string){
    if(!panel.open){if(panel.parentElement?.id==='screenSlot')panel.show();else panel.showModal()}
    draw(id)
    panel.querySelector('.fields')!.scrollTop=0
  }
  select.onchange=()=>draw()
  $('cardHome').onclick=()=>show()
  let manual=''
  input('drawCost').oninput=()=>{manual=value('account')}
  function prepare(e?:Entry,copy=false){
    manual=e?.to&&find(get(),e.account).card?e.account:''
    input('drawCost').value=manual?fmt(e?.terms?.commission??0):''
    previous=copy?undefined:e
    $('cardAction').replaceChildren()
    $<HTMLSelectElement>('purchaseMode').selectedIndex=e?.terms&&e.terms.count>1?e.terms.fee>(e.terms.commission??0)?2:1:0
    input('termMonths').value=String(e?.terms&&e.terms.count>1?e.terms.count:3)
    input('termTotal').value=e?.terms?.fee?fmt(e.cents+e.terms.fee-(e.terms.commission??0)):''
  }
  function sync(k:Kind){
    const draw=k==='Transferencia'&&!!value('account')&&!!find(get(),value('account')).card
    const id=value(k==='Transferencia'&&!draw?'to':'account')
    $('drawLabel').hidden=!draw
    if(draw&&manual!==id){
      manual=''
      let cents=0
      try{cents=calculate(value('amount'))}catch{}
      input('drawCost').value=fmt(drawCommission(find(get(),id).card!,cents))
    }
    const card=id?find(get(),id).card:undefined
    $('purchase').hidden=!card||k!=='Gasto'&&!draw
    if($('purchase').hidden&&$('purchase').contains($('pad')))$('amount').focus()
    $('cardAllocation').hidden=!card||k==='Gasto'||draw
    $('cardHint').hidden=!card
    if(!card)return
    const mode=$<HTMLSelectElement>('purchaseMode').selectedIndex
    $('monthsLabel').hidden=mode===0
    $('costLabel').hidden=mode!==2
    if(mode!==2&&(!draw||document.activeElement===input('termTotal'))&&$('purchase').contains($('pad')))$('amount').focus()
    const hint=$('cardHint')
    hint.textContent=k==='Ingreso'?'Abono a la tarjeta por cashback. No aumenta el efectivo.':k==='Transferencia'?'Pago de tarjeta. Reduce la deuda sin duplicar el gasto.':''
    if(k!=='Gasto'&&!draw){
      const select=$<HTMLSelectElement>('cardAction')
      const opts:CardAction[]=k==='Ingreso'?['cashback','refund','adjustment']:['payment','billed','deposit']
      if(k==='Transferencia'&&(card.advances||previous?.cardAction==='advance'&&previous.to===id))opts.push('advance')
      const prior=select.dataset.card===id&&select.value||previous?.cardAction
      select.dataset.card=id
      select.replaceChildren(...opts.map(x=>new Option(actions[x],x)))
      if(prior&&opts.includes(prior as CardAction))select.value=prior
      select.onchange=()=>sync(k)
      const action=select.value as CardAction
      hint.textContent=({payment:'Primero lo vencido, luego lo facturado y después el periodo abierto.',advance:'Tras cubrir lo anterior se adelantan cuotas futuras en orden.',billed:'El resto queda a favor hasta el siguiente corte.',deposit:'Se guarda a favor hasta el siguiente corte.',refund:'Reduce el saldo. El gasto original conserva su importe.',adjustment:'Corrige el saldo sin registrar un ingreso.',cashback:'Se registra como ingreso en la tarjeta.'})[action]
      try{
        const b=get(),cents=calculate(value('amount')),day=value('date')
        const e:Entry={id:previous?.id??'preview',kind:k,cents,date:day,account:value('account'),to:k==='Transferencia'?id:undefined,cardAction:action,title:'',note:'',category:''}
        const entries=previous?b.entries.map(x=>x.id===e.id?e:x):[e,...b.entries]
        const plan=statement({...b,entries},find(b,id),day)
        const r=plan.history.get(e.id)!
        $('cardPreview').innerHTML=details(b,r)+line('Facturado pendiente',pesos(plan.billed))+line('En curso',pesos(plan.current))+line('Cuotas posteriores',pesos(plan.future))
      }catch{$('cardPreview').textContent='Indica el importe y la fecha para revisar el reparto.'}
      return
    }
    try{
      const cents=calculate(value('amount')),n=mode?Number(value('termMonths')):1
      const commission=draw?amount(value('drawCost')||'0',true):0
      const total=(mode===2?amount(value('termTotal')):cents)+commission
      const d=previous&&(!previous.terms||previous.terms.count===1)&&mode?today():previous?.terms?.from||value('date')
      const first=installments(card,'',d,total,n)[0]!
      hint.textContent=(draw?'Destino '+pesos(cents)+' · Cargo total '+pesos(total)+(mode===2?' (indica el total con intereses sin comisión)':'')+' · ':'')+(previous&&(!previous.terms||previous.terms.count===1)&&mode?'Diferir desde hoy · ':'')+'Primer pago estimado · '+pesos(first.amount)+' el '+date(first.due)
    }catch{hint.textContent='Ingresa el importe para ver el primer pago.'}
  }
  function apply(row:Entry){
    const b=get()
    if(!related(b,row))return
    const draw=!!row.to&&!!find(b,row.account).card
    if((!draw&&row.to)||row.kind==='Ingreso'){
      row.cardAction=value('cardAction') as CardAction
      if(row.cardAction==='advance'&&!related(b,row)?.advances&&previous?.cardAction!=='advance')throw Error('Activa los adelantos en esta tarjeta.')
      if(row.cardAction==='advance'){
        const bank=find(b,row.to!)
        const plan=statement({...b,entries:previous?b.entries.map(x=>x.id===row.id?row:x):[row,...b.entries]},bank,row.date)
        if(!plan.history.get(row.id)?.parts.some(x=>x.phase==='Adelanto'))throw Error('No hay cuotas futuras que adelantar con este importe. Elige Pago de tarjeta.')
      }
      if(!row.title||previous&&row.title===actionName(previous))row.title=actionName(row)
      return
    }
    const mode=$<HTMLSelectElement>('purchaseMode').selectedIndex
    const commission=draw?amount(value('drawCost')||'0',true):0
    if(commission<0)throw Error('La comisión no puede ser negativa.')
    if(!mode){
      if(commission)row.terms={count:1,fee:commission,commission,from:row.date}
      return
    }
    const fee=commission+(mode===2?amount(value('termTotal'))-row.cents:0)
    if(mode===2&&fee<=commission)throw Error('El total con intereses debe superar el precio.')
    const defer=previous&&(!previous.terms||previous.terms.count===1)&&previous.account===row.account&&previous.kind===row.kind
    if(defer){
      const s=statement(b,find(b,row.account),today())
      if(s.slices.some(x=>x.id===previous!.id&&x.left!==x.amount))throw Error('Solo se pueden diferir cargos pendientes sin abonos.')
    }
    row.terms={commission:commission||undefined,count:Number(value('termMonths')),fee,from:defer?today():previous?.terms&&previous.terms.from>previous.date?previous.terms.from:row.date}
  }
  function accept(next:Book,e:Entry){
    if(!related(next,e)||e.kind!=='Gasto'&&!(e.to&&find(next,e.account).card)||policy(next).mode==='Informativo')return true
    const m=exceeds(get(),next)
    if(!m)return true
    if(policy(next).mode==='Restrictivo')throw Error('La operación excede el límite de compromisos en '+m+'.')
    return confirm('Excedes el límite de compromisos en '+m+'. ¿Continuar?')
  }
  return {show,draw,prepare,sync,apply,accept}
}
