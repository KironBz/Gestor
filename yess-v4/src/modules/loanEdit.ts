import {balances,find,path,type Book,type Entry} from '../core/ledger'
import {progress,schedule} from '../core/loans'
import {dateLabel} from '../components/format'
import {$,pesos,safe} from '../components/ui'

export function matchPlan(e:Entry){
  const l=e.loan!.opening!
  if(!l.plan.length)return {mode:l.deadline?'Fecha límite':'Libres',freq:'Mensual',first:''}
  for(const freq of ['Mensual','Quincenal','Semanal']){
    for(const first of ['',l.plan[0]!.date]){
      const rows=schedule(l.final,l.plan.length,e.date,freq,first)
      if(rows.every((r,i)=>r.cents===l.plan[i]!.cents&&r.date===l.plan[i]!.date))return {mode:'Cuotas fijas',freq,first}
    }
  }
  return {mode:'Personalizados',freq:'Mensual',first:''}
}
export function metadata(b:Book,e:Entry){
  const tags=(b.tags??[]).filter(t=>!t.archived||e.tagIds?.includes(t.id))
  const purchase=b.entries.find(x=>x.id===e.loan!.opening!.purchase)
  const claim=purchase?.claim??purchase?.parts?.find(p=>p.claim?.id===e.id)?.claim
  return (purchase?'<p class="help">La compra original determina la persona, la fecha y el capital. Aquí puedes cambiar el calendario de cobro sin cambiar los pagos al banco.</p>':'')+
    (purchase&&claim&&find(b,purchase.account).card?'<label>Ponderación para mi límite (%)<input type="number" min="0" max="100" id="editWeight" value="'+claim.weight+'"></label>':'')+
    '<label>Notas<textarea id="editLoanNote" rows="2"></textarea></label>'+
    (tags.length?'<fieldset id="loanTags"><legend>Etiquetas · hasta dos</legend>'+tags.map((t,i)=>'<label class="tick"><input type="checkbox" data-index="'+i+'" '+(e.tagIds?.includes(t.id)?'checked':'')+'>'+safe(t.emoji+' '+t.name)+'</label>').join('')+'</fieldset>':'')
}
export function selectedTags(b:Book,e:Entry){
  const tags=(b.tags??[]).filter(t=>!t.archived||e.tagIds?.includes(t.id))
  const ids=Array.from(document.querySelectorAll<HTMLInputElement>('#loanTags input:checked'),el=>tags[Number(el.dataset.index)]!.id)
  if(ids.length>2)throw Error('Elige hasta dos etiquetas.')
  return ids
}
export function warning(b:Book,e:Entry,after:Book){
  const next=after.entries.find(x=>x.id===e.id)!,a=e.loan!.opening!,z=next.loan!.opening!
  const lines:string[]=[]
  if(e.person!==next.person)lines.push('Titular del préstamo y sus abonos · '+find(b,e.person!).name+' → '+find(after,next.person!).name)
  if(e.cents!==next.cents)lines.push('Capital original · '+pesos(e.cents)+' → '+pesos(next.cents))
  if(a.final!==z.final)lines.push('Total pactado · '+pesos(a.final)+' → '+pesos(z.final))
  if(a.deadline!==z.deadline||a.plan.length!==z.plan.length||a.plan.some((d,i)=>d.date!==z.plan[i]?.date||d.cents!==z.plan[i]?.cents))
    lines.push('Cambiará el calendario. Los abonos registrados conservarán su fecha e importe.')
  if(lines.length){
    const p=progress(after,next)
    lines.push('Pendiente · '+pesos(p.remaining))
    if(p.dues.length)lines.push('Cuotas cubiertas · '+p.dues.filter(d=>!d.remaining).length+' de '+p.dues.length)
    if(e.cents!==next.cents)lines.push('Esta corrección sustituye el capital de origen. No registra otra entrega de dinero.')
  }
  return lines
}
export function previewEdit(b:Book,e:Entry,build:()=>Book){
  const area=$('loanPreview')
  function draw(){
    try{
      const next=build(),start=next.entries.find(a=>a.id===e.loan!.id)!
      const s=progress(next,start),before=balances(b).balance,after=balances(next).balance
      const changes=next.items.filter(a=>a.type==='account'&&before[a.id]!==after[a.id])
      const line=(name:string,v:string)=>'<div class="loanLine"><span>'+safe(name)+'</span><strong>'+safe(v)+'</strong></div>'
      area.innerHTML='<strong>Así quedaría</strong>'+line('Pendiente',pesos(s.remaining))+
        changes.map(a=>line(path(next,a),pesos(before[a.id]!)+' → '+pesos(after[a.id]!))).join('')+
        (s.dues.length?line('Cuotas cubiertas',s.dues.filter(d=>!d.remaining).length+' de '+s.dues.length)+
        '<details><summary>Ver calendario actualizado</summary>'+s.dues.map(d=>line(dateLabel(d.date),d.remaining?pesos(d.remaining)+' pendiente':'Cubierta')).join('')+'</details>':'')
    }catch(err){area.textContent=(err as Error).message}
  }
  $('loanForm').oninput=draw
  $('loanForm').onchange=draw
  $('loanFields').onclick=ev=>{if((ev.target as Element).closest('button'))draw()}
  draw()
}
