import {draft,templates,instant,type Template} from '../core/templates'
import {enabled,own,find,path,update,amount,type Book,type Entry,type Kind} from '../core/ledger'
import {$,input,pesos,safe} from '../components/ui'
import {options} from './directory'
export function mountTemplates(get:()=>Book,commit:(b:Book)=>void,open:(e:Entry)=>void,message:(s:string)=>void){
  document.body.insertAdjacentHTML('beforeend',`
  <div id="undoBar" hidden role="status">Movimiento registrado <button id="undoTpl">Deshacer registro</button></div>
  <dialog id="templates"><div class="top"><h3>Plantillas</h3><button aria-label="Cerrar">✕</button></div>
    <div class="fields"><p class="help">Toca una plantilla para usarla. El símbolo ⚡ indica registro inmediato.</p>
    <div id="templateList"></div><button class="outline" id="addTemplate">＋ Crear plantilla</button></div></dialog>
  <dialog id="templateEditor"><form id="templateForm"><div class="top"><h3>Plantilla</h3><button type="button" aria-label="Cerrar">✕</button></div>
    <div class="fields"><label>Nombre del movimiento<input id="tplName" maxlength="100" required></label>
    <div class="grid"><label>Tipo<select id="tplKind"><option>Ingreso</option><option>Gasto</option><option>Transferencia</option></select></label>
    <label>Importe en MXN<input id="tplCost" placeholder="Variable" inputmode="decimal"></label></div>
    <label>Cuenta<select id="tplAccount" required></select></label>
    <label id="tplDest">Destino<select id="tplTo"></select></label>
    <div id="tplInfo"><label>Categoría<select id="tplCategory"></select></label>
    <label>Persona<select id="tplPerson"></select></label></div>
    <div id="tplTags"></div>
    <label><input type="checkbox" id="tplPin"> Mostrar en Balance</label>
    <label><input type="checkbox" id="tplInstant"> Registrar al tocar · requiere importe fijo</label>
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
    function cost(){
      input('tplInstant').disabled=!input('tplCost').value.trim()
      if(input('tplInstant').disabled)input('tplInstant').checked=false
    }
    cost();$('tplCost').oninput=cost
    options(b,accounts,'tplAccount',t?.account??b.primary)
    options(b,b.items.filter(a=>a.type==='person'&&enabled(b,a)),'tplPerson',t?.person)
    $<HTMLSelectElement>('tplPerson').add(new Option('Sin persona',''),0)
    input('tplPerson').value=t?.person??''
    function fields(initial=false){
      const kind=input('tplKind').value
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
    $('tplRemove').onclick=()=>{if(confirm('¿Quitar esta plantilla? Se conservan los movimientos.'))save(items.filter(x=>x.id!==t?.id))}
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
        draft(b,next)
        const copy=items.slice()
        copy[t&&!create?items.findIndex(x=>x.id===t.id):items.length]=next
        save(copy)
      }catch(err){$('tplError').textContent=(err as Error).message}
    }
    form.showModal()
  }
  $('addTemplate').onclick=()=>edit()
  $('allTemplates').onclick=$('manageTemplates').onclick=()=>list.showModal()
  function use(t:Template){
    list.close()
    try{
      if(!t.instant){open(draft(get(),t));return}
      const result=instant(get(),t)
      commit(result.book)
      last=get()
      $('undoBar').hidden=false
      $('undoTpl').onclick=()=>{
        if(get()!==last)return
        try{commit(update(get(),result.id));message('Movimiento deshecho')}catch(err){message((err as Error).message)}
      }
    }catch(err){message((err as Error).message)}
  }
  $('learnMenu').addEventListener('make-template',ev=>{
    const e=(ev as CustomEvent<Entry>).detail
    edit({...e,id:crypto.randomUUID(),pin:true,instant:false},true)
  })
  return ()=>{
    const b=get()
    if(last!==b)$('undoBar').hidden=true
    $('pins').replaceChildren();$('templateList').replaceChildren()
    for(const t of templates(b)){
      const btn=document.createElement('button')
      const emoji=t.to?'⇄':find(b,t.category).emoji
      const sign=t.kind==='Ingreso'?'+':t.kind==='Gasto'?'−':''
      btn.innerHTML='<b>'+safe(emoji)+'</b><span>'+safe(t.title)+'<em>'+(t.instant?'⚡ ':'')+t.kind+'</em></span><strong data-kind="'+t.kind+'">'+(t.cents?sign+pesos(t.cents):'…')+'</strong>'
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
    if(!$('pins').childElementCount)$('pins').textContent='Fija tus plantillas favoritas aquí.'
  }
}
