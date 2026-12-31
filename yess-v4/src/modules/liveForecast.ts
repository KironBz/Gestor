import {$,input,pesos,safe} from '../components/ui'
import {dateLabel as fmt} from '../components/format'
import {today,amount,type Book} from '../core/ledger'
import {liveForecast} from '../core/liveForecast'
import {shift} from '../core/budgets'
import {onDay} from '../core/cards'
import './liveForecast.css'

const line=(label:string,n:number)=>'<div class="lfLine"><span>'+safe(label)+'</span><b>'+pesos(n)+'</b></div>'
const monthTitle=(m:string)=>new Date(m+'-01T12:00').toLocaleDateString('es-MX',{month:'long',year:'numeric'})
export function mountLive(get:()=>Book){
 const modal=$<HTMLDialogElement>('liveForecast'),out=$('lfOutput'),until=input('lfUntil'),range=$<HTMLSelectElement>('lfRange')
 function open(){
  const now=today(),next=shift(now,1),b=get()
  const terms=(b.periods??[]).filter(t=>!t.closed&&t.end>now).sort((a,z)=>a.start.localeCompare(z.start))
  const half=onDay(now,31,(+now.slice(5,7)<=6?6:12)- +now.slice(5,7))
  const semester=+now.slice(5,7)===12||+now.slice(5,7)===6?onDay(now,31,6):half
  range.replaceChildren(new Option('Semestre · hasta '+fmt(semester),semester),
    ...terms.map(t=>new Option(t.name+' · '+fmt(t.end),t.end)),
    new Option('Un mes',onDay(now,+now.slice(-2),1)),new Option('Seis meses',onDay(now,+now.slice(-2),6)),new Option('Un año',onDay(now,+now.slice(-2),12)),new Option('Otra fecha',''))
  until.min=next;until.max=onDay(now,31,119)
  input('lfFirst').min=input('lfCollection').min=next
  input('lfFirst').value=next
  input('lfCount').value='1'
  input('lfPrice').value=input('lfCollection').value=''
  $('lfTrial').hidden=true
  input('lfTry').checked=false
  $<HTMLDetailsElement>('lfExtra').open=false
  let rate=0
  function render(){
   try{
    const trial=input('lfTry').checked?{price:amount(input('lfPrice').value),count:+input('lfCount').value,first:input('lfFirst').value}:undefined
    const x=liveForecast(b,now,until.value,rate,trial,input('lfCollection').value)
    const high=x.rows.filter(r=>r.commitments>x.limit)
    const max=Math.max(1,...x.rows.map(r=>Math.abs(r.close)))
    out.innerHTML='<section class="lfHero"><small>Saldo propio al '+fmt(until.value)+'</small><strong>'+pesos(x.close)+'</strong>'+
     line('Hoy · '+fmt(now),x.opening)+line('Cambio previsto',x.close-x.opening)+'</section>'+
     '<h4>Si me pagan…</h4><div class="lfChoices">'+x.alternatives.map(a=>'<button data-rate="'+a.rate+'" aria-pressed="'+(a.rate===rate)+'">'+(a.rate===0?'Nada':a.rate===100?'Todo':'La mitad')+'<b>'+pesos(a.close)+'</b></button>').join('')+'</div>'+
     (x.undated?'<p class="help">'+pesos(x.undated)+' por cobrar sin plazo o con fecha vencida. '+(input('lfCollection').value?'Se simulan el '+fmt(input('lfCollection').value)+'.':'Quedan fuera hasta que indiques una fecha en Opciones.')+'</p>':'')+
     '<div class="lfNote">'+line('Mínimo · '+fmt(x.low.date),x.low.close)+
     (x.negative?'<p class="lfWarn">Primer día en negativo · '+fmt(x.negative.date)+' · '+pesos(x.negative.close)+'</p>':'')+
     (trial?line('Cierre sin compra',x.close+x.cost)+line('Pagos dentro del periodo',x.cost)+line('Pendiente después del cierre',x.beyond):'')+
     (high.length?'<p class="lfWarn">Compromisos sobre '+pesos(x.limit)+' en '+high.map(r=>monthTitle(r.m)).join(', ')+'.</p>':'')+'</div>'+
     '<h4>Cierres mensuales</h4><small>Abre un mes para ver sus movimientos previstos.</small>'+
     x.rows.map(r=>'<details class="lfMonth"><summary>'+line(monthTitle(r.m),r.close)+'<span><i class="'+(r.close<0?'lfRed':'')+'" style="width:'+100*Math.abs(r.close)/max+'%"></i></span></summary>'+
      line('Entradas',r.incoming)+line('Salidas',r.outgoing)+line('Mínimo · '+fmt(r.low.date),r.low.close)+
      line('Compromisos del mes',r.commitments)+line('Margen del límite mensual',x.limit-r.commitments)+
      (r.fee?line('Compra incluida en salidas',r.fee):'')+
      r.list.filter(d=>d.flows.length).map(d=>'<div class="lfDay"><b>'+fmt(d.date)+'</b>'+d.flows.map(f=>line(f.label,f.cents)).join('')+line('Saldo al cierre',d.close)+'</div>').join('')+'</details>').join('')+
     '<p class="help">Desde mañana hasta la fecha elegida. Incluye reservas propias, periodos activos y previsiones del calendario. El porcentaje solo cambia cobros de préstamos. El margen usa los compromisos ponderados del mes completo, incluidas las cuotas simuladas dentro del intervalo. Una compra de contado solo baja el saldo.</p>'
    out.querySelectorAll<HTMLButtonElement>('[data-rate]').forEach(btn=>btn.onclick=()=>{rate=Number(btn.dataset.rate);render()})
   }catch(e){out.textContent=(e as Error).message}
  }
  function sync(){
   until.parentElement!.hidden=!!range.value
   if(range.value)until.value=range.value
   input('lfFirst').max=input('lfCollection').max=until.value
   render()
  }
  range.onchange=until.onchange=sync
  $('lfTry').onchange=()=>{$('lfTrial').hidden=!input('lfTry').checked;render()}
  for(const id of ['lfPrice','lfCount','lfFirst','lfCollection'])$(id).oninput=render
  sync()
  modal.showModal()
  modal.querySelector('.fields')!.scrollTop=0
 }
 $('lfCalendar').onclick=$('lfForecast').onclick=open
}
