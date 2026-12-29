import {amount,enabled,find,path,type Book,type Entry} from '../core/ledger'
import {dispose,suggest,targets,type Disposal} from '../core/loanActions'
import {dateLabel} from '../components/format'
import {$,input,pesos} from '../components/ui'

export const excessBox='<section id="excess" class="loanBox" hidden><h4 id="excessAmount"></h4>'+
  '<label id="extraOrder">Aplicar a otros préstamos<select id="allocationOrder"><option value="old">Más antiguos primero</option><option value="small">Menor saldo primero</option><option value="none">No distribuir</option></select></label>'+
  '<div id="allocations"></div><p id="extraLeft" role="status"></p>'+
  '<label id="extraLabel">Destino del excedente<select id="extraChoice"><option value="">Seleccionar</option><option>Ingreso por intereses</option><option value="refund">Devolución inmediata</option><option value="debt">Quedo a deberlo</option><option value="held">Guardar en dinero ajeno</option><option value="correct">Corregir importe</option></select></label>'+
  '<label id="heldLabel" hidden>Resguardo<select id="heldChoice"></select></label><p id="extraHint" class="help"></p></section>'

export function mountExcess(b:Book,e:Entry){
  const choice=input('extraChoice'),order=input('allocationOrder'),area=$('allocations')
  const accounts=b.items.filter(a=>a.type==='account'&&a.owner===e.person&&enabled(b,a))
  $('heldChoice').replaceChildren(...accounts.map(a=>new Option(path(b,a),a.id)))
  let date='',extra=0
  function read(){
    return Array.from(area.querySelectorAll('input'),el=>{
      const cents=amount(el.value||'0',true)
      if(cents<0||cents>Number(el.dataset.max))throw Error('Revisa el importe asignado a cada préstamo.')
      return {id:el.dataset.id!,cents}
    })
  }
  function hint(){
    try{
      const left=extra-read().reduce((n,a)=>n+a.cents,0)
      $('extraLeft').textContent=left<0?'Asignaste de más · '+pesos(-left):left?'Por distribuir · '+pesos(left):'Distribuido por completo'
      $('extraLabel').hidden=left<=0
      $('heldLabel').hidden=left<=0||choice.value!=='held'||!accounts.length
      $('extraHint').textContent=left<=0?'':choice.value==='held'?(accounts.length?'La diferencia se registra directamente en el resguardo seleccionado.':'Crea un resguardo para esta persona en Cuentas.'):
        choice.value==='refund'?'Se guarda el importe neto y se anota cuánto devolviste.':
        choice.value==='debt'?'Se crea una deuda sin plazo con esta persona en la misma cuenta.':
        choice.value==='Ingreso por intereses'?'Solo el excedente se cuenta como ingreso adicional.':''
    }catch(err){$('extraLeft').textContent=(err as Error).message}
  }
  function draw(){
    const rows=suggest(b,e,date,extra,order.value==='small')
    const options=targets(b,e,date)
    $('extraOrder').hidden=!rows.length
    area.replaceChildren()
    if(order.value!=='none')for(const r of rows){
      const target=options.find(o=>o.e.id===r.id)!
      const label=document.createElement('label')
      label.textContent=target.e.title+' · '+dateLabel(target.e.date)+' · '+pesos(target.s.remaining)
      const el=document.createElement('input')
      el.inputMode='decimal'
      el.value=(r.cents/100).toFixed(2)
      el.dataset.id=r.id
      el.dataset.max=String(target.s.remaining)
      label.append(el);area.append(label)
    }
    hint()
  }
  order.onchange=draw
  area.oninput=choice.onchange=hint
  return {
    show(n:number,d:string){
      $('excess').hidden=n<=0
      if(n===extra&&d===date)return
      extra=n;date=d
      if(n>0){
        choice.value=''
        $('excessAmount').textContent='Excedente · '+pesos(n)
        draw()
      }
    },
    apply(base:Book,x:Entry,n:number){
      if(n!==extra||date!==x.date)throw Error('Comprueba el importe y la fecha del excedente.')
      const mode=choice.value==='Ingreso por intereses'?'income':choice.value as Disposal
      return dispose(base,x,n,read(),mode,input('heldChoice').value)
    }
  }
}
