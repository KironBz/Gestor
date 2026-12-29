import {type Book,type Entry,enabled,own,today,find,path} from '../core/ledger'
import {type Bundle,type Template,templates,resolve,post} from '../core/templates'
import {calculate} from '../core/calculator'
import {type Memory} from '../core/habits'
import {$,input,pesos,safe} from '../components/ui'
import {mountLoanPad} from '../components/preferences'
import {options} from './directory'
import './quickRun.css'

type Save=(b:Book)=>void
const fmt=(n:number)=>n?(n/100).toFixed(2):''
const error=(e:unknown)=>(e as Error).message
export function mountRuns(get:()=>Book,commit:Save,record:Save,memory:()=>Memory,open:(e:Entry)=>void){
  document.body.insertAdjacentHTML('beforeend',`
  <dialog id="bundleEditor" aria-labelledby="bundleHeading"><div class="top"><h3 id="bundleHeading">Plantilla múltiple</h3><button aria-label="Cerrar">✕</button></div>
  <div class="fields"><label>Nombre del grupo<input maxlength="70" id="bundleName" placeholder="Día de clases"></label>
  <p class="help">Combina plantillas individuales en el orden de registro. Marca las que sueles usar. Podrás cambiar importes y selección cada vez.</p>
  <div id="bundleLines"></div><button id="addLine" class="outline">＋ Añadir operación</button>
  <label class="tick"><input type="checkbox" id="bundlePin"> Mostrar en Balance</label><p id="bundleError" role="alert"></p></div>
  <div class="actions"><button id="removeBundle">Eliminar grupo</button><button id="saveBundle" class="primary">Guardar grupo</button></div></dialog>
  <dialog id="runDialog" aria-labelledby="runTitle"><div class="top"><h3 id="runTitle"></h3><button aria-label="Cerrar">✕</button></div>
  <div class="fields" id="runFields"><label id="runDay">Fecha del grupo<input type="date" id="runDate"></label><div id="runList"></div></div>
  <div id="runKeyboard" hidden><button id="hideRunPad">Listo ↓</button><div id="runPad"></div></div>
  <p role="alert" id="runError"></p><div class="actions"><div id="runTotals"></div><button id="runReview">Ver todo</button><button class="primary" id="runSave">Guardar</button></div></dialog>`)
  const editor=$<HTMLDialogElement>('bundleEditor'),run=$<HTMLDialogElement>('runDialog')
  for(const d of [editor,run])d.querySelector('button')!.onclick=()=>d.close()
  mountLoanPad('run')
  function edit(group?:Bundle){
    const b=get(),all=templates(b),list=$('bundleLines')
    $('bundleError').textContent=''
    list.replaceChildren()
    input('bundleName').value=group?.title??''
    input('bundlePin').checked=group?.pin??true
    $('removeBundle').hidden=!group
    function add(ref?:string,include=true){
      const line=document.createElement('div')
      line.className='bundleRow'
      line.innerHTML='<input type="checkbox" aria-label="Incluir por defecto"><select aria-label="Operación"></select><button aria-label="Quitar operación">✕</button>'
      line.querySelector('input')!.checked=include
      const select=line.querySelector('select')!
      for(const t of all)select.add(new Option(t.title+' · '+t.kind+(t.cents?' · '+pesos(t.cents):''),t.id))
      if(ref)select.value=ref
      line.querySelector('button')!.onclick=()=>line.remove()
      list.append(line)
    }
    if(group)group.lines.forEach(l=>add(l.ref,l.include))
    else{add(all[0]?.id);add(all[1]?.id)}
    $('addLine').onclick=()=>add()
    const groups=b.bundles??[]
    $('removeBundle').onclick=()=>{
      if(group&&confirm('¿Quitar el grupo? Se conservan las plantillas y los movimientos.')){
        commit({...b,bundles:groups.filter(g=>g!==group),revision:b.revision+1})
        editor.close()
      }
    }
    $('saveBundle').onclick=()=>{
      try{
        const lines=Array.from(list.querySelectorAll('select'),el=>({ref:el.value,include:el.parentElement!.querySelector('input')!.checked}))
        const title=input('bundleName').value.trim()
        if(!title||lines.length<2||lines.some(l=>!l.ref))throw Error('Escribe un nombre y selecciona al menos dos operaciones.')
        const next={id:group?.id??crypto.randomUUID(),title,lines,pin:input('bundlePin').checked}
        commit({...b,templates:all,bundles:group?groups.map(g=>g===group?next:g):[...groups,next],revision:b.revision+1})
        editor.close()
      }catch(e){$('bundleError').textContent=error(e)}
    }
    editor.showModal()
  }
  $('addBundle').onclick=()=>edit()
  function use(t:Template|Bundle,reviewOnly=false){
    const b=get(),isGroup='lines' in t,all=templates(b),prefs=memory()
    const lines=isGroup?t.lines.map(l=>({t:all.find(a=>a.id===l.ref)!,include:l.include})):[{t,include:true}]
    const list=$('runList')
    list.replaceChildren()
    $('runTitle').textContent=t.title
    $('runError').textContent=''
    $('runDay').hidden=!isGroup
    input('runDate').value=today()
    $('runReview').hidden=isGroup||reviewOnly
    $('runSave').textContent=reviewOnly?'Continuar':'Guardar'
    const read=lines.map(({t,include},i)=>{
      const box=document.createElement('section')
      box.className='runRow'
      list.append(box)
      const label=document.createElement('label')
      label.className='tick'
      const check=inputBox('checkbox','Incluir '+t.title)
      check.checked=include;check.hidden=!isGroup
      label.append(check,t.title+' · '+t.kind)
      box.append(label)
      const controls=document.createElement('div')
      box.append(controls)
      const {e,ask}=resolve(b,t,prefs)
      function add(name:string,el:HTMLElement){
        const tag=document.createElement('label')
        tag.append(name,el);controls.append(tag)
      }
      function text(name:string,value:string,max:number){
        const el=inputBox('text',name)
        el.maxLength=max;el.value=value;add(name,el)
        return el
      }
      const summary=document.createElement('small')
      const title=ask.has('title')?text('Título',e.title,70):null
      const cash=isGroup||ask.has('amount')?text('Importe',fmt(e.cents),80):null
      if(cash)cash.inputMode='decimal'
      const pick=(key:'account'|'to'|'category'|'person',name:string)=>{
        if(!ask.has(key))return
        const select=document.createElement('select')
        select.id='run-'+key+i
        add(name,select)
        const values=b.items.filter(x=>enabled(b,x)&&(key==='category'?x.type==='category'&&(x.scope===e.kind||x.scope==='Ambos'):key==='person'?x.type==='person':x.type==='account'&&own(x)))
        options(b,values,select.id)
        select.add(new Option(key==='person'?'Sin persona':'Seleccionar…',''),0)
        select.value=''
        return select
      }
      const account=pick('account','Cuenta'),to=pick('to','Destino'),category=pick('category','Categoría'),person=pick('person','Persona')
      const note=ask.has('note')?text('Notas','',350):null
      const tags:HTMLInputElement[]=[]
      if(ask.has('tags'))for(const tag of b.tags??[])if(!tag.archived){
        const el=inputBox('checkbox',tag.name)
        el.value=tag.id;tags.push(el);add(tag.emoji+' '+tag.name,el)
      }
      controls.prepend(summary)
      function sync(){
        controls.hidden=!check.checked
        const desc=(id?:string)=>id?path(b,find(b,id)):''
        summary.textContent=[!account&&desc(e.account),!to&&e.to&&'→ '+desc(e.to),!category&&!e.to&&desc(e.category),!person&&desc(e.person),!cash&&pesos(e.cents),...e.tagIds?.map(id=>b.tags?.find(x=>x.id===id)?.name)??[]].filter(Boolean).join(' · ')
      }
      sync()
      return (strict=true)=>{
        sync()
        if(!check.checked)return
        const row={...e,date:input('runDate').value,title:title?.value.trim()??e.title,note:note?.value??e.note}
        if(cash)row.cents=calculate(cash.value)
        if(account)row.account=account.value
        if(to)row.to=to.value
        if(category)row.category=category.value
        if(person)row.person=person.value||undefined
        if(tags.length)row.tagIds=tags.filter(el=>el.checked).map(el=>el.value)
        if(strict){
          if(!row.date||!row.account||!row.category||e.to&&!row.to)throw Error('Completa los campos de '+t.title+'.')
          if(row.to===row.account)throw Error('Elige otro destino para '+t.title+'.')
          if((row.tagIds?.length??0)>2)throw Error('Selecciona hasta dos etiquetas.')
        }
        return row
      }
    })
    function rows(strict:boolean){return read.map(fn=>fn(strict)).filter((r):r is Entry=>!!r)}
    function preview(){
      $('runError').textContent=''
      try{
        const selected=rows(false)
        const total=selected.reduce((n,e)=>n+(e.to?0:e.kind==='Ingreso'?e.cents:-e.cents),0)
        $('runTotals').textContent=isGroup?selected.length+' de '+read.length+' · Neto '+pesos(total):pesos(selected[0]!.cents)
      }catch{$('runTotals').textContent='Importe pendiente'}
    }
    list.oninput=preview
    preview()
    function submit(review:boolean){
      try{
        if(get()!==b)throw Error('Vuelve a abrir la plantilla para actualizar los saldos.')
        const entries=rows(true)
        if(review||reviewOnly){run.close();open(entries[0]!);return}
        record(post(b,entries,isGroup?t.title:undefined))
        run.close()
      }catch(err){$('runError').textContent=error(err)}
    }
    $('runSave').onclick=()=>submit(false)
    $('runReview').onclick=()=>submit(true)
    run.onkeydown=ev=>{
      if(ev.key==='Enter'&&ev.target instanceof HTMLInputElement&&!isGroup){ev.preventDefault();submit(false)}
    }
    run.showModal()
    if(!isGroup)queueMicrotask(()=>list.querySelector<HTMLInputElement>('input:not([hidden]),select')?.focus())
  }
  return {edit,use}
}
function inputBox(type:string,label:string){
  const el=document.createElement('input')
  el.type=type;el.setAttribute('aria-label',label)
  return el
}
