import {$,input,pesos,safe} from '../components/ui'
import {dateLabel as fmt} from '../components/format'
import {amount,find,path,today,type Book} from '../core/ledger'
import {installments,onDay} from '../core/cards'
import {chain,income,month,omit,reasons,receipt,suggested,type Service} from '../core/subscriptions'
import {manualReview,payTogether,timeline,type Due} from '../core/renewals'

export function mountRenewals(get:()=>Book,apply:(b:Book)=>boolean,show:(m:string,id:string)=>void){
  const panel=$<HTMLDialogElement>('renewHistory'),reason=$<HTMLDialogElement>('renewReason')
  const pick=$<HTMLSelectElement>('reasonKind')
  pick.replaceChildren(...reasons.map(x=>new Option(x,x)))
  function skip(rows:Due[]){
    const before=get()
    $('reasonPeriods').textContent=rows.map(r=>r.service.name+' · '+fmt(r.date)).join(' / ')
    pick.selectedIndex=0
    input('reasonNote').value=''
    $('reasonError').textContent=''
    $('reasonConfirm').onclick=()=>{
      try{
        if(get()!==before)throw Error('El libro cambió. Vuelve a abrir la selección.')
        let next=before
        for(const row of rows){
          const s=next.subscriptions!.find(x=>x.id===row.service.id)!
          if(s.skips.includes(row.period))throw Error('Este periodo ya se omitió.')
          next=omit(next,s,row.period,reasons[pick.selectedIndex]!,input('reasonNote').value)
          next=manualReview(next,s,row.period)
        }
        if(!apply({...next,revision:before.revision+1}))return
        reason.close()
        panel.close()
      }catch(e){$('reasonError').textContent=(e as Error).message}
    }
    reason.showModal()
  }
  function history(s:Service,m:string){
    const b=get(),now=today()
    const entries=b.entries.filter(e=>e.renewal&&b.subscriptions!.some(v=>v.id===e.renewal!.service&&chain(v)===chain(s)))
    const through=month(now)>m?now:onDay(m,31)
    const last=entries.reduce((d,e)=>month(e.renewal!.period)>d?month(e.renewal!.period):d,month(through))
    const rows=timeline(b,chain(s),onDay(last,31)).filter(r=>r.date<=through||receipt(b,r.service,r.period))
    const owed=rows.filter(r=>!receipt(b,r.service,r.period)&&!r.service.skips.includes(r.period))
    const list=$('renewRows'),date=input('renewDate'),error=$('renewError')
    date.value=date.max=now
    error.textContent=''
    $('renewTitle').textContent=s.name+' · Historial'
    $('renewCaption').textContent='Pendientes hasta '+fmt(through)+' · '+entries.length+' registros en el libro · '+pesos(entries.reduce((n,e)=>n+e.cents,0))+
      (owed.length?' · Selecciona los periodos pendientes. Se creará un movimiento por periodo en su cuenta indicada.':' · Sin pendientes.')
    list.replaceChildren()
    $('renewDateBox').hidden=$('renewActions').hidden=!owed.length
    const controls:{row:Due,check:HTMLInputElement,value:HTMLInputElement}[]=[]
    const selected=()=>controls.filter(c=>c.check.checked)
    const pay=$<HTMLButtonElement>('renewConfirm'),skipButton=$<HTMLButtonElement>('renewSkip')
    function refresh(){
      const choices=selected()
      error.textContent=''
      pay.disabled=skipButton.disabled=!choices.length
      pay.textContent='Confirmar'
      if(!choices.length)return
      try{
        if(new Set(choices.map(c=>income(c.row.service))).size>1)throw Error('Registra ingresos y gastos por separado.')
        const total=choices.reduce((n,c)=>n+amount(c.value.value),0)
        pay.textContent='Confirmar '+choices.length+' · '+pesos(total)
      }catch(e){pay.disabled=true;error.textContent=(e as Error).message}
    }
    for(const row of [...owed,...rows.filter(r=>!owed.includes(r)).reverse()]){
      const {service:v,period,date:due}=row
      const e=receipt(b,v,period),omitted=v.skips.includes(period)
      const account=find(b,e?.account||v.account),n=e?.cents??suggested(b,v,due)
      const el=document.createElement('section')
      el.className='loanBox'
      const note=v.exceptions?.find(x=>x.period===period)
      const state=e?'Registrado · '+fmt(e.date)+(e.date===due?'':e.date<due?' · Anticipado':' · Atrasado'):
        omitted?(note?.reason||'Omitido')+(note?.note?' · '+note.note:''):due<now?'Atrasado':due===now?'Hoy':'Próximo'
      el.innerHTML='<strong>'+fmt(due)+' · '+safe(v.name)+'</strong><em>'+safe(state)+'</em><em>'+safe(v.sharing?.mode==='owed'?'Deuda con '+find(b,v.sharing.people[0]!.person).name:path(b,account))+'</em>'
      if(e||omitted){
        if(e){
          const amountLabel=document.createElement('strong')
          amountLabel.textContent=(income(v)?'+':'−')+pesos(e.cents)
          amountLabel.style.color=income(v)?'var(--good)':'var(--expense)'
          el.append(amountLabel)
          if(account.card&&v.sharing?.mode!=='owed'){
            const term=installments(account.card,e.id,e.date,e.cents,1)[0]!
            const line=document.createElement('em')
            line.textContent='Corte '+fmt(term.cut)+' · Pago '+fmt(term.due)
            el.append(line)
          }
        }
      }else{
        const label=document.createElement('label'),check=document.createElement('input'),value=document.createElement('input')
        check.type='checkbox'
        value.inputMode='decimal'
        value.placeholder='Importe real'
        value.setAttribute('aria-label','Importe de '+fmt(due))
        value.value=v.mode==='Manual'||v.action==='Solo recordar'?'':(n/100).toFixed(2)
        label.className='renewChoice'
        label.append(check,document.createTextNode('Seleccionar · '+pesos(n)))
        el.append(label,value)
        controls.push({row,check,value})
        check.onchange=refresh
        value.oninput=()=>{check.checked=true;refresh()}
      }
      const jump=document.createElement('button')
      jump.textContent='Ver periodo ›'
      jump.onclick=()=>{panel.close();show(month(due),v.id)}
      el.append(jump)
      list.append(el)
    }
    refresh()
    skipButton.onclick=()=>skip(selected().map(c=>c.row))
    pay.onclick=()=>{
      try{
        if(get()!==b)throw Error('El libro cambió. Vuelve a abrir el historial.')
        const next=payTogether(b,selected().map(c=>({...c.row,paid:date.value,price:c.value.value})))
        if(apply(next))panel.close()
      }catch(e){error.textContent=(e as Error).message}
    }
    panel.showModal()
    panel.querySelector('.fields')!.scrollTop=0
  }
  return {skip,history}
}
