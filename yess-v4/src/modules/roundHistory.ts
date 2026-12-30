import {$,pesos,safe} from '../components/ui'
import {today,type Book} from '../core/ledger'
import {moveMonth} from '../core/subscriptions'
import {copyMonth,recap,setClosed,total,type Cycle} from '../core/rounds'
import {label,type Form} from './repartition'
import './roundHistory.css'

function report(c:Cycle){
  const a=recap(c)
  return '<div class="cycleReport loanBox"><small>'+label(c.month)+' · '+a.complete+' de 4 rondas completas</small>'+
    '<strong>'+pesos(a.saved)+' de '+pesos(a.target)+'</strong>'+
    '<progress aria-label="Reunido" value="'+a.saved+'" max="'+a.target+'"></progress>'+
    '<span>'+pesos(a.remaining)+' por distribuir</span>'+
    (a.extra?'<small>Faltan '+pesos(a.missing)+' en destinos pendientes y hay '+pesos(a.extra)+' de más en otros. Cada ronda es independiente.</small>':'')+
    c.rounds.map((r,i)=>'<details><summary>R'+(i+1)+' · '+pesos(total(r,'saved'))+' / '+pesos(total(r,'target'))+'</summary>'+
      r.map(g=>'<div><span>'+safe(g.name)+'</span><small>'+pesos(g.saved)+' / '+pesos(g.target)+'</small></div>').join('')+'</details>').join('')+'</div>'
}

export function historyPanel(host:HTMLElement,b:Book,m:string,example:boolean,form:Form,commit:(b:Book)=>void,go:(m:string)=>void){
  const list=[...b.cycles??[]].sort((a,z)=>z.month.localeCompare(a.month))
  if(!list.length)return
  const c=list.find(x=>x.month===m),day=example?'2027-01-31':today()
  const history=document.createElement('details')
  history.className='cycleHistory'
  history.innerHTML='<summary>Historial de repartos · '+list.length+'</summary>'+list.map(x=>{
    const a=recap(x)
    return '<button type="button"><span>'+label(x.month)+' · '+(x.closedOn?'Cerrado':'Abierto')+'</span><small>'+pesos(a.saved)+' de '+pesos(a.target)+' ›</small></button>'
  }).join('')
  history.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>go(list[i]!.month))
  host.append(history)
  if(!c||!c.closedOn&&m>day.slice(0,7))return
  function action(id:string,text:string,fn:()=>void){
    const btn=document.createElement('button')
    btn.id=id;btn.textContent=text;btn.onclick=fn
    host.append(btn)
  }
  if(!c.closedOn){
    action('closeCycle','Revisar y cerrar mes',()=>{
      form('Cierre de '+label(m),report(c)+'<p class="help">Puedes cerrar aunque falten casillas. Lo pendiente no se acumula. Se conservan tus avances y puedes reabrir el mes para corregirlos. Tus cuentas y sobres quedan iguales.</p>',()=>commit(setClosed(b,m,true,day)))
      $('saveBudget').textContent='Cerrar mes'
    })
    return
  }
  host.insertAdjacentHTML('beforeend','<p class="roundNote">Cerrado el '+c.closedOn.replaceAll('-','/')+' · Solo lectura</p>'+report(c))
  const next=moveMonth(m,1)
  if(!example){
    action('gotoNextCycle','Ver '+label(next)+' ›',()=>go(next))
    if(!list.some(x=>x.month===next))action('carryCycle','Copiar cuatro rondas',()=>{
      form('Preparar '+label(next),'<p>Se copiarán los destinos y objetivos de cada ronda de '+label(m)+'. Todas las casillas empezarán en cero.</p><p class="help">Si prefieres ajustar el reparto a tus nuevos compromisos, cancela y abre el siguiente mes.</p>',()=>{
        const updated=copyMonth(b,m,next)
        commit(updated)
        go(next)
      })
      $('saveBudget').textContent='Copiar a '+label(next)
    })
  }
  action('reopenCycle','Reabrir mes',()=>{
    form('Reabrir '+label(m),'<p>Podrás corregir las cuatro rondas. Los meses que ya guardaste conservarán sus importes.</p>',()=>commit(setClosed(b,m,false)))
    $('saveBudget').textContent='Reabrir'
  })
}
