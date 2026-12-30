import {$,input,pesos,safe} from '../components/ui'
import {dateLabel as fmt} from '../components/format'
import {today,type Book} from '../core/ledger'
import {policy} from '../core/loans'
import {chain,month,status,income,type Service} from '../core/subscriptions'
import {cancellationDays,currentNotices,insights,pendingDates} from '../core/serviceInsights'
import {shift} from '../core/budgets'
import {logos} from './serviceLogos'
import './serviceInsights.css'

const normalize=(s:string)=>s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'')
export function badge(s:Pick<Service,'name'|'logo'|'color'|'emoji'>){
  const key=normalize(s.name)
  const brand=!s.logo||s.logo==='auto'?logos.find(x=>[x[1],...x[3].split(',')].some(alias=>!!alias&&normalize(alias)===key))||
    [...logos].sort((a,b)=>b[1].length-a[1].length).find(x=>key.startsWith(normalize(x[1]))):
    logos.find(x=>x[0]===s.logo)
  const initials=s.name.trim().split(/\s+/).slice(0,2).map(x=>Array.from(x)[0]).join('').toUpperCase()||'YS'
  const body=brand?brand[4]?'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="'+brand[4]+'"/></svg>':safe(brand[1]):
    s.logo==='initials'?safe(initials):safe(s.emoji||initials)
  return '<span aria-hidden="true" class="serviceBadge'+(brand&&!brand[4]?' wordmark':'')+'" style="background:'+(brand?'#'+brand[2]:s.color||'#3864ae')+';color:'+(brand?.[0]==='meli'?'#22265c':'white')+'">'+body+'</span>'
}
export function preferences(s?:Service){
  const box=document.createElement('details')
  box.id='servicePreferences'
  box.innerHTML='<summary>Icono y recordatorios</summary><div id="brandSample"></div><label>Identidad visual<select id="serviceLogo"><option value="auto">Detectar por nombre</option><option value="emoji">Emoji</option><option value="initials">Iniciales</option></select></label>'+
    '<label>Días antes del cobro, promoción o fin de prueba<input id="noticeDays" type="number" min="0" max="30"></label>'+
    '<label>Avisos de cancelación, en días<input id="cancelDays" placeholder="7, 3, 0"></label><p class="help">Separa con comas. 0 significa el mismo día. Deja vacío para desactivar cada tipo de aviso. Los avisos aparecen al abrir YESS.</p>'
  $('svcMore').before(box)
  const logo=$<HTMLSelectElement>('serviceLogo')
  for(const [slug,name] of logos)logo.add(new Option(name,slug))
  logo.value=s?.logo||(s?.emoji?'emoji':'auto')
  input('noticeDays').value=s?.noticeDays===-1?'':String(s?.noticeDays??3)
  input('cancelDays').value=(s?.cancelDays??cancellationDays).join(', ')
  const preview=()=>{
    const name=input('svcName').value
    $('brandSample').innerHTML=badge({name,logo:logo.value,emoji:input('svcEmoji').value,color:input('svcColor').value})+safe(name||'Tu servicio')
  }
  for(const id of ['svcName','serviceLogo','svcEmoji','svcColor'])$(id).addEventListener('input',preview)
  box.ontoggle=preview
  preview()
}
export function readPreferences(){
  const days=input('cancelDays').value.trim(),lead=input('noticeDays')
  if(lead.validity.badInput||days&&!/^\d+(\s*,\s*\d+)*$/.test(days))throw Error('Usa días enteros separados por comas.')
  return {logo:input('serviceLogo').value,noticeDays:lead.value===''?-1:Number(lead.value),
    cancelDays:days?[...new Set(days.split(',').map(Number))].sort((a,b)=>b-a):[]}
}
type Open=(m:string,id:string)=>void
export function alerts(b:Book,open:Open){
  const notices=currentNotices(b,today())
  for(const id of ['balanceNotices','svcNotices']){
    const area=$(id)
    area.hidden=!notices.length
    area.replaceChildren()
    if(!notices.length)continue
    const rows=id==='balanceNotices'?notices.slice(0,1):notices.filter(x=>x.label!=='Próximo cobro')
    area.hidden=!rows.length
    for(const item of rows){
      const btn=document.createElement('button')
      const days=Math.round((Date.parse(item.due)-Date.parse(today()))/86400000)
      btn.textContent=item.label+' · '+item.service.name+' · '+(days===0?'Hoy':days===1?'Mañana':'En '+days+' días')+(id==='balanceNotices'&&rows.length<notices.length?' · +'+(notices.length-1):'')+' ›'
      btn.onclick=()=>open(month(item.due),item.service.id)
      area.append(btn)
    }
  }
}
const row=(label:string,text:string)=>'<div class="insightLine"><span>'+safe(label)+'</span><strong>'+safe(text)+'</strong></div>'
export function analysis(b:Book,m:string){
  const now=today(),{summary,registered,prior}=insights(b,m,now)
  const annual=summary.reduce((sum,x)=>sum+x.annual,0)
  const limit=policy(b).limit
  const ratio=(v:number)=>document.documentElement.dataset.amounts==='hidden'?'••••':limit?(100*v/limit).toFixed(1)+' %':'Sin límite'
  const area=$('svcAnalysis')
  area.innerHTML='<summary>Análisis rápido</summary>'+
    row('Mensual equivalente',pesos(Math.round(annual/12)))+row('Anual equivalente',pesos(annual))+
    row('Registrado hasta hoy',pesos(registered))+(prior?row('Antes de YESS · estimado',pesos(prior))+'<em>Periodos anteriores al primer cobro configurado, al precio inicial.</em>':'')+
    '<h4>¿Qué pasa si cancelo?</h4><p class="help">Marca servicios para simular su baja. El equivalente mantiene la tarifa del mes seleccionado. El cálculo a 365 días considera las renovaciones previstas desde mañana.</p><div id="cancelChoices"></div><div id="cancelImpact" aria-live="polite"></div>'
  const checks=summary.map(x=>{
    const label=document.createElement('label'),check=document.createElement('input')
    label.className='cancelChoice'
    check.type='checkbox'
    label.append(check,x.s.name+' · '+pesos(Math.round(x.annual/12))+'/mes')
    $('cancelChoices').append(label)
    return check
  })
  const refresh=()=>{
    const kept=summary.filter((_,i)=>!checks[i]!.checked)
    const monthly=Math.round(kept.reduce((sum,x)=>sum+x.annual,0)/12)
    const weighted=Math.round(kept.reduce((sum,x)=>sum+x.personal,0)/12)
    const saved=summary.filter((_,i)=>checks[i]!.checked).reduce((sum,x)=>sum+x.future,0)
    $('cancelImpact').innerHTML=row('Al mes',pesos(monthly))+row('Por ronda',pesos(Math.ceil(monthly/4)))+row('Al año',pesos(kept.reduce((sum,x)=>sum+x.annual,0)))+
      row('De tu límite de '+pesos(limit),ratio(weighted))+row('Margen antes de otras deudas',pesos(limit-weighted))+
      row('Liberarías al mes',pesos(Math.round(annual/12)-monthly))+row('Cobros evitados en 365 días',pesos(saved))+
      '<em>Importes brutos. Para el límite se pondera la parte ajena en tarjeta. Tus servicios siguen activos.</em>'
  }
  $('cancelChoices').onchange=refresh
  refresh()
}
export function upcoming(b:Book,open:Open){
  const list=$('svcUpcoming'),now=today()
  const future=pendingDates(b,now,shift(now,366)).filter(x=>!income(x.s))
  const next=new Map<string,typeof future[number]>()
  for(const x of future)if(!next.has(chain(x.s)))next.set(chain(x.s),x)
  list.replaceChildren()
  for(const {s,date,cents} of [...next.values()].filter((x,i)=>i<3||x.date<=shift(now,x.s.noticeDays??3))){
    const btn=document.createElement('button')
    if((s.noticeDays??3)>=0&&date<=shift(now,s.noticeDays??3))btn.className='dueSoon'
    const when=date===now?'Hoy':date===shift(now,1)?'Mañana':fmt(date)
    btn.innerHTML=badge(s)+'<span>'+safe(s.name)+'<em>'+(btn.className==='dueSoon'?'Aviso · ':'')+when+'</em></span><strong>'+pesos(cents)+'</strong>'
    btn.onclick=()=>open(month(date),s.id)
    list.append(btn)
  }
  if(!list.children.length)list.textContent='Sin cobros previstos en los próximos 12 meses.'
  return next
}
export function arrange(b:Book,m:string,open:Open){
  const list=$('serviceList'),next=upcoming(b,open)
  analysis(b,m)
  const groups=new Map<string,HTMLElement[]>()
  for(const el of list.querySelectorAll<HTMLElement>('[data-service]')){
    const s=b.subscriptions!.find(x=>x.id===el.dataset.service)!
    const id=chain(s)
    groups.set(id,[...groups.get(id)||[],el])
  }
  for(const [id,els] of groups){
    const first=els[0]!,s=b.subscriptions!.find(x=>x.id===first.dataset.service)!
    const tile=document.createElement('details')
    tile.className='svcTile'
    tile.open=groups.size===1
    const date=next.get(id),shared=s.sharing||s.person
    const title=document.createElement('summary')
    const amount=first.querySelectorAll('strong')[1]?.textContent||''
    title.innerHTML=badge(s)+'<span class="svcCaption"><span class="svcName">'+safe(s.name)+'</span><small>'+safe(status(s,today()))+(shared?' · Compartida':'')+'</small></span><strong>'+safe(amount)+'</strong><span class="svcDue">'+
      (date?'Próx. '+fmt(date.date):income(s)?'Ingreso recurrente':'Sin próximo cobro')+'</span>'
    tile.append(title)
    first.before(tile)
    tile.append(...els)
  }
}
