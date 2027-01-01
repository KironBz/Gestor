import {$,input,pesos,safe} from '../components/ui'
import {adjustable,amount,enabled,find,path,today,type Book,type Item} from '../core/ledger'
import {comparison,reconcile,worth} from '../core/netWorth'
import {options} from './directory'
import './netWorth.css'

const line=(name:string,n:number)=>'<div class="loanLine"><span>'+safe(name)+'</span><strong>'+pesos(n||0)+'</strong></div>'
const diff=(n:number)=>n===0?'Coincide con YESS':pesos(Math.abs(n))+(n>0?' más que en YESS':' menos que en YESS')
const detail=(title:string,n:number,body:string)=>body?
  '<details><summary>'+line(title,n)+'</summary><div class="worthRows">'+body+'</div></details>':line(title,n)
export function mountWorth(get:()=>Book,commit:(b:Book)=>void,showLoan:(id:string)=>void){
  const panel=$<HTMLDialogElement>('worth'),dialog=$<HTMLDialogElement>('auditDialog')
  $('worthHome').onclick=()=>{
    try{
      draw(true)
      panel.showModal()
      panel.querySelector('.fields')!.scrollTop=0
    }catch(e){
      $('worthBody').textContent=(e as Error).message
      panel.showModal()
    }
  }
  function draw(force=false){
    if(!panel.open&&!force)return
    const b=get(),w=worth(b)
    const locations=(items:Item[],absolute=false)=>items.filter(a=>w.balance[a.id]).map(a=>
      line(a.emoji+' '+path(b,a),absolute?Math.abs(w.balance[a.id]!):w.balance[a.id]!)).join('')
    const obligations=[...w.claims,...w.due]
    const links=(rows:typeof obligations)=>rows.map(({entry:e,remaining})=>
      '<button class="loanLink" data-index="'+obligations.findIndex(x=>x.entry===e)+'"><span>'+safe(find(b,e.person!).name+(e.title?' · '+e.title:''))+'</span><strong>'+pesos(remaining)+' ›</strong></button>').join('')
    const warning=b.entries.some(e=>e.review)?'<p class="help">Hay movimientos por revisar. El balance puede cambiar al conciliarlos.</p>':''
    $('worthBody').innerHTML='<div class="worthHero"><em>Disponible · MXN</em><strong id="worthAvailable">'+pesos(w.available)+'</strong>'+
      '<div class="loanLine"><span>Patrimonio neto</span><strong id="netValue">'+pesos(w.net)+'</strong></div></div>'+
      warning+(b.entries.some(e=>e.date>today())?'<p class="help">Se incluyen movimientos futuros registrados en el libro.</p>':'')+
      '<section class="loanBox"><h4>Mi dinero</h4>'+detail('Disponible',w.available,locations(w.free))+detail('Reservado',w.saved,locations(w.reserved))+
      '<hr>'+line('Total propio',w.total)+'</section>'+
      '<section class="loanBox"><h4>Cómo se calcula mi patrimonio</h4>'+line('Total propio',w.total)+
      detail('Me deben',w.receivable,links(w.claims))+
      (w.surplus?detail('Crédito a favor',w.surplus,locations(w.favorable)):'')+
      detail('Debo en total',-w.debts,
        (w.loans?line('Préstamos',w.loans)+links(w.due):'')+
        (w.cardDebt?line('Crédito',w.cardDebt)+locations(w.cards,true):''))+
      '<hr>'+line('Patrimonio neto',w.net)+
      '<em>Se cuentan los importes pendientes completos, incluidos los intereses pactados. El crédito sin usar queda fuera.</em></section>'+
      (w.held.length?'<section class="loanBox">'+detail('Dinero ajeno',w.custody,locations(w.held))+'<em>Queda fuera de tus totales.</em></section>':'')
    $('worthBody').querySelectorAll<HTMLButtonElement>('.loanLink').forEach(btn=>btn.onclick=()=>showLoan(obligations[Number(btn.dataset.index)]!.entry.id))
    const checks=b.checks??[]
    $('auditLog').innerHTML=checks.length?'<details class="loanBox"><summary>Revisiones guardadas · '+checks.length+'</summary>'+
      checks.map(c=>'<div class="checkRow"><strong>'+safe(c.label)+'</strong><em>'+safe(c.date)+(c.group?' · Con apartados':' · Saldo directo')+'</em>'+
      line('YESS',c.expected)+line('Saldo real',c.observed)+'<em>'+diff(c.observed-c.expected)+'</em></div>').join('')+'</details>':''
    if(dialog.open)dialog.close()
  }
  $('compareFunds').onclick=()=>{
    const b=get()
    $('auditTitle').textContent='Comparar saldo'
    $('auditFields').innerHTML='<label>Cuenta o subcuenta<select id="auditAccount"></select></label>'+
      '<label id="auditScope">Qué incluye el saldo<select id="auditGroup"><option value="all">Cuenta y todos los apartados</option><option value="one">Solo la cuenta principal</option></select></label>'+
      '<div id="bookAmount"></div><label>Tipo de saldo<select id="auditSign"><option value="plus">A favor</option><option value="minus">Deuda o saldo negativo</option></select></label>'+
      '<label>Importe real en MXN<input id="auditAmount" placeholder="0.00" inputmode="decimal"></label>'+
      '<p id="auditResult" role="status"></p><p class="help">Guardar conserva esta comparación sin cambiar saldos. Si hay una diferencia, revisa los movimientos de la cuenta.</p><button type="button" class="outline" id="auditAdjust">Conciliar saldo directo ›</button>'
    $('auditError').textContent=''
    const accounts=b.items.filter(a=>a.type==='account'&&enabled(b,a))
    options(b,accounts,'auditAccount',b.primary)
    const selected=()=>find(b,input('auditAccount').value)
    const grouped=()=>!$('auditScope').hidden&&input('auditGroup').value==='all'
    const observed=()=>{
      const n=amount(input('auditAmount').value,true)
      if(n<0)throw Error('Selecciona el tipo de saldo e ingresa el importe sin signo.')
      return input('auditSign').value==='minus'?-n:n
    }
    function preview(){
      const a=selected(),{expected,items,balance}=comparison(b,a,grouped())
      $('auditAdjust').hidden=grouped()||!adjustable(a)
      $('auditAdjust').onclick=()=>{
        try{
          const n=observed()
          $('adjustHome').dispatchEvent(new CustomEvent('reconcile',{detail:{id:a.id,n}}))
        }catch(err){$('auditError').textContent=(err as Error).message}
      }
      $('bookAmount').innerHTML='<div class="loanBox">'+line('Saldo en YESS',expected)+
        (grouped()?'<details><summary>Ver desglose</summary>'+items.map(x=>line(path(b,x),balance[x.id]!)).join('')+'</details>':'')+
        (items.some(x=>x.owner)?'<em>Incluye dinero ajeno para comparar el saldo completo.</em>':'')+
        (a.nature==='Crédito'?'<em>Compara la deuda total, no el crédito disponible.</em>':'')+'</div>'
      $('auditError').textContent=''
      try{$('auditResult').textContent=diff(observed()-expected)}catch{$('auditResult').textContent=''}
    }
    function reset(){
      const a=selected()
      $('auditScope').hidden=!accounts.some(x=>x.parent===a.id)
      input('auditSign').value=a.nature==='Crédito'?'minus':'plus'
      input('auditAmount').value=''
      preview()
    }
    $('auditAccount').onchange=$('auditGroup').onchange=reset
    $('auditSign').onchange=$('auditAmount').oninput=preview
    $('auditForm').onsubmit=e=>{
      e.preventDefault()
      try{
        commit(reconcile(b,selected().id,grouped(),observed()))
        const log=$('auditLog').querySelector('details')!
        log.open=true
        log.scrollIntoView({block:'nearest'})
      }catch(err){$('auditError').textContent=(err as Error).message}
    }
    reset()
    dialog.showModal()
  }
  return {draw}
}
