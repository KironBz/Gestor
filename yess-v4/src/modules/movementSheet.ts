import {statement} from '../core/cards'
import {actionName,breakdown} from './cardPeriods'
import {validate} from '../core/ledger'
import {confirmCustody} from '../components/custody'
import {$,input,pesos} from '../components/ui'
import {dateLabel} from '../components/format'
import {today,find,path,enabled,own,update,type Book,type Entry} from '../core/ledger'

export function mountMovementSheet(get:()=>Book,commit:(b:Book)=>void,edit:(e:Entry)=>void,duplicate:(e:Entry)=>void,message:(s:string)=>void){
  document.body.insertAdjacentHTML('beforeend',`<dialog id="moveSheet" aria-labelledby="sheetHeading">
    <div class="top"><h3 id="sheetHeading">Movimiento</h3><button aria-label="Cerrar ficha">✕</button></div>
    <div class="fields"><button id="sheetAmount"></button><div id="sheetFields"></div>
    <div id="relatedMoves"></div><div class="sheetActions"><button id="sheetCopy">Duplicar</button><button id="sheetTemplate">Crear plantilla</button></div>
    <button id="sheetHistory" class="sheetLink">Historial de cambios ›</button><p role="alert" id="sheetError"></p></div>
    <div class="actions"><button id="sheetDelete">Eliminar</button><button class="primary" id="sheetEdit">Editar</button></div></dialog>`)
  const sheet=$<HTMLDialogElement>('moveSheet')
  sheet.querySelector('button')!.onclick=()=>sheet.close()
  function show(e:Entry){
    const b=get(),linked=!!(e.loan||e.parts||e.renewal||e.claim||e.review)
    const name=(id:string)=>path(b,find(b,id))
    const account=e.account?find(b,e.account):undefined
    const active=linked||[e.account,e.to,e.person,!e.to&&e.category].every(id=>!id||enabled(b,find(b,id)))
    const editable=!linked&&active&&!e.adjustment
    $('sheetEdit').hidden=!!e.adjustment
    const canTemplate=editable&&account&&own(account)&&!e.terms&&(!e.to||own(find(b,e.to)))
    $('sheetHeading').textContent=e.adjustment?e.title:e.parts?'Compra dividida':e.loan?'Préstamo':e.renewal?'Suscripción':e.review?'Por conciliar':e.kind
    $('sheetAmount').textContent=(e.to||!account?'':e.kind==='Ingreso'?'+':'−')+pesos(e.cents)
    $('sheetAmount').dataset.kind=e.kind
    $('sheetError').textContent=active?'':'Reactiva las cuentas o categorías archivadas antes de editar.'
    input('sheetEdit').disabled=!active
    input('sheetAmount').disabled=!editable
    $('sheetEdit').textContent=linked?'Abrir operación':'Editar'
    $('sheetDelete').hidden=linked
    $('sheetCopy').hidden=!editable||e.cardAction==='advance'&&!find(b,e.to!).card?.advances
    $('sheetTemplate').hidden=!canTemplate
    function change(id?:string){
      sheet.close()
      edit(e)
      if(!id||!$<HTMLDialogElement>('editor').open)return
      if(id==='note'||id==='entryTags')$<HTMLDetailsElement>('details').open=true
      if(id.startsWith('pick-')||id==='entryTags')$(id).click()
      else{$(id).focus();$(id).scrollIntoView({block:'nearest'})}
    }
    $('sheetAmount').onclick=()=>change('amount')
    $('sheetEdit').onclick=()=>change()
    const data=$('sheetFields'),related=$('relatedMoves')
    data.replaceChildren();related.replaceChildren()
    function field(label:string,value:string,id?:string){
      const btn=document.createElement('button'),title=document.createElement('small'),text=document.createElement('span')
      title.textContent=label;text.textContent=value||'Sin especificar'
      btn.append(title,text)
      btn.disabled=!editable||!id
      btn.onclick=()=>change(id)
      data.append(btn)
    }
    if(e.adjustment){
      field('Saldo anterior',pesos(e.adjustment.before))
      field('Saldo al registrar',pesos(e.adjustment.after))
      field('Motivo',e.adjustment.reason)
    }else field('Título',e.title,'title')
    field('Fecha',dateLabel(e.date),'date')
    if(editable||e.time)field('Hora',e.time??'','entryTime')
    if(account)field(e.to?'Origen':'Cuenta',name(e.account),'pick-account')
    if(e.to)field('Destino',name(e.to),'pick-to')
    else if(!e.loan&&!e.parts)field('Categoría',name(e.category),'pick-category')
    if(!e.to&&(e.person||editable&&!account?.owner))field('Persona',e.person?name(e.person):'','person')
    const bank=e.to?find(b,e.to):account
    if(bank?.card&&e.kind!=='Gasto'){
      field('Aplicación',actionName(e))
      const record=statement(b,bank,today()).history.get(e.id)
      if(record)for(const x of breakdown(b,record))field(x.label,x.value)
    }
    if(e.terms?.commission)field('Comisión',pesos(e.terms.commission),'drawCost')
    if(e.terms&&e.terms.count>1)field('Financiamiento',e.terms.count+' meses · '+pesos(e.cents+e.terms.fee),'purchaseMode')
    if(e.note||editable)field('Notas',e.note,'note')
    if(e.tagIds?.length||editable)field('Etiquetas',e.tagIds?.map(id=>b.tags?.find(t=>t.id===id)?.name).join(' · ')??'','entryTags')
    const ids=new Set([e.claim?.id,e.loan?.id,...e.parts?.map(p=>p.claim?.id)??[]].filter(Boolean))
    const peers=b.entries.filter(r=>r!==e&&(e.batch&&r.batch===e.batch||r.loan&&(ids.has(r.loan.id)||r.loan.shares?.some(s=>ids.has(s.id)))||r.claim&&ids.has(r.claim.id)||r.parts?.some(p=>p.claim&&ids.has(p.claim.id))||e.renewal&&e.renewal.service===r.renewal?.service))
    if(e.loan?.shares){
      $('sheetHeading').textContent=e.title
      $('sheetEdit').hidden=true
      const h=document.createElement('h4')
      h.textContent='Reparto por préstamo'
      related.append(h)
      for(const s of e.loan.shares){
        const origin=b.entries.find(x=>x.id===s.id)!
        const btn=document.createElement('button')
        btn.textContent=origin.title+' · '+dateLabel(origin.date)+' · '+pesos(s.cents)+(s.fee?' (intereses '+pesos(s.fee)+')':'')+' ›'
        btn.onclick=()=>{sheet.close();edit(origin)}
        related.append(btn)
      }
      const revert=document.createElement('button')
      revert.textContent='Deshacer reparto completo'
      revert.onclick=()=>{
        if(get()!==b||!confirm('¿Revertir '+pesos(e.cents)+' en la cuenta y en todos los préstamos del reparto?'))return
        try{
          commit(validate({...b,revision:b.revision+1,entries:b.entries.filter(x=>x.id!==e.id)}))
          sheet.close()
        }catch(err){$('sheetError').textContent=(err as Error).message}
      }
      related.append(revert)
    }else if(peers.length||e.batch){
      const heading=document.createElement('h4')
      heading.textContent=e.batchName??'Operaciones relacionadas'
      related.append(heading)
      for(const r of peers){
        const btn=document.createElement('button')
        btn.textContent=(r.title||r.kind)+' · '+dateLabel(r.date)+' · '+pesos(r.cents)+' ›'
        btn.onclick=()=>show(r)
        related.append(btn)
      }
    }
    $('sheetDelete').onclick=()=>{
      if(get()!==b||!confirm('¿Eliminar solo este movimiento y revertir su efecto en las cuentas?'))return
      try{const next=update(b,e.id);if(!confirmCustody(b,next))return;commit(next);sheet.close();message('Movimiento eliminado')}catch(err){$('sheetError').textContent=(err as Error).message}
    }
    $('sheetCopy').onclick=()=>{sheet.close();duplicate(e)}
    $('sheetTemplate').onclick=()=>{
      sheet.close()
      $('learnMenu').dispatchEvent(new CustomEvent('make-template',{detail:{...e,title:e.title||(e.to?'Transferencia':find(b,e.category).name)}}))
    }
    $('sheetHistory').onclick=()=>{
      sheet.close()
      $('journal').dispatchEvent(new CustomEvent('entry-history',{detail:e.id}))
    }
    if(!sheet.open)sheet.showModal()
    sheet.querySelector('.fields')!.scrollTop=0
  }
  return show
}
