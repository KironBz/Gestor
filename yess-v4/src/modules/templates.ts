import {mountRuns} from './quickRun'
import {patterns,type Memory,normalizeTitle} from '../core/habits'
import {draft,templates,instant,type Template,ruleNames,type Rules,type Field,resolve} from '../core/templates'
import {enabled,own,find,path,amount,type Book,type Entry,type Kind} from '../core/ledger'
import {$,input,pesos,safe} from '../components/ui'
import {options} from './directory'
export function mountTemplates(get:()=>Book,commit:(b:Book)=>void,open:(e:Entry)=>void,message:(s:string)=>void,memory:()=>Memory){
  document.body.insertAdjacentHTML('beforeend',`
  <div id="undoBar" hidden role="status">Movimiento registrado <button id="undoTpl">Deshacer registro</button></div>
  <dialog id="templates"><div class="top"><h3>Plantillas</h3><button aria-label="Cerrar">✕</button></div>
    <div class="fields"><p class="help">Elige una plantilla para usarla o combina varias en un grupo.</p>
    <div class="tplCreate"><button class="outline" id="addTemplate">＋ Individual</button><button class="outline" id="addBundle">＋ Múltiple</button></div>
    <div id="templateList"></div><div id="tplSuggest"></div></div></dialog>
  <dialog id="templateEditor"><form id="templateForm"><div class="top"><h3>Plantilla</h3><button type="button" aria-label="Cerrar">✕</button></div>
    <div class="fields"><div id="tplModes"><label><input type="radio" name="use" id="tplInstant"> ⚡ Instantánea</label><label><input type="radio" name="use" id="tplComplete"> Completar</label><label><input type="radio" name="use" id="tplReview"> Revisar</label></div><p class="help" id="modeHint"></p>
    <label>Nombre del movimiento<input id="tplName" maxlength="100" required></label>
    <div class="grid"><label>Tipo<select id="tplKind"><option>Ingreso</option><option>Gasto</option><option>Transferencia</option></select></label>
    <label>Importe en MXN<input id="tplCost" placeholder="Variable" inputmode="decimal"></label></div>
    <label>Cuenta<select id="tplAccount" required></select></label>
    <label id="tplDest">Destino<select id="tplTo"></select></label>
    <div id="tplInfo"><label>Categoría<select id="tplCategory"></select></label>
    <label>Persona<select id="tplPerson"></select></label></div>
    <div id="tplTags"></div>
    <label><input type="checkbox" id="tplPin"> Mostrar en Balance</label>
    <details id="tplAdvanced"><summary>Comportamiento de cada campo</summary>
    <p class="help">Automático usa el historial de este libro. Si falta certeza, YESS te preguntará. Los valores fijos se usan como referencia.</p><div id="tplRules"></div><label>Notas<input id="tplNote" maxlength="350"></label></details>
    <p id="tplError" role="alert"></p></div>
    <div class="actions"><button id="tplRemove" type="button">Eliminar</button><button class="primary">Guardar plantilla</button></div></form></dialog>`)
  const list=$<HTMLDialogElement>('templates'),form=$<HTMLDialogElement>('templateEditor')
  for(const dlg of [list,form])dlg.querySelector('button')!.onclick=()=>dlg.close()
  let last:Book|undefined
  function save(items:Template[]){
    const b=get()
    commit({...b,templates:items,revision:b.revision+1})
    form.close()
  }
  function edit(t?:Template,create=false){
    const b=get()
    const accounts=b.items.filter(a=>a.type==='account'&&own(a)&&enabled(b,a))
    input('tplName').value=t?.title??''
    input('tplKind').value=t?.kind??'Gasto'
    input('tplCost').value=t?.cents?String(t.cents/100):''
    input('tplPin').checked=t?.pin??true
    input('tplInstant').checked=t?.instant??false
    input('tplComplete').checked=!!t?.complete
    input('tplReview').checked=!t?.instant&&!t?.complete
    input('tplNote').value=t?.note??''
    $<HTMLDetailsElement>('tplAdvanced').open=false
    const rules=$('tplRules')
    rules.replaceChildren()
    for(const [key,name] of Object.entries(ruleNames)){
      const label=document.createElement('label'),select=document.createElement('select')
      select.id='rule-'+key
      select.add(new Option('Fijo','fixed'))
      select.add(new Option('Solicitar','ask'))
      if(!['title','note','to'].includes(key))select.add(new Option('Automático','auto'))
      if(['title','note','tags','person'].includes(key))select.add(new Option('Vacío','empty'))
      select.value=t?.rules?.[key as Field]??'fixed'
      label.append(name,select);rules.append(label)
    }
    function policy(){
      const result:Rules={}
      for(const k of Object.keys(ruleNames) as Field[]){
        const el=input('rule-'+k)
        if(!el.parentElement!.hidden&&el.value!=='fixed')result[k]=el.value as Rules[Field]
      }
      return result
    }
    function cost(){
      const variable=!input('tplCost').value.trim()||Object.values(policy()).some(x=>x==='ask'||x==='auto')
      input('tplInstant').disabled=variable
      if(variable&&input('tplInstant').checked)input('tplReview').checked=true
      $('modeHint').textContent=input('tplInstant').checked?'Registra al tocar y permite deshacer.':input('tplComplete').checked?'Solo pide lo que falta y muestra un resumen antes de guardar.':'Abre el formulario completo.'+(variable?' Para activar Instantánea usa un importe fijo y campos definidos.':'')
    }
    $('tplModes').onchange=rules.onchange=$('tplCost').oninput=cost
    options(b,accounts,'tplAccount',t?.account??b.primary)
    options(b,b.items.filter(a=>a.type==='person'&&enabled(b,a)),'tplPerson',t?.person)
    $<HTMLSelectElement>('tplPerson').add(new Option('Sin persona',''),0)
    input('tplPerson').value=t?.person??''
    function fields(initial=false){
      const kind=input('tplKind').value
      const transfer=kind==='Transferencia'
      for(const key of Object.keys(ruleNames)){
        const el=$<HTMLSelectElement>('rule-'+key)
        el.parentElement!.hidden=key==='to'?!transfer:transfer&&['person','category'].includes(key)
        for(const opt of el.options)if(opt.value==='auto'){opt.disabled=transfer;if(transfer&&el.value==='auto')el.value='ask'}
      }
      cost()
      $('tplDest').hidden=kind!=='Transferencia'
      $('tplInfo').hidden=!$('tplDest').hidden
      options(b,accounts.filter(x=>x.id!==input('tplAccount').value),'tplTo',initial?t?.to:undefined)
      options(b,b.items.filter(a=>a.type==='category'&&enabled(b,a)&&(a.scope===kind||a.scope==='Ambos')),'tplCategory',initial?t?.category:undefined)
    }
    fields(true)
    $('tplKind').onchange=$('tplAccount').onchange=()=>fields()
    $('tplTags').replaceChildren()
    for(const tag of b.tags??[])if(!tag.archived){
      const label=document.createElement('label'),check=document.createElement('input')
      check.type='checkbox';check.value=tag.id;check.checked=!!t?.tagIds?.includes(tag.id)
      label.append(check,' '+tag.emoji+' '+tag.name);$('tplTags').append(label)
    }
    $('tplError').textContent=''
    const items=templates(b).slice()
    $('tplRemove').hidden=create||!t
    $('tplRemove').onclick=()=>{
      const group=b.bundles?.find(g=>g.lines.some(l=>l.ref===t?.id))
      if(group){$('tplError').textContent='Quita esta operación del grupo «'+group.title+'» antes de eliminarla.';return}
      if(confirm('¿Quitar esta plantilla? Se conservan los movimientos.'))save(items.filter(x=>x.id!==t?.id))}
    $('templateForm').onsubmit=ev=>{
      ev.preventDefault()
      try{
        const kind=input('tplKind').value as Kind,transfer=kind==='Transferencia'
        const raw=input('tplCost').value.trim()
        const next:Template={id:t?.id??crypto.randomUUID(),title:input('tplName').value.trim(),kind,
          account:input('tplAccount').value,category:transfer?kind:input('tplCategory').value,
          to:transfer?input('tplTo').value:undefined,person:transfer?undefined:input('tplPerson').value||undefined,
          tagIds:Array.from($('tplTags').querySelectorAll<HTMLInputElement>('input:checked'),el=>el.value),
          cents:raw?amount(raw):0,pin:input('tplPin').checked,instant:input('tplInstant').checked}
        const settings=policy()
        if(Object.keys(settings).length)next.rules=settings
        if(input('tplComplete').checked)next.complete=true
        if(input('tplNote').value.trim()&&!settings.note)next.note=input('tplNote').value.trim()
        if(settings.person==='empty')delete next.person
        if(settings.tags==='empty')next.tagIds=[]
        draft(b,next)
        const copy=items.slice()
        copy[t&&!create?items.findIndex(x=>x.id===t.id):items.length]=next
        save(copy)
      }catch(err){$('tplError').textContent=(err as Error).message}
    }
    form.showModal()
  }
  $('addTemplate').onclick=()=>edit()
  $('allTemplates').onclick=$('manageTemplates').onclick=()=>{draw();list.showModal()}
  let timer=0
  const record=(next:Book)=>{
    const before=get()
    commit(next)
    last=get()
    $('undoBar').hidden=false
    clearTimeout(timer)
    timer=window.setTimeout(()=>$('undoBar').hidden=true,8000)
    $('undoTpl').onclick=()=>{
      if(get()!==next)return
      try{commit({...before,revision:next.revision+1});message('Registro deshecho')}catch(err){message((err as Error).message)}
    }
  }
  const run=mountRuns(get,commit,record,memory,open)
  function use(t:Template|import('../core/templates').Bundle){
    list.close()
    try{
      if('lines' in t||t.complete){run.use(t);return}
      if(t.instant){record(instant(get(),t).book);return}
      const {e,ask}=resolve(get(),t,memory())
      if([...ask].some(k=>['account','to','category'].includes(k))){run.use(t,true);return}
      open(e)
    }catch(err){message((err as Error).message)}
  }
  $('learnMenu').addEventListener('make-template',ev=>{
    const e=(ev as CustomEvent<Entry>).detail
    edit({...e,id:crypto.randomUUID(),pin:true,instant:false},true)
  })
  function draw(){
    const b=get()
    if(last!==b)$('undoBar').hidden=true
    $('pins').replaceChildren();$('templateList').replaceChildren()
    for(const t of templates(b)){
      const btn=document.createElement('button')
      const emoji=t.to?'⇄':find(b,t.category).emoji
      const sign=t.kind==='Ingreso'?'+':t.kind==='Gasto'?'−':''
      btn.innerHTML='<b>'+safe(emoji)+'</b><span>'+safe(t.title)+'<em>'+(t.instant?'⚡ ':'')+t.kind+(t.complete?' · Completar':'')+'</em></span><strong data-kind="'+t.kind+'">'+(t.cents&&!['ask','auto'].includes(t.rules?.amount??'')?sign+pesos(t.cents):'…')+'</strong>'
      const row=document.createElement('div'),change=document.createElement('button')
      row.className='tplLine';change.textContent='Editar';change.onclick=()=>edit(t)
      const option=document.createElement('button')
      option.innerHTML=btn.innerHTML
      option.title=path(b,find(b,t.account))
      option.onclick=btn.onclick=ev=>{if(ev.detail<2)use(t)}
      row.append(option,change);$('templateList').append(row)
      if(t.id==='income'||t.id==='expense')btn.id=t.id
      if(t.pin)$('pins').append(btn)
    }
    for(const g of b.bundles??[]){
      const row=document.createElement('div'),btn=document.createElement('button'),change=document.createElement('button')
      row.className='tplLine'
      btn.innerHTML='<b>▤</b><span>'+safe(g.title)+'<em>Grupo · '+g.lines.length+' operaciones</em></span>'
      btn.onclick=()=>use(g)
      change.textContent='Editar';change.onclick=()=>run.edit(g)
      row.append(btn,change);$('templateList').append(row)
      if(g.pin){
        const pin=btn.cloneNode(true) as HTMLButtonElement
        pin.onclick=()=>use(g);$('pins').append(pin)
      }
    }
    const suggestions=$('tplSuggest')
    suggestions.replaceChildren()
    const m=memory(),existing=new Set(templates(b).map(t=>t.kind+normalizeTitle(t.title)))
    for(const p of patterns(b,m)){
      const e=p.entry,key=e.kind+normalizeTitle(p.title)
      if(p.ids.length<3||existing.has(key)||m.muted.includes(p.key))continue
      if(!suggestions.childElementCount)suggestions.innerHTML='<h4>Según tu historial</h4>'
      const btn=document.createElement('button')
      btn.textContent='＋ '+p.title+' · '+e.kind+' · '+pesos(e.cents)
      btn.onclick=()=>edit({...e,title:p.title,id:crypto.randomUUID(),pin:true,instant:false},true)
      suggestions.append(btn);existing.add(key)
      if(suggestions.childElementCount===4)break
    }
    if(!$('pins').childElementCount)$('pins').textContent='Fija tus plantillas favoritas aquí.'
  }
  return draw
}
