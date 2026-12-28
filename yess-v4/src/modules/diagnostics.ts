import {mathAudit,controls,type Control} from '../core/mathAudit'
import {critical,approve,review,unchanged,type Approval,hidden,keyOf,previewRemoval,rules,type Filter,type Finding} from '../core/diagnostics'
import {today,balances,find,path,type Book} from '../core/ledger'
import {$,input,pesos,safe} from '../components/ui'
import {dateLabel} from '../components/format'
import './diagnostics.css'

type State={approved?:Approval[],filters:Filter[],scan?:{stamp:string,time:number,items:Finding[],month?:string}}
function load(key:string):State{
  try{
    const s=JSON.parse(localStorage.getItem(key)??'null') as State
    // An ignored case in 15.1 was never explicitly confirmed as legitimate.
    s.filters=s.filters.filter(x=>x.rule!=='duplicate'||!x.key||x.until)
    if(!Array.isArray(s.approved)||!s.approved.every(x=>Array.isArray(x)&&x.length===2&&x.every(v=>typeof v==='string')))s.approved=[]
    if(s.filters.every(x=>Object.hasOwn(rules,x.rule)&&!critical(x.rule))&&
      (!s.scan||s.scan.items.every(f=>Object.hasOwn(rules,f.rule)&&Array.isArray(f.ids))))return s
  }catch{/* Empty or incompatible preferences */}
  return {filters:[]}
}
function label(time:number){
  const d=new Date(time)
  return dateLabel(new Date(time-d.getTimezoneOffset()*60000).toISOString().slice(0,10))+
    ' · '+d.toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'})
}
export function mountDiagnostics(get:()=>Book,commit:(b:Book)=>void,current:()=>{id:string,stamp:string},temp:()=>boolean,flush:()=>Promise<void>){
  const dlg=$<HTMLDialogElement>('diagnostics'),rows=$('diagRows'),summary=$('diagSummary')
  let storage='',state:State={filters:[]},limit=20,localOnly=false
  let report:ReturnType<typeof mathAudit>|undefined
  const period=input('auditMonth')
  const stamp=()=>temp()?String(get().revision):current().stamp
  function save(){
    if(temp())return
    try{localStorage.setItem(storage,JSON.stringify(state));localOnly=false}catch{localOnly=true}
  }
  function refresh(){
    try{draw()}catch{
      // A damaged local report must never prevent opening the actual ledger.
      state={filters:[]}
      draw()
    }
  }
  function draw(){
    const key=temp()?'temporary':'yess.diagnostic.'+current().id
    if(storage!==key){
      storage=key;report=undefined
      state=temp()?{filters:[]}:load(key)
      localOnly=false
    }
    state.filters=state.filters.filter(x=>!x.until||x.until>Date.now())
    const s=state.scan,stale=s&&s.stamp!==stamp()
    const active=s&&!stale?s.items.filter(f=>!hidden(f,state.filters)):[]
    const urgent=active.filter(f=>critical(f.rule)).length
    const count=active.length-urgent
    const status=!s?'Sin revisar':stale?'Libro modificado · Revisar de nuevo':
      !active.length?(s.items.length?'Sin avisos visibles':'Sin hallazgos'):
      [urgent?urgent+(urgent===1?' crítico':' críticos'):'',count?count+(count===1?' advertencia':' advertencias'):''].filter(Boolean).join(' · ')
    $('diagnosticHome').innerHTML='<strong>Diagnóstico</strong><span>'+status+' ›</span>'
    $('criticalNotice').hidden=!urgent
    $('criticalNotice').textContent='Revisa la integridad del libro · Abrir diagnóstico ›'
    if(!dlg.open)return
    rows.replaceChildren()
    $('auditPeriod').hidden=false
    $('mathResults').replaceChildren()
    if(s&&!stale&&s.month){
      const detail=document.createElement('details')
      const failed=s.items.find(f=>f.rule==='math')?.ids??[]
      const title=document.createElement('summary')
      title.textContent='Comprobación matemática · '+s.month+' · '+(Object.keys(controls).length-failed.length)+' de '+Object.keys(controls).length
      detail.append(title)
      for(const [id,label] of Object.entries(controls)){
        const line=document.createElement('div')
        line.textContent=(failed.includes(id)?'Revisar · ':'✓ ')+label
        detail.append(line)
      }
      if(report&&report.month===s.month){
        const {w,period:p}=report
        const amounts=[['Disponible',w.available],['Reservado',w.saved],['Propio',w.total],['Ajeno · excluido',w.custody],['Patrimonio',w.net],
          ['Flujo del mes',p.flow],['Compromiso sin ponderar',p.actual],['Para tu límite',p.total]] as const
        for(const [name,value] of amounts){
          const line=document.createElement('div')
          line.className='loanLine'
          line.textContent=name
          const n=document.createElement('strong')
          n.textContent=pesos(value);line.append(n);detail.append(line)
        }
      }
      const hint=document.createElement('p')
      hint.textContent='Saldos de todo el libro. El mes elegido se aplica al flujo, los ingresos, los gastos y los compromisos.'+(!report?' Vuelve a revisar para ver importes.':'')
      detail.append(hint);$('mathResults').append(detail)
    }
    $('scanBook').hidden=false
    $('scanBook').textContent=s?'Volver a revisar':'Revisar libro'
    summary.innerHTML='<strong>'+status+'</strong><p class="help">'+(s?'Última revisión · '+label(s.time):
      'Busca movimientos repetidos o pendientes, saldos negativos en efectivo o transporte, diferencias de conciliación, límites excedidos y errores del libro o de las cuotas.')+
      '</p><small>Revisión manual · Sin cambios automáticos'+(temp()||localOnly?' · Resultados solo en esta sesión':'')+'</small>'
    const b=get(),entries=new Map((active.length?b.entries:[]).map(e=>[e.id,e]))
    const name=(id:string)=>path(b,find(b,id))
    const money=urgent||!active.length?undefined:balances(b)
    for(const f of active.slice(0,limit)){
      const box=document.createElement('article'),id=f.ids[0]!,e=entries.get(id)
      const info=e?[e.kind,e.title||'Movimiento',e.account&&name(e.account),e.to&&'→ '+name(e.to),
        dateLabel(e.date),pesos(e.cents)].filter(Boolean).join(' · '):''
      let detail=''
      switch(f.rule){
        case 'math':detail=f.ids.map(k=>controls[k as Control]).join(', ')+'. Revisa el desglose antes de modificar el libro.';break
        case 'integrity':detail='Falló la validación. Conserva el original y verifica una copia de respaldo antes de continuar.';break
        case 'plan':detail=info+'. Revisa las cuotas y el historial del préstamo.';break
        case 'pending':detail=info+'. Verifica este registro en Movimientos.';break
        case 'duplicate':{
          const kept=f.protectedIds?.length??0
          detail=info+' · '+f.ids.length+' registros idénticos. '+(kept?
            'Ya confirmaste '+kept+'. Falta revisar '+(f.ids.length-kept)+'.':'Si son operaciones distintas, consérvalas.')
          break
        }
        case 'cash':detail=name(id)+(money?' · '+pesos(money.balance[id]!):'')+'. Revisa el saldo inicial o si falta una recarga o entrada.';break
        case 'limit':detail=name(id)+' · Límite '+pesos(find(b,id).card!.limit)+(money?' · Deuda '+pesos(-money.balance[id]!):'')+'. Comprueba el estado de cuenta.';break
        case 'difference':{
          const c=b.checks![b.checks!.length-Number(f.ids[1])]!
          detail=c.label+' · '+dateLabel(c.date)+' · Libro '+pesos(c.expected)+' · Observado '+pesos(c.observed)+'. Compara de nuevo en Balance patrimonial.'
        }
      }
      box.innerHTML='<small>'+(critical(f.rule)?'Crítico':'Advertencia')+'</small><h4>'+rules[f.rule]+'</h4><p>'+safe(detail)+'</p>'
      rows.append(box)
      if(critical(f.rule)){box.className='urgent';continue}
      const duplicate=f.rule==='duplicate'
      if(duplicate){
        const keep=action(box,f.ids.length===2?'Conservar ambos':'Conservar todos',async()=>{
          keep.disabled=true
          try{
            const report=state.scan!
            const approved=await approve(b,f,state.approved??[])
            if(!keep.isConnected||get()!==b||report!==state.scan||report.stamp!==stamp())return
            state.approved=approved
            report.items=report.items.filter(item=>item!==f)
            state.filters=state.filters.filter(x=>x.key!==keyOf(f))
            save();refresh()
            summary.prepend('Movimientos conservados. ')
          }catch{keep.disabled=false;summary.textContent='No se pudo confirmar la coincidencia. Vuelve a revisar.'}
        })
        if(!urgent&&e&&![e.account,e.to].some(k=>k&&find(b,k).nature==='Crédito'))
          action(box,'Eliminar duplicado',()=>preview(b,f,info))
      }
      const hide=(filter:Filter)=>{
        if(!filter.key)state.filters=state.filters.filter(x=>x.rule!==filter.rule)
        state.filters.push(filter);save();refresh()
      }
      if(!duplicate)action(box,'Ignorar caso',()=>hide({rule:f.rule,key:keyOf(f)}))
      action(box,duplicate?'Revisar en 7 días':'Posponer 7 días',()=>hide({rule:f.rule,key:keyOf(f),until:Date.now()+604800000}))
      action(box,duplicate?'Desactivar detección':'Desactivar regla',()=>hide({rule:f.rule}))
    }
    if(active.length>limit)action(rows,'Ver más',()=>{limit+=20;refresh()})
    if(state.filters.length){
      const group=document.createElement('details')
      group.innerHTML='<summary>Avisos ocultos y reglas desactivadas ('+state.filters.length+')</summary>'
      rows.append(group)
      for(const x of state.filters){
        const line=document.createElement('p')
        line.textContent=rules[x.rule]+' · '+(x.until?'Hasta '+label(x.until):x.key?'Caso ignorado':'Regla desactivada')
        action(line,'Reactivar',()=>{state.filters=state.filters.filter(y=>y!==x);save();refresh()})
        group.append(line)
      }
    }
  }
  function action(el:HTMLElement,title:string,fn:()=>void){
    const btn=document.createElement('button')
    btn.textContent=title;btn.onclick=fn;el.append(btn)
    return btn
  }
  function preview(base:Book,f:Finding,info:string){
    try{
      const {next,target,before,after}=previewRemoval(base,f),version=stamp()
      $('scanBook').hidden=true;$('auditPeriod').hidden=true;$('mathResults').replaceChildren()
      summary.textContent='Vista previa · Eliminar una copia'
      rows.replaceChildren()
      const text=document.createElement('article')
      text.innerHTML='<strong>'+safe(info)+'</strong><p>Se eliminará solo el registro '+safe(target.id)+'. Quedarán '+(f.ids.length-1)+' de '+f.ids.length+'.</p>'
      for(const id of [target.account,target.to])if(id)
        text.innerHTML+='<p>'+safe(path(base,find(base,id)))+' · '+pesos(before.balance[id]!)+' → '+pesos(after.balance[id]!)+'</p>'
      text.innerHTML+='<p>Disponible · '+pesos(before.available)+' → '+pesos(after.available)+'</p>'
      rows.append(text)
      action(rows,'Cancelar',refresh)
      const confirm=action(rows,'Confirmar eliminación',async()=>{
        confirm.disabled=true
        try{
          await flush()
          if(!dlg.open||!confirm.isConnected)return
          if(get()!==base||version!==stamp())throw Error('El libro cambió. Vuelve a revisar.')
          commit(next)
          await flush()
          refresh()
          summary.prepend('Se eliminó una copia. ')
        }catch(err){refresh();summary.prepend((err as Error).message+' ')}
      })
      confirm.className='urgent'
      summary.scrollIntoView({block:'nearest'})
      rows.querySelector('button')?.focus({preventScroll:true})
    }catch(err){summary.textContent=(err as Error).message}
  }
  $('scanBook').onclick=async()=>{
    try{
      await flush()
      const base=get(),version=stamp(),previous=state.approved
      const {items,approved}=await review(base,previous??[])
      if(base!==get()||version!==stamp()||previous!==state.approved)return
      report=items.some(f=>f.rule==='integrity')?undefined:mathAudit(base,period.value)
      if(report?.failed.length)items.unshift({rule:'math',ids:report.failed})
      state.approved=approved
      state.filters=state.filters.filter(x=>x.rule!=='duplicate'||!x.key||items.some(f=>keyOf(f)===x.key))
      state.scan={time:Date.now(),stamp:version,items,month:report?.month}
      limit=20;save();refresh()
    }catch(err){summary.textContent=(err as Error).message}
  }
  for(const id of ['diagnosticHome','criticalNotice','openDiagnosis'])$(id).onclick=()=>{
    period.value=state.scan?.month??today().slice(0,7)
    dlg.showModal();limit=20;refresh()
  }
  function changed(before:Book,after:Book){
    if(!state.approved?.length)return
    const kept=unchanged(before,after,state.approved)
    if(kept.length!==state.approved.length){state.approved=kept;save()}
  }
  return {refresh,changed,reset(){storage='';refresh()}}
}
