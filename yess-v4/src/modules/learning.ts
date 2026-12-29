import {patterns,type Pattern,type Memory} from '../core/habits'
import {find,path,type Book} from '../core/ledger'
import {$,input,pesos} from '../components/ui'

export function describe(b:Book,p:Pattern){
  const e=p.entry
  return [pesos(e.cents),path(b,find(b,e.account)),path(b,find(b,e.category)),e.person&&find(b,e.person).name,
    ...e.tagIds?.map(id=>b.tags?.find(t=>t.id===id)?.name)??[]].filter(Boolean).join(' · ')
}
export function learning(get:()=>Book,scope:()=>string){
  const key=()=>'yess.v4.learn.'+scope()
  const empty=():Memory=>({excluded:[],muted:[]})
  function read():Memory{
    if(scope()==='temporary.')return empty()
    try{
      const m=JSON.parse(localStorage.getItem(key())||'null')
      if(Array.isArray(m?.excluded)&&Array.isArray(m?.muted))return m
    }catch{}
    return empty()
  }
  function store(m:Memory){
    if(scope()==='temporary.')return false
    try{localStorage.setItem(key(),JSON.stringify(m));return true}
    catch{alert('No se pudo guardar esta preferencia local.');return false}
  }
  function mute(p:Pattern){
    const m=read()
    m.muted.push(p.key)
    return store(m)
  }
  document.body.insertAdjacentHTML('beforeend',`<dialog id="learning" aria-labelledby="learnHeading">
    <div class="top"><h3 id="learnHeading">Aprendizaje local</h3><button aria-label="Cerrar aprendizaje">✕</button></div>
    <div class="fields"><p class="help" id="learnHelp">Cada combinación agrupa movimientos de este libro. Olvidar la combinación permite aprenderla de nuevo a partir de futuros registros. Silenciarla bloquea las sugerencias hasta reactivarla.</p>
    <input type="search" id="learnFilter" placeholder="Buscar por título" aria-label="Buscar patrón">
    <div id="learnRows"></div></div>
    <div class="actions"><button id="clearLearning">Reiniciar aprendizaje</button><button id="toggleMuted">Silenciados</button></div></dialog>`)
  const dlg=$<HTMLDialogElement>('learning'),list=$('learnRows'),search=input('learnFilter')
  let muted=false
  const norm=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
  function render(){
    const b=get(),m=read(),temporary=scope()==='temporary.'
    list.replaceChildren()
    $('toggleMuted').textContent=muted?'Ver activos':'Silenciados'
    $('clearLearning').hidden=temporary
    const rows=patterns(b,m).filter(p=>m.muted.includes(p.key)===muted&&norm(p.title).includes(norm(search.value)))
    if(!rows.length)list.textContent=muted?'Sin patrones silenciados.':'Sin coincidencias. Registra movimientos con título para empezar.'
    for(const p of rows){
      const section=document.createElement('section')
      const e=p.entry
      const add=(tag:string,text:string)=>{
        const el=document.createElement(tag);el.textContent=text;section.append(el);return el
      }
      add('strong',p.title+' · '+e.kind)
      add('small',describe(b,p))
      const days=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'].filter((_,i)=>p.days[i])
      add('small',p.ids.length+' '+(p.ids.length===1?'registro':'registros')+' · '+days.join(' · '))
      if(!temporary){
        add('button',muted?'Reactivar':'No volver a sugerir').onclick=()=>{
          if(muted){m.muted=m.muted.filter(k=>k!==p.key);store(m)}else mute(p)
          render()
        }
        add('button','Olvidar').onclick=()=>{
          if(!confirm('¿Olvidar esta combinación? Los movimientos se conservarán.'))return
          m.excluded.push(...p.ids);m.muted=m.muted.filter(k=>k!==p.key);store(m);render()
        }
      }
      if(!muted)add('button','Crear plantilla').onclick=()=>{
        dlg.close()
        $('learnMenu').dispatchEvent(new CustomEvent('make-template',{detail:{...e,title:p.title}}))
      }
      list.append(section)
    }
  }
  dlg.querySelector('button')!.onclick=()=>dlg.close()
  $('learnMenu').onclick=()=>{search.value='';muted=false;render();dlg.showModal()}
  $('toggleMuted').onclick=()=>{muted=!muted;render()}
  search.oninput=render
  $('clearLearning').onclick=()=>{
    if(!confirm('¿Reiniciar las sugerencias de este libro en este dispositivo? Se conservarán los movimientos y las plantillas. Solo se aprenderá de registros nuevos.'))return
    store({muted:[],excluded:get().entries.map(e=>e.id)})
    muted=false;render()
  }
  return {read,mute}
}
