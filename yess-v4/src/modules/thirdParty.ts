import {amount,find,update,type Book,type Entry,type Kind} from '../core/ledger'
import {purchaseFor,weightFor,type Agreement} from '../core/thirdParty'
import {input,$,pesos} from '../components/ui'

export function mountAgreement(get:()=>Book){
  const mode=input('repayMode'),who=input('person'),weight=input('opWeight'),toggle=input('forSomeone')
  function preview(){
    $('repayWhen').hidden=mode.value==='free'||mode.value==='inherit'
    $('repayN').hidden=mode.value!=='monthly'
    $('repayLabel').textContent=mode.value==='monthly'?'Primer cobro (opcional)':'Fecha límite'
    const info=$('weightPreview')
    info.textContent='La deuda bancaria sigue a tu nombre. Los cobros se registran por separado.'
    try{
      const k=$<HTMLSelectElement>('purchaseMode').selectedIndex
      const total=amount(input(k===2?'termTotal':'amount').value)
      const first=Math.ceil(total/(k?Number(input('termMonths').value):1))
      if(!who.value||!Number.isFinite(first)||!first)return
      const w=weight.value===''?weightFor(get(),who.value):Number(weight.value)
      info.textContent=find(get(),who.value).name+' te deberá '+pesos(total)+'. La primera cuota del banco es de '+pesos(first)+'. Cuenta '+pesos(Math.round(first*w/100))+' para tu límite mientras siga pendiente de cobro.'
    }catch{/* El editor valida el importe al guardar. */}
  }
  function display(){
    const active=!$('forArea').hidden&&toggle.checked
    $('agreement').hidden=!active
    $('whoCaption').textContent=active?'¿Quién te debe?':'Persona (opcional)'
    weight.disabled=!active
    if(active)preview()
    for(const id of ['repayCount','repayDate'])input(id).disabled=!active||!!input(id).closest('label')!.hidden
  }
  function defaults(){
    weight.value=String(weightFor(get(),who.value))
    display()
  }
  who.addEventListener('change',defaults)
  toggle.onchange=defaults
  mode.onchange=display
  for(const id of ['opWeight','termMonths','termTotal','amount','purchaseMode'])$(id).addEventListener('input',preview)
  function sync(k:Kind,editing?:string){
    $('forArea').hidden=!!get().entries.find(e=>e.id===editing)||k!=='Gasto'||!input('account').value||!find(get(),input('account').value).card
    display()
  }
  function reset(){
    toggle.checked=false
    mode.value='inherit'
    input('repayCount').value='3'
    input('repayDate').value=''
    weight.value=''
  }
  function save(e:Entry){
    if($('agreement').hidden)return update(get(),e.id,e)
    return purchaseFor(get(),e,{mode:mode.value as Agreement['mode'],weight:weight.value===''?undefined:Number(weight.value),
      date:input('repayDate').value,count:Number(input('repayCount').value)})
  }
  return {sync,reset,save}
}
