import {$,input} from '../components/ui'
import {readPref,savePref} from '../components/format'

const links:Record<string,[string,string,string?]>={
  balance:['Balance','layout-dashboard'],moves:['Movimientos','arrow-right-left','activityBlock'],
  loans:['Deudas','hand-coins','loanHome'],bags:['Sobres','mail','budgetHome'],
  accounts:['Cuentas','wallet','accountBlock'],cards:['Tarjetas','credit-card','cardHome'],
  services:['Suscripciones','repeat','serviceHome'],goals:['Metas','target','savingHome'],
  calendar:['Calendario','calendar-days','calendarHome'],reports:['Gráficas','chart-column','reportsHome'],
  forecast:['Proyecciones','trending-up','forecastHome']
}
const groups:Record<string,string[]>={
  Dinero:['accountBlock','activityBlock','transfer','quickBlock'],
  Compromisos:['loanHome','cardHome','serviceHome'],
  Planificación:['budgetHome','savingHome','calendarHome'],
  Estadísticas:['reportsHome','insightsHome','healthHome','rpHome','worthHome','forecastHome'],
  Sistema:['gear','categories','people','manageTags','booksSettings','diagnosticHome','openJournal','exportHub','review','syncHub']
}
const extra:Record<string,string>={rpHome:'Informes, cierres y auditoría para IA',healthHome:'Endeudamiento y salud financiera',insightsHome:'Gastos hormiga, fugas y hábitos',categories:'Categorías',people:'Personas',manageTags:'Etiquetas',booksSettings:'Libros',review:'Importar JSON',transfer:'Transferencias',gear:'Configuración',openJournal:'Historial de cambios',exportHub:'Exportación y respaldos',syncHub:'Sincronización'}
const normal=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export function mountNav(route:(s:string)=>void,labels:Record<string,string>,mode:(id:string)=>string){
  const rail=$('destinations'),choices=$('navChoices'),more=$('moreNav')
  const defaults=['balance','moves','loans','bags']
  const saved=readPref('navOrder')?.split(',')??[]
  const order=saved.length===4&&new Set(saved).size===4&&saved.includes('balance')&&saved.every(k=>Object.hasOwn(links,k))?saved:defaults.slice()
  const go=(id:string)=>{
    if(id==='categories'||id==='people')$('nav').querySelectorAll('button')[id==='categories'?2:3]!.click()
    else if(id==='activityBlock')route('moves')
    else if(id==='loanHome')route('loans')
    else if(id==='budgetHome')route('bags')
    else if(id==='cardHome')route('cards')
    else if(id==='quickBlock')$('allTemplates').click()
    else if(id==='accountBlock')$('manage').click()
    else $(id).click()
  }
  function title(btn:HTMLElement,name:string){
    btn.setAttribute('aria-label',name);btn.title=name
  }
  title(more,'Más')
  more.onclick=()=>route('more')
  const nodes=new Map<string,HTMLElement>()
  for(const [id,[name,icon,block]] of Object.entries(links)){
    const btn=$(id+'Nav')||document.createElement('button')
    btn.id=id+'Nav'
    btn.innerHTML='<i data-lucide="'+icon+'"></i><span>'+name+'</span>'
    title(btn,name)
    btn.onclick=()=>block?go(block):route('balance')
    nodes.set(id,btn)
    rail.insertBefore(btn,more)
  }
  function collapse(value:boolean){
    document.documentElement.classList.toggle('compactNav',value)
    title($('railToggle'),value?'Expandir menú':'Contraer menú')
  }
  collapse(readPref('compactNav')==='yes')
  $('railToggle').onclick=()=>{
    const value=!document.documentElement.classList.contains('compactNav')
    collapse(value);savePref('compactNav',value?'yes':'no')
  }
  function menu(){
    choices.replaceChildren()
    for(const [id,btn] of nodes){
      const block=links[id]![2]
      btn.hidden=!order.includes(id)||!!block&&mode(block)!=='on'
    }
    order.forEach((id,i)=>{
      rail.insertBefore(nodes.get(id)!,more)
      const row=document.createElement('label'),select=document.createElement('select')
      row.textContent='Acceso '+(i+1)
      select.setAttribute('aria-label',row.textContent)
      for(const [key,[name,,block]] of Object.entries(links)){
        const on=!block||mode(block)==='on'
        if(key!==id&&!on&&!order.includes(key))continue
        const option=new Option(name+(on?'':' · oculto'),key)
        option.disabled=!on&&key!==id
        select.add(option)
      }
      select.value=id
      select.onchange=()=>{
        const j=order.indexOf(select.value)
        if(j>=0)order[j]=id
        else if(id==='balance'){select.value=id;return}
        order[i]=select.value
        savePref('navOrder',order.join(','));menu()
      }
      if(id==='balance')for(const opt of select.options)opt.disabled=!order.includes(opt.value)
      row.append(select);choices.append(row)
    })
    const hint=document.createElement('small')
    hint.textContent='Elige otro acceso para intercambiar posiciones. Balance permanece en el menú y Más siempre va al final. Los accesos ocultos se activan en Organizar Balance.'
    choices.append(hint)
  }
  function search(){
    const q=normal(input('searchTools').value.trim()),list=$('allLinks')
    list.replaceChildren()
    for(const [group,ids] of Object.entries(groups)){
      const section=document.createElement('section')
      const header=document.createElement('h3')
      header.textContent=group;section.append(header)
      for(const id of ids){
        const name=labels[id]||extra[id]!
        if(mode(id)==='off'||!normal(group+' '+name+(id==='loanHome'?' préstamos':'')+(id==='cardHome'?' crédito':'')+(id==='budgetHome'?' presupuesto':'')).includes(q))continue
        const btn=document.createElement('button')
        btn.textContent=name
        const arrow=document.createElement('span');arrow.textContent='›'
        btn.append(arrow);btn.onclick=()=>go(id)
        section.append(btn)
      }
      if(section.childElementCount>1)list.append(section)
    }
    if(!list.childElementCount)list.textContent='No se encontraron funciones.'
  }
  $('searchTools').oninput=search
  $('showDebts').onclick=()=>route('loans')
  $('showCredit').onclick=()=>route('cards')
  return ()=>{menu();search()}
}
