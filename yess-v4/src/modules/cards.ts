import {dateLabel,rememberPanel} from '../components/format'
import {amount,enabled,find,today,type Book,type Entry,type Kind} from '../core/ledger'
import {exposure,reduction,cards,installments,related,statement,type Card} from '../core/cards'
import {exceeds,policy} from '../core/loans'
import {$,input,pesos,safe} from '../components/ui'
import {movement} from '../components/movement'
import './cards.css'

const value=(id:string)=>input(id).value.trim()
const fmt=(c:number)=>(c/100).toFixed(2)
const date=(d:string)=>dateLabel(d)
const line=(label:string,v:string)=>'<div class="loanLine"><span>'+safe(label)+'</span><strong>'+safe(v)+'</strong></div>'

export function fillCard(c?:Card){
  input('creditLine').value=c?fmt(c.limit):''
  input('cutDay').value=c?String(c.cut):''
  input('payDay').value=c?String(c.pay):''
  input('cardState').value=c?.status||'Activa'
  for(const key of ['issuer','network','digits'] as const)input(key).value=c?.[key]||''
  input('rate').value=c?.rate===undefined?'':String(c.rate)
  input('annual').value=c?.annual===undefined?'':fmt(c.annual)
  $<HTMLDetailsElement>('cardExtras').open=false
}
export function readCard(c?:Card):Card{
  return {limit:amount(value('creditLine')),cut:Number(value('cutDay')),pay:Number(value('payDay')),
    issuer:value('issuer'),network:value('network'),digits:value('digits'),status:value('cardState') as Card['status'],
    annual:value('annual')?amount(value('annual'),true):undefined,rate:value('rate')?Number(value('rate').replace(',','.')):undefined,
    since:c?.since||today(),minimums:c?.minimums||{}}
}
export function mountCards(get:()=>Book,commit:(b:Book)=>void,open:(k:Kind,e?:Entry,preset?:string,cardId?:string)=>void){
  const panel=$<HTMLDialogElement>('cards'),select=$<HTMLSelectElement>('cardSelect')
  let previous:Entry|undefined
  function draw(id=select.value){
    const b=get(),list=cards(b).filter(x=>enabled(b,x))
    const debt=list.reduce((n,x)=>n+statement(b,x,today()).debt,0)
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
    const future=s.slices.filter(x=>x.left&&x.cut>s.cut)
    const upcoming=new Map<string,number>()
    for(const x of future)upcoming.set(x.due,(upcoming.get(x.due)||0)+x.left)
    const cutMin=c.minimums[s.cut]
    const labels=new Map(events.map(e=>[e.id,e.title||(!e.to?find(b,e.category).name:'')]))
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
      '<progress value="'+s.debt+'" max="'+c.limit+'"></progress>'+line('Utilizado',pesos(s.debt)+' / '+pesos(c.limit))+
      '<small>'+safe([c.issuer,c.network,c.digits?'•••• '+c.digits:''].filter(Boolean).join(' · '))+'</small></div>'+
      '<div class="cardOps"><button class="primary" id="buyCard" '+(c.status!=='Activa'?'disabled':'')+'>Comprar</button><button id="payCard">Pagar</button><button id="rewardCard">Cashback</button></div>'+
      line('Deuda total',pesos(s.debt))+(s.credits?line('Saldo a favor',pesos(s.credits)):'')+
      '<section class="loanBox"><em>Corte del '+date(s.cut)+'</em>'+line('Pago para no generar intereses',pesos(s.billed))+
      (s.billed?'<details><summary>Compras incluidas</summary>'+rows()+'</details>':'')+
      line('Fecha de pago',date(s.due))+(s.overdue?line('Vencido',pesos(s.overdue)):'')+
      line('Mínimo pendiente',s.minimum===undefined?'Sin registrar':pesos(s.minimum))+
      '<details><summary>Registrar mínimo del corte</summary><label>Importe original del estado de cuenta<input id="minBill" inputmode="decimal" value="'+(cutMin===undefined?'':fmt(cutMin))+'"></label><button id="saveMin">Guardar mínimo</button><em id="minError" role="alert"></em></details>'+
      '<em>Estimación con tus movimientos. Confirma importes y fechas en el estado de cuenta.</em></section>'+
      line('Compras después del corte',pesos(s.after))+line('Próximo corte',date(s.next))+
      '<details id="futurePayments" class="loanBox"><summary>Mensualidades futuras · '+upcoming.size+'</summary>'+
      ([...upcoming].map(([d,n])=>'<details><summary>'+date(d)+' · '+pesos(n)+'</summary>'+rows(d)+'</details>').join('')||'<em>Sin pagos futuros.</em>')+'</details>'+
      '<h3>Movimientos</h3><em>Toca una compra para otra persona para ver su préstamo. Puedes diferir compras personales de contado pendientes.</em><div id="cardEvents">'+
      (events.map(e=>movement(b,e)).join('')||'<p>Sin movimientos.</p>')+'</div>'
    rememberPanel($<HTMLDetailsElement>('futurePayments'),'card')
    $('buyCard').onclick=()=>open('Gasto',undefined,'',a.id)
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
  function prepare(e?:Entry){
    previous=e
    $<HTMLSelectElement>('purchaseMode').selectedIndex=e?.terms?e.terms.fee?2:1:0
    input('termMonths').value=String(e?.terms?.count||3)
    input('termTotal').value=e?.terms?.fee?fmt(e.cents+e.terms.fee):''
  }
  function sync(k:Kind){
    const id=value(k==='Transferencia'?'to':'account')
    const card=id?find(get(),id).card:undefined
    $('purchase').hidden=!card||k!=='Gasto'
    if($('purchase').hidden&&$('purchase').contains($('pad')))$('amount').focus()
    $('cardHint').hidden=!card
    if(!card)return
    const mode=$<HTMLSelectElement>('purchaseMode').selectedIndex
    $('monthsLabel').hidden=mode===0
    $('costLabel').hidden=mode!==2
    if(mode!==2&&$('purchase').contains($('pad')))$('amount').focus()
    const hint=$('cardHint')
    hint.textContent=k==='Ingreso'?'Abono a la tarjeta por cashback. No aumenta el efectivo.':k==='Transferencia'?'Pago de tarjeta. Reduce la deuda sin duplicar el gasto.':''
    if(k!=='Gasto')return
    try{
      const cents=amount(value('amount')),n=mode?Number(value('termMonths')):1
      const total=mode===2?amount(value('termTotal')):cents
      const d=previous&&!previous.terms&&mode?today():previous?.terms?.from||value('date')
      const first=installments(card,'',d,total,n)[0]!
      hint.textContent=(previous&&!previous.terms&&mode?'Diferir desde hoy · ':'')+'Primer pago estimado · '+pesos(first.amount)+' el '+date(first.due)
    }catch{hint.textContent='Ingresa el importe para ver el primer pago.'}
  }
  function apply(row:Entry){
    const b=get()
    if(!related(b,row))return
    if(row.to){
      if(!row.title)row.title='Pago de tarjeta'
      return
    }
    if(row.kind==='Ingreso'){
      if(!row.title)row.title='Cashback'
      return
    }
    const mode=$<HTMLSelectElement>('purchaseMode').selectedIndex
    if(!mode)return
    const fee=mode===2?amount(value('termTotal'))-row.cents:0
    if(mode===2&&fee<=0)throw Error('El total con intereses debe superar el precio.')
    const defer=previous&&!previous.terms&&previous.account===row.account&&previous.kind==='Gasto'
    if(defer){
      const s=statement(b,find(b,row.account),today())
      if(s.slices.some(x=>x.id===previous!.id&&x.left!==x.amount))throw Error('Solo se pueden diferir compras pendientes sin abonos.')
    }
    row.terms={count:Number(value('termMonths')),fee,from:defer?today():previous?.terms&&previous.terms.from>previous.date?previous.terms.from:row.date}
  }
  function accept(next:Book,e:Entry){
    if(!related(next,e)||e.kind!=='Gasto'||policy(next).mode==='Informativo')return true
    const m=exceeds(get(),next)
    if(!m)return true
    if(policy(next).mode==='Restrictivo')throw Error('La compra excede el límite de compromisos en '+m+'.')
    return confirm('Excedes el límite de compromisos en '+m+'. ¿Continuar?')
  }
  return {show,draw,prepare,sync,apply,accept}
}
