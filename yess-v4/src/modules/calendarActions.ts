import {$,input,pesos} from '../components/ui'
import {amount,find,today,validate,type Book,type Entry,type Kind} from '../core/ledger'
import type {CalendarPlan} from '../core/calendarPlans'
import {visible} from '../core/timeline'
import {progress} from '../core/loans'
import {periods,receipt} from '../core/subscriptions'
import {dateLabel} from '../components/format'

export type Actions={
  period:(id:string,date:string)=>void
  commit:(next:Book)=>void,entry:(kind:Kind,date:string,row?:Entry)=>void,
  loan:(date:string,e?:Entry)=>void,service:(date:string,id:string,key:string)=>void
}
const sel=(id:string)=>$<HTMLSelectElement>(id)
export function planForm(b:Book,d:string,actions:Actions,p?:CalendarPlan,kind='Evento'){
  const dialog=$<HTMLDialogElement>('calPlan')
  $('planHeading').textContent=p?'Editar previsión':'Nueva previsión'
  input('planKind').value=p?.kind??kind
  input('planName').value=p?.title??''
  input('planDate').value=p?.date??d
  input('planEnd').value=p?.end??d
  input('planBreak').checked=!!p?.noSchool
  input('planAmount').value=p?.cents?(p.cents/100).toFixed(2):''
  $('calPlanError').textContent=''
  $('planClose').onclick=()=>dialog.close()
  const entries=sel('planEntry')
  function update(){
    const k=input('planKind').value
    $('planSpecial').hidden=k!=='Evento'
    const used=new Set(b.calendarPlans?.filter(x=>x.id!==p?.id).map(x=>x.entry))
    entries.replaceChildren(new Option('Sin vínculo',''))
    for(const e of b.entries)if(e.kind===(k==='Ingreso'?'Ingreso':'Gasto')&&e.date<=today()&&!used.has(e.id)&&!e.renewal&&!e.loan&&visible(b,e))
      entries.add(new Option(dateLabel(e.date)+' · '+(e.title||find(b,e.category).name)+' · '+pesos(e.cents),e.id))
    entries.value=p?.entry??''
    if(entries.selectedIndex<0)entries.selectedIndex=0
  }
  update()
  $('planKind').onchange=update
  input('planDate').onchange=()=>{if(input('planEnd').value<input('planDate').value)input('planEnd').value=input('planDate').value}
  function save(remove=false){
    try{
      const calendarPlans=(b.calendarPlans??[]).filter(x=>x.id!==p?.id)
      const k=sel('planKind').value as CalendarPlan['kind'],date=input('planDate').value
      if(!remove)calendarPlans.push({id:p?.id??crypto.randomUUID(),title:input('planName').value.trim(),kind:k,date,
        cents:input('planAmount').value?amount(input('planAmount').value):0,end:k==='Evento'?input('planEnd').value:date,
        noSchool:k==='Evento'&&input('planBreak').checked,entry:entries.value||undefined})
      actions.commit(validate({...b,calendarPlans,revision:b.revision+1}))
      dialog.close()
    }catch(e){$('calPlanError').textContent=(e as Error).message}
  }
  $('calPlanSave').onclick=()=>save()
  $('planDelete').hidden=!p
  $('planDelete').onclick=()=>{if(confirm('¿Eliminar esta previsión? Se conservarán los movimientos.'))save(true)}
  dialog.showModal()
  dialog.querySelector('.fields')!.scrollTop=0
}
export function dayActions(b:Book,d:string,a:Actions){
  const action=sel('calAction'),chooser=$('calChooser')
  const choices=d<=today()?['Ingreso','Gasto','Transferencia','Nuevo préstamo','Abonar o cobrar','Confirmar suscripción']:[]
  choices.push('Ingreso previsto','Gasto previsto','Evento personal')
  if(d===today())choices.push('Conciliar cuenta')
  action.replaceChildren(...choices.map(x=>new Option(x,x)))
  chooser.replaceChildren()
  action.onchange=()=>chooser.replaceChildren()
  $('calStart').onclick=()=>{
    const k=action.value
    chooser.replaceChildren()
    function button(label:string,fn:()=>void){
      const btn=document.createElement('button')
      btn.textContent=label;btn.onclick=fn;chooser.append(btn)
    }
    if(k==='Nuevo préstamo')a.loan(d)
    else if(k==='Conciliar cuenta')$('adjustHome').click()
    else if(k==='Evento personal'||k.endsWith(' previsto'))planForm(b,d,a,undefined,k.split(' ')[0])
    else if(k==='Abonar o cobrar'){
      for(const e of b.entries)if(e.loan?.opening&&e.date<=d&&progress(b,e).remaining)
        button(find(b,e.person!).name+' · '+e.title+' · '+pesos(progress(b,e).remaining),()=>a.loan(d,e))
      if(!chooser.children.length)chooser.textContent='Sin préstamos pendientes en esta fecha.'
    }else if(k==='Confirmar suscripción'){
      for(const s of b.subscriptions??[])for(const x of periods(s,d.slice(0,7)))if(!s.skips.includes(x.period)&&!receipt(b,s,x.period))
        button(s.name+' · '+dateLabel(x.date),()=>a.service(d,s.id,x.period))
      if(!chooser.children.length)chooser.textContent='Sin renovaciones pendientes para este mes.'
    }else a.entry(k as Kind,d)
  }
}
