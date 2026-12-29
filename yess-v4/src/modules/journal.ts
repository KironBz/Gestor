import {capacity,reverse,sections,type Journal} from '../core/journal'
import {balances,type Book,type Entry} from '../core/ledger'
import type {Library} from '../services/books'
import {dateLabel} from '../components/format'
import {$,pesos} from '../components/ui'
import './journal.css'

function when(time:number){
  const d=new Date(time)
  return dateLabel(new Date(time-d.getTimezoneOffset()*60000).toISOString().slice(0,10))+
    ' · '+d.toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'})
}
function title(j:Journal){
  if(j.source==='gist')return 'Restauración desde Gist'
  if(j.source==='undo')return 'Se deshizo el cambio #'+j.reverses
  if(j.rows.length>1&&j.rows.every(r=>r.after?.loan?.bundle&&!r.before?.loan?.bundle))return 'Consolidación de préstamos'
  if(j.rows.length>1&&j.rows.every(r=>r.before?.loan?.bundle&&!r.after?.loan?.bundle))return 'Separación de préstamos'
  if(j.rows.length>1)return j.rows.length+' movimientos vinculados'
  const r=j.rows[0]
  if(!r)return j.fields.map(k=>sections[k]).join(' · ')||'Orden de movimientos'
  const e=(r.before??r.after)!
  if(e.loan?.shares)return e.title+(r.after?'':' · Reversión')
  if(e.loan?.increase)return 'Ampliación de préstamo'
  if(r.before?.loan&&r.after?.loan&&r.before.loan.id!==r.after.loan.id)return 'Traslado de abono'
  const label=e.loan?'Préstamo':e.renewal?'Suscripción':e.parts?'Compra dividida':e.kind
  return label+' · '+(!r.before?'Alta':!r.after?'Eliminación':'Edición')
}
function describe(e:Entry|undefined,b:Book){
  if(!e)return 'Sin registro'
  const account=(id:string)=>b.items.find(a=>a.id===id)?.name
  const category=account(e.category)
  return [e.title||e.kind,pesos(e.cents),dateLabel(e.date),account(e.account),e.to&&'→ '+account(e.to),
    category!==e.title&&category,e.person&&account(e.person),...e.tagIds?.map(id=>b.tags?.find(t=>t.id===id)?.name)??[],
    e.loan?.bundle?.label,
    e.loan?.shares?.map(s=>(b.entries.find(x=>x.id===s.id)?.title||'Préstamo')+' '+pesos(s.cents)).join(' / '),
    e.loan?.opening&&'Total pactado '+pesos(e.loan.opening.final),
    e.loan?.opening?.deadline&&'Vence '+dateLabel(e.loan.opening.deadline),
    e.loan?.opening?.plan.length?e.loan.opening.plan.length+' cuotas':undefined,
    e.loan?.increase&&'Ampliación',e.loan?.fee?'Intereses '+pesos(e.loan.fee):undefined,
    e.loan?.refund?'Devuelto '+pesos(e.loan.refund):undefined,
    e.claim&&'Ponderación '+e.claim.weight+' %',
    e.note].filter(Boolean).join(' · ')
}
function describeRecord(x:object){
  const parts:string[]=[]
  for(const key of ['emoji','name','month','label','title','nature','envelope'] as const){
    const value=Reflect.get(x,key)
    if(typeof value==='string'&&value)parts.push(value)
  }
  for(const key of ['cents','target','observed','initial']){
    const value=Reflect.get(x,key)
    if(typeof value==='number')parts.push(pesos(value))
  }
  if('rounds' in x&&Array.isArray(x.rounds))parts.push(pesos(x.rounds.flat().reduce((sum,g)=>sum+g.saved,0))+' reunidos')
  if('archived' in x&&x.archived)parts.push('Archivado')
  if('reserved' in x&&x.reserved)parts.push('Reservado')
  return parts.join(' · ')
}
function add(parent:HTMLElement,tag:string,text:string){
  const el=document.createElement(tag)
  el.textContent=text;parent.append(el)
  return el
}
export function mountJournal(db:Library,get:()=>Book,commit:(b:Book,seq:number)=>void,flush:()=>Promise<void>,temp:()=>boolean){
  const dlg=$<HTMLDialogElement>('journal'),body=$('journalBody'),status=$('journalStatus')
  const reset=(msg:string)=>{
    body.replaceChildren();status.textContent=msg
    body.parentElement!.scrollTop=0
  }
  function button(parent:HTMLElement,text:string,fn:()=>void,style=''){
    const btn=add(parent,'button',text) as HTMLButtonElement
    btn.className=style;btn.onclick=fn
    return btn
  }
  const error=(e:unknown)=>{status.textContent=(e as Error).message}
  let selected:string|undefined,loan=false
  const relates=(r:Journal['rows'][number])=>loan?[r.before,r.after].some(e=>e?.loan?.id===selected||e?.loan?.shares?.some(s=>s.id===selected)||e?.claim?.id===selected||e?.parts?.some(p=>p.claim?.id===selected)):r.id===selected
  async function list(message=''){
    reset('Consultando historial…')
    if(temp()){reset('El historial está disponible en libros guardados. La copia temporal no registra cambios.');return}
    try{
      await flush()
      const history=await db.history()
      const log=selected?history.filter(j=>j.rows.some(relates)):history
      reset(message||(selected?(loan?'Este préstamo · ':'Este movimiento · ')+log.length+' cambios':db.current.name+' · '+log.length+' de '+capacity+' cambios'))
      add(body,'p','En este navegador desde la Alpha 15.2. El historial no se incluye en respaldos ni en Gist.')
      if(!log.length){add(body,'strong',selected?'Sin cambios para esta operación entre los últimos 50 del libro.':'Aún no hay cambios guardados.');return}
      const filters=add(body,'div','')
      filters.className='journalFilters'
      const results=add(body,'div','')
      function show(deleted:boolean){
        all.setAttribute('aria-pressed',String(!deleted));removed.setAttribute('aria-pressed',String(deleted))
        results.replaceChildren()
        for(const j of log){
          if(deleted&&!j.rows.some(r=>r.before&&!r.after))continue
          const card=button(results,'',()=>preview(j),'journalCard')
          add(card,'small','#'+j.seq+' · '+when(j.time))
          add(card,'strong',title(j)+' ›')
          const r=selected?j.rows.find(relates):j.rows[0]
          if(r){
            const e=(r.after??r.before)!
            add(card,'span',(e.title||e.kind)+' · '+(r.before&&r.after&&r.before.cents!==r.after.cents?pesos(r.before.cents)+' → ':'')+pesos(e.cents))
          }
        }
        if(!results.childElementCount)add(results,'p','Sin movimientos eliminados en este historial.')
      }
      const all=button(filters,'Todos',()=>show(false)),removed=button(filters,'Eliminados',()=>show(true))
      show(false)
      if(selected)return
      button(body,'Borrar historial local',()=>{
        reset('¿Borrar el historial de '+db.current.name+'?')
        add(body,'p','Se perderán los puntos de recuperación de este libro. Los movimientos y saldos actuales se conservan.')
        button(body,'Cancelar',()=>list())
        const clear=button(body,'Borrar definitivamente',async()=>{
          clear.disabled=true
          try{await db.clearHistory();await list('Historial borrado.')}catch(e){error(e)}
        },'danger')
      },'danger')
    }catch(e){error(e)}
  }
  function preview(j:Journal){
    const base=get(),version=db.current.stamp
    reset('#'+j.seq+' · '+when(j.time))
    button(body,'‹ Volver al historial',()=>list())
    add(body,'h3',title(j))
    const older={...base,...j.before},newer={...base,...j.after}
    for(const r of j.rows){
      const row=add(body,'article','')
      add(row,'small','Antes');add(row,'div',describe(r.before,older))
      add(row,'small','Después');add(row,'div',describe(r.after,newer))
      for(const [label,e] of [['Antes',r.before],['Después',r.after]] as const){
        const plan=e?.loan?.opening?.plan
        if(!plan?.length)continue
        const box=add(row,'details','')
        add(box,'summary',label+' · Ver cuotas')
        for(const d of plan)add(box,'div',dateLabel(d.date)+' · '+pesos(d.cents))
      }
    }
    for(const k of j.fields){
      const row=add(body,'article','')
      add(row,'strong',sections[k])
      const a=j.before[k],z=j.after[k]
      if(Array.isArray(a)||Array.isArray(z)){
        const old=Array.isArray(a)?a:[],now=Array.isArray(z)?z:[]
        const ids=new Set(now.map(v=>JSON.stringify(v)))
        const prev=new Set(old.map(v=>JSON.stringify(v)))
        const removed=old.filter(x=>!ids.has(JSON.stringify(x))).map(describeRecord)
        const added=now.filter(x=>!prev.has(JSON.stringify(x))).map(describeRecord)
        if(!removed.length&&!added.length)add(row,'div','Se modificó el orden.')
        else{
          add(row,'small','Antes');add(row,'div',removed.join(', ')||'Sin registro')
          add(row,'small','Después');add(row,'div',added.join(', ')||'Sin registro')
        }
      }else{
        const label=(b:Book)=>{
          if(k==='primary')return b.items.find(a=>a.id===b.primary)?.name||'Cuenta principal'
          if(k==='budget')return pesos(b.budget?.weekly??25000)+' por semana'
          if(k==='policy')return pesos(b.policy?.limit??50000)+' · '+(b.policy?.mode??'Informativo')+' · '+(b.policy?.rules.length??0)+' fijos'
          return ({usage:'Frecuencia',name:'Nombre',smart:'Inteligente',manual:'Manual'})[b.catalogOrder??'smart']
        }
        add(row,'div',label(older)+' → '+label(newer))
      }
    }
    let next:Book
    try{next=reverse(base,j)}catch(e){add(body,'p',(e as Error).message);return}
    add(body,'h3','Si deshaces este cambio')
    const before=balances(base),after=balances(next)
    const impact=add(body,'article','')
    for(const id of new Set([...Object.keys(before.balance),...Object.keys(after.balance)])){
      if(before.balance[id]===after.balance[id])continue
      const name=[...next.items,...base.items].find(a=>a.id===id)?.name
      const format=(n?:number)=>n===undefined?'Sin cuenta':pesos(n)
      add(impact,'div',name+' · '+format(before.balance[id])+' → '+format(after.balance[id]))
    }
    add(impact,'strong','Disponible · '+pesos(before.available)+' → '+pesos(after.available))
    add(body,'p','Se revertirá la operación completa. La recuperación quedará registrada como un nuevo cambio.')
    button(body,'Cancelar',()=>list())
    const confirm=button(body,'Confirmar y deshacer',async()=>{
      confirm.disabled=true
      try{
        await flush()
        if(!dlg.open||!confirm.isConnected)return
        const row=(await db.list()).find(r=>r.id===db.current.id)
        if(!dlg.open||!confirm.isConnected)return
        if(temp()||get()!==base||db.current.stamp!==version||row?.stamp!==version)
          throw Error('El libro cambió. Recarga antes de continuar.')
        commit(next,j.seq)
        await flush()
        await list('Cambio #'+j.seq+' deshecho. Se guardó la recuperación.')
      }catch(e){error(e)}
    },'primary')
  }
  dlg.addEventListener('loan-history',ev=>{
    loan=true;selected=(ev as CustomEvent<string>).detail
    dlg.showModal();void list()
  })
  dlg.addEventListener('entry-history',ev=>{
    loan=false
    selected=(ev as CustomEvent<string>).detail
    dlg.showModal();void list()
  })
  for(const id of ['openJournal','journalFromDiag'])$(id).onclick=()=>{
    loan=false;selected=undefined;dlg.showModal();void list()
  }
}
