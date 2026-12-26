import {$,pesos} from '../components/ui'
import './funds-example.css'

// Escenario efímero, aislado del libro y de los respaldos.
export function mountFundsExample(){
  const modal=$<HTMLDialogElement>('funds')
  let moved=0, extra=0
  function render(){
    const total=150000-moved
    const parts=[50000-extra,50000+extra,50000-moved]
    $('fundsTotal').textContent=pesos(total)
    $('freeRow').textContent=$('fundsFree').textContent=pesos(parts[0]!)
    $('fundsReserved').textContent=pesos(parts[1]!)
    $('fundsHeld').textContent=pesos(parts[2]!)
    $('debtReserve').textContent=pesos(30000+extra)
    $('motherHere').textContent=pesos(40000-moved)
    $('motherCash').textContent=pesos(moved)
    $('slices').querySelectorAll('i').forEach((el,i)=>el.style.width=(100*parts[i]!/total)+'%')
    $('moveExample').textContent=moved?'Regresar $100 a Mercado Pago':'Pasar $100 de mamá a efectivo'
    $('reserveExample').textContent=extra?'Liberar $100 del sobre':'Apartar $100 para deudas'
  }
  function open(){
    moved=extra=0
    modal.querySelectorAll('details').forEach(d=>d.open=false)
    $('effect').textContent='Prueba una acción y observa cuánto puedes gastar.'
    render()
    modal.showModal()
    $('fundsBody').scrollTop=0
  }
  $('moveExample').onclick=()=>{
    moved=moved?0:10000
    render()
    $('effect').textContent=moved?'Mamá conserva $400. Ahora tiene $300 aquí y $100 en efectivo. Tu disponible sigue igual.':'Los $400 de mamá están de nuevo en Mercado Pago.'
  }
  $('reserveExample').onclick=()=>{
    extra=extra?0:10000
    render()
    $('effect').textContent=extra?'Tus $100 siguen en la cuenta, apartados para deudas. Tu disponible bajó $100.':'Liberaste $100 del sobre. Vuelven a estar disponibles para ti.'
  }
  $('fundsOpen').onclick=open
  if(document.body.hasAttribute('data-funds-example'))open()
}
