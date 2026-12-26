import {preview} from '../core/preview'
import {$,input,pesos,safe} from '../components/ui'

export function mountReader(){
  const reader=$<HTMLDialogElement>('reader')
  $('review').onclick=()=>reader.showModal()
  let sequence=0
  reader.onclose=()=>{sequence++;input('file').value='';$('report').replaceChildren()}
  $('file').onchange=async()=>{
    const file=input('file').files?.[0], current=++sequence
    $('report').replaceChildren()
    if(!file)return
    try{
      if(file.size>10000000)throw Error()
      const json=await file.text()
      if(sequence!==current)return
      const p=preview(json)
      const section=(title:string,lines:string[])=>'<details><summary>'+title+'</summary>'+lines.map(l=>'<p>'+safe(l)+'</p>').join('')+'</details>'
      $('report').innerHTML='<h3>'+p.count+' movimientos</h3><p>Enlaces por revisar · '+p.missing+'<br>Grupos de transferencias por revisar · '+p.ambiguous+'<br>Referencias de deuda por revisar · '+p.issues+'</p>'+
        section('Saldos por cuenta',p.accounts.map(a=>a.name+' · '+pesos(a.cents)))+
        section('Flujo ordinario por mes',p.months.map(([m,v])=>m+' · '+pesos(v)))+
        section('Pendiente por referencia',p.debts.map(([ref,d])=>ref.slice(3)+' · '+(d.origins.length===1?pesos(d.origins[0]!-d.paid):'Revisar origen')))
    }catch{if(sequence===current)$('report').textContent='No se pudo leer el respaldo. Verifica el formato YESS v2 y el límite de 10 MB.'}
  }
}
