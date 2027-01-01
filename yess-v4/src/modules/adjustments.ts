import {adjustable,amount,balances,enabled,find,own,path,today,type Book} from '../core/ledger'
import {adjustment,applyAdjustment,differences,type Adjustment} from '../core/adjustments'
import {$,input,pesos,safe} from '../components/ui'
import {mountLoanPad} from '../components/preferences'
import {dateLabel} from '../components/format'
import {options} from './directory'
import './adjustments.css'

export function mountAdjustments(get:()=>Book,commit:(b:Book)=>void,message:(s:string)=>void){
  document.body.insertAdjacentHTML('beforeend',`
  <dialog id="adjustDialog" aria-labelledby="adjustTitle">
    <div class="top"><h3 id="adjustTitle">Ajustar saldo</h3><button aria-label="Cerrar ajuste">✕</button></div>
    <div class="fields" id="adjustFields">
      <label>Cuenta o apartado<select id="adjustAccount"></select></label>
      <p class="help" id="adjustHint"></p>
      <label>Operación<select id="adjustMode"><option value="real">Conciliar con el saldo real</option><option value="add">Sumar una cantidad</option><option value="subtract">Restar una cantidad</option></select></label>
      <label><span id="adjustPrompt">Saldo real</span> · MXN<input id="adjustAmount" inputmode="decimal" placeholder="0.00" autocomplete="off"></label>
      <label class="tick" id="negativeLine"><input type="checkbox" id="adjustNegative"> Saldo real negativo</label>
      <div class="loanBox" id="adjustPreview" aria-live="polite"></div>
      <label>Motivo<select id="adjustReason"><option>Desconocido</option><option value="Apertura">Apertura o migración</option><option value="Corrección">Corrección conocida</option></select></label>
      <label>Nota opcional<input id="adjustNote" maxlength="180" placeholder="¿Qué revisaste?"></label>
      <p class="help" id="adjustEffect"></p>
    </div>
    <div id="adjustKeyboard" hidden><button id="hideAdjustPad">Listo ↓</button><div id="adjustPad"></div></div>
    <div class="actions"><button id="adjustCancel">Cancelar</button><button id="adjustSave" class="primary">Confirmar ajuste</button></div>
  </dialog>
  <dialog id="diffDialog" aria-labelledby="diffTitle">
    <div class="top"><h3 id="diffTitle">Diferencias por cuenta</h3><button aria-label="Cerrar análisis">✕</button></div>
    <div class="fields">
      <label>Periodo<select id="diffMonth"></select></label>
      <label>Mostrar<select id="diffReason"><option value="unknown">Solo diferencias desconocidas</option><option value="all">Todas, incluida la migración</option></select></label>
      <div id="diffReport"></div>
    </div>
  </dialog>`)
  const dialog=$<HTMLDialogElement>('adjustDialog'),report=$<HTMLDialogElement>('diffDialog')
  dialog.querySelector('button')!.onclick=$('adjustCancel').onclick=()=>dialog.close()
  report.querySelector('button')!.onclick=()=>report.close()
  mountLoanPad('adjust')
  const line=(label:string,n:number)=>'<div class="loanLine"><span>'+label+'</span><strong>'+pesos(n)+'</strong></div>'
  function show(id:string,n?:number){
    const b=get(),value=input('adjustAmount'),neg=input('adjustNegative'),mode=input('adjustMode')
    const accounts=b.items.filter(a=>adjustable(a)&&enabled(b,a))
    options(b,accounts,'adjustAccount',id)
    const select=$<HTMLSelectElement>('adjustAccount')
    if(accounts.some(x=>x.owner)){
      const labels=['Dinero propio','Resguardos · dinero ajeno']
      const groups=labels.map(label=>Object.assign(document.createElement('optgroup'),{label}))
      for(const option of Array.from(select.options)){
        const a=find(b,option.value)
        groups[a.owner?1:0]!.append(option)
      }
      select.replaceChildren(...groups)
      select.value=id
    }
    value.inputMode='decimal'
    delete value.dataset.money
    value.value=n===undefined?'':(Math.abs(n)/100).toFixed(2)
    neg.checked=n!==undefined&&n<0
    mode.value='real'
    input('adjustNote').value=''
    input('adjustReason').value='Desconocido'
    const account=()=>input('adjustAccount').value
    const read=()=>{
      if(get()!==b)throw Error('El libro cambió. Vuelve a abrir el ajuste.')
      const v=amount(value.value,true)
      if(v<0)throw Error('Introduce el importe sin signo.')
      return adjustment(b,account(),mode.value==='real'&&neg.checked?-v:v,mode.value as Adjustment['mode'],input('adjustReason').value as Adjustment['reason'],input('adjustNote').value)
    }
    const save=input('adjustSave'),preview=$('adjustPreview')
    function draw(){
      const real=mode.value==='real'
      const a=find(b,account()),owner=a.owner?find(b,a.owner).name:''
      $('adjustHint').textContent=a.owner?'Dinero ajeno de '+owner+'. Introduce solo el saldo de este resguardo.':'Usa solo el saldo directo de la cuenta seleccionada. Deja fuera sus apartados y el dinero ajeno.'
      $('adjustEffect').textContent=a.owner?'Se registra hoy en Movimientos como dinero ajeno. Tu disponible, patrimonio y estadísticas personales se conservan.':'Se registra hoy como ajuste. Cambia el saldo y el patrimonio. Las gráficas de ingresos y gastos lo excluyen.'
      $('negativeLine').hidden=!real||(!a.owner&&!!a.reserved)
      if($('negativeLine').hidden&&neg.checked){neg.checked=false;if(real)value.value=''}
      $('adjustPrompt').textContent=real?'Saldo real':'Importe del ajuste'
      preview.innerHTML=line('En YESS',balances(b).balance[account()]!)
      save.disabled=true
      if(!value.value)return
      try{
        const row=read()
        preview.innerHTML+=line(row.kind==='Ingreso'?'Sobrante (+)':'Faltante (−)',row.cents)+line('Saldo final',row.adjustment.after)
        save.disabled=false
      }catch(e){preview.insertAdjacentHTML('beforeend','<p>'+safe((e as Error).message)+'</p>')}
    }
    $('adjustAccount').onchange=mode.onchange=()=>{value.value='';neg.checked=false;draw()}
    value.oninput=neg.onchange=draw
    save.onclick=()=>{
      try{
        const row=read()
        const a=find(b,row.account)
        const warning=a.owner?(row.adjustment.after<0?'Saldo ajeno negativo. ':'Dinero ajeno. ')+'Solo cambia el resguardo de '+find(b,a.owner).name+'.\n':''
        if(!confirm(warning+'¿Ajustar '+path(b,a)+' de '+pesos(row.adjustment.before)+' a '+pesos(row.adjustment.after)+'?'))return
        commit(applyAdjustment(b,row))
        dialog.close()
        message('Ajuste registrado en Movimientos')
      }catch(e){preview.textContent=(e as Error).message}
    }
    draw()
    dialog.showModal()
    $('adjustFields').scrollTop=0
  }
  $('adjustHome').onclick=()=>show(get().primary)
  $('adjustHome').addEventListener('reconcile',e=>{
    const {id,n}=(e as CustomEvent<{id:string,n:number}>).detail
    show(id,n)
  })
  $('adjustReportTab').onclick=()=>{
    const b=get(),period=$<HTMLSelectElement>('diffMonth'),reason=input('diffReason')
    const months=[...new Set([today().slice(0,7),...b.entries.filter(e=>e.adjustment&&own(find(b,e.account))).map(e=>e.date.slice(0,7))])].sort().reverse()
    period.replaceChildren(new Option('Todo el historial',''),...months.map(m=>new Option(new Date(m+'-01T12:00').toLocaleDateString('es-MX',{month:'long',year:'numeric'}),m)))
    period.value=today().slice(0,7)
    reason.value='unknown'
    function draw(){
      const groups=differences(b,period.value,reason.value==='unknown')
      const loss=groups.reduce((s,g)=>s+g.loss,0),gain=groups.reduce((s,g)=>s+g.gain,0)
      $('diffReport').innerHTML=groups.length?'<div class="loanBox">'+line('Faltantes',loss)+line('Sobrantes',gain)+line('Cambio neto',gain-loss)+'</div><p class="help">De mayor a menor faltante. Abre una cuenta para ver sus ajustes.</p>'+
        groups.map(g=>'<details class="loanBox"><summary>'+safe(path(b,find(b,g.id)))+' · '+g.rows.length+'</summary>'+
          g.rows.map(e=>line(safe(dateLabel(e.date))+' · '+e.adjustment!.reason,e.kind==='Gasto'?-e.cents:e.cents)+(e.note?'<p class="help">'+safe(e.note)+'</p>':'')).join('')+
          '</details>'+line('Faltantes',g.loss)+line('Sobrantes',g.gain)).join(''):'<p class="help">Sin ajustes para esta selección. Aquí aparecen las diferencias confirmadas, no las comparaciones guardadas.</p>'
    }
    period.onchange=reason.onchange=draw
    draw()
    report.showModal()
    report.querySelector('.fields')!.scrollTop=0
  }
}
