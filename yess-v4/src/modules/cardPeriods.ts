import {statement,type CardRecord,type CardAction} from '../core/cards'
import {find,type Book,type Entry,type Item} from '../core/ledger'
import {dateLabel} from '../components/format'
import {pesos,safe} from '../components/ui'

export const actions:Record<CardAction,string>={
  payment:'Pago de tarjeta',billed:'Solo lo facturado',advance:'Adelantar mensualidades',deposit:'Depósito a favor',
  cashback:'Cashback',refund:'Reembolso',adjustment:'Ajuste a favor'
}
export function actionName(e:Entry){
  return actions[e.cardAction??(e.to?'payment':'cashback')]
}
export function breakdown(b:Book,record:CardRecord){
  const lines=record.parts.map(({slice:x,cents,phase})=>{
    const purchase=b.entries.find(e=>e.id===x.id)
    const part=x.part===undefined?undefined:purchase?.parts?.[x.part]
    const label=part?.title||purchase?.title||(purchase?.to?'Disposición · '+find(b,purchase.to).name:purchase?find(b,part?.category||purchase.category).name:'Saldo inicial')
    return {label:phase+' · '+dateLabel(x.cut),value:label+(x.count>1?' · '+x.index+'/'+x.count:'')+' · '+pesos(cents)}
  })
  if(record.surplus)lines.push({label:'Saldo a favor al registrar',value:pesos(record.surplus)})
  for(const part of record.applied){
    const row=b.entries.find(x=>x.id===part.slice.id)
    lines.push({label:'Del saldo a favor · corte '+dateLabel(part.slice.cut),value:(row?.title||'Cuota')+' · '+pesos(part.cents)})
  }
  return lines
}
export function details(b:Book,r:Parameters<typeof breakdown>[1]){
  return breakdown(b,r).map(x=>'<div class="cardPart"><small>'+safe(x.label)+'</small><strong>'+safe(x.value)+'</strong></div>').join('')
}
export function periods(b:Book,a:Item,s:ReturnType<typeof statement>){
  const saved=a.card!.confirmed??{}
  const keys=new Set([s.cut,...Object.keys(saved),...s.slices.map(x=>x.cut).filter(x=>x<=s.cut)])
  return [...keys].sort().reverse().map(d=>{
    const bill=statement(b,a,d).billed
    const pending=s.slices.filter(x=>x.cut===d).reduce((n,x)=>n+x.left,0)
    const confirmed=saved[d]
    const diff=confirmed===undefined?0:confirmed-bill
    return '<details class="closePeriod" data-cut="'+d+'"><summary>'+dateLabel(d)+' · '+(confirmed===undefined?'Calculado':'Confirmado')+' · '+pesos(confirmed??bill)+'</summary>'+
      '<p>Calculado al cierre · '+pesos(bill)+'</p><p>Pendiente de este periodo · '+pesos(pending)+'</p>'+
      (confirmed===undefined?'':'<p>Diferencia · '+(diff>0?'+':'')+pesos(diff)+'</p>')+
      '<label>Total del estado de cuenta<input inputmode="decimal" placeholder="0.00" value="'+(confirmed===undefined?'':(confirmed/100).toFixed(2))+'"></label>'+
      '<button type="button">Confirmar corte</button>'+(confirmed===undefined?'':'<button type="button" data-reset>Quitar confirmación</button>')+
      '<em role="alert"></em></details>'
  }).join('')
}
