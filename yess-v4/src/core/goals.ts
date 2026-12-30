import {checkSources,ensureRoom,fundingHistory,type Source} from './funding'
import {find,own,today,validate,type Book} from './ledger'
import {linkedIds,purchase,type Acquisition} from './acquisitions'
import {shift} from './budgets'

export const types=['Compra','Ahorro','Fondo de emergencia','Liquidar deuda','Servicio','Personalizada'] as const
export type Contribution={date:string,cents:number,note:string}
export type SavingGoal={
  id:string,name:string,target:number,priority:number,completed:boolean,archived:boolean,
  active?:boolean,type?:typeof types[number],due?:string,note?:string,account?:string,
  createdOn?:string,startedOn?:string,finishedOn?:string,buyAt?:number,
  changes?:{date:string,text:string}[],
  purpose?:string,collection?:string,shop?:string,url?:string,emoji?:string,color?:string,
  level?:'Alta'|'Media'|'Baja',tagIds?:string[],prices?:{date:string,cents:number}[],discarded?:boolean,
  sources?:Source[],acquisition?:Acquisition,
  destination?:string,since?:string,history?:Contribution[],final?:number
}
export const active=(g:SavingGoal)=>!!g.active&&!g.archived&&!g.completed
const validDate=(d:string)=>/^\d{4}-\d\d-\d\d$/.test(d)&&isFinite(Date.parse(d))&&shift(d,0)===d
const valid=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999
const norm=(s:string)=>s.trim().toLowerCase()
export function validateGoals(b:Book){
  checkSources(b)
  const linked=new Set<string>()
  const goals=b.goals??[],ids=new Set<string>(),rows=new Set<string>()
  if(goals.filter(active).length>5)throw Error('Ya tienes cinco metas activas. Devuelve una a Deseos o archívala.')
  for(const g of goals){
    if(!g.id||ids.has(g.id)||!g.name.trim()||!valid(g.target)||!valid(g.priority))throw Error('Revisa nombre, identificador, precio y prioridad de la meta.')
    ids.add(g.id)
    for(const d of [g.createdOn,g.startedOn,g.finishedOn])if(d!==undefined&&(typeof d!=='string'||!validDate(d)))throw Error('Fecha de seguimiento inválida.')
    if(g.buyAt!==undefined&&(!valid(g.buyAt)||!g.buyAt))throw Error('Revisa el precio objetivo.')
    if(g.changes!==undefined&&(!Array.isArray(g.changes)||g.changes.some(x=>!x||typeof x.date!=='string'||!validDate(x.date)||typeof x.text!=='string'||!x.text.trim()||x.text.length>2000)))throw Error('Historial de meta inválido.')
    for(const [field,max] of [['purpose',160],['collection',50],['shop',90],['emoji',16],['url',2048]] as const){
      const v=g[field]
      if(v!==undefined&&(typeof v!=='string'||v.length>max))throw Error('Revisa los detalles del deseo.')
    }
    if(g.url!==undefined&&(!URL.canParse(g.url)||!['https:','http:'].includes(new URL(g.url).protocol)))throw Error('Usa un enlace que empiece con https:// o http://.')
    if(g.color!==undefined&&(typeof g.color!=='string'||!/^#[0-9a-f]{6}$/i.test(g.color))||
       g.level!==undefined&&!['Alta','Media','Baja'].includes(g.level)||
       g.discarded!==undefined&&(typeof g.discarded!=='boolean'||g.discarded&&!g.archived))throw Error('Revisa el color, prioridad o estado del deseo.')
    if(g.tagIds!==undefined&&(!Array.isArray(g.tagIds)||g.tagIds.length>2||new Set(g.tagIds).size!==g.tagIds.length||
      g.tagIds.some(id=>!b.tags?.some(t=>t.id===id))))throw Error('Elige hasta dos etiquetas distintas.')
    if(g.prices!==undefined&&(!Array.isArray(g.prices)||g.prices.some(p=>!p||typeof p.date!=='string'||!validDate(p.date)||!valid(p.cents)||!p.cents)))throw Error('Revisa el historial de precios.')
    if(g.acquisition){
      if(g.active||g.archived||g.completed||g.type&&g.type!=='Compra')throw Error('Estado incompatible con la adquisición.')
      purchase(b,g.acquisition)
      for(const id of linkedIds(g.acquisition))if(id){
        if(linked.has(id))throw Error('Ese movimiento ya está vinculado a otra meta.')
        linked.add(id)
      }
    }
    if(g.active&&(!g.target||g.completed||g.archived))throw Error('Necesitas un importe positivo para activar una meta pendiente.')
    if(g.due&&!validDate(g.due))throw Error('Fecha deseada inválida.')
    if(g.final!==undefined&&!valid(g.final))throw Error('Cierre de meta inválido.')
    if(g.account){
      const a=find(b,g.account)
      if(a.type!=='account'||!own(a))throw Error('Elige una cuenta o subcuenta propia.')

    }
    if(g.destination){
      if(!g.since||!validDate(g.since+'-01'))throw Error('Indica desde qué mes contar el reparto.')
      const key=norm(g.destination)
      if(active(g)&&rows.has(key))throw Error('Ese destino del reparto ya está vinculado a una meta activa.')
      if(active(g))rows.add(key)
    }
    for(const h of g.history??[])if(!validDate(h.date)||!valid(Math.abs(h.cents))||!h.cents)throw Error('Aportación inválida.')
  }
}
export function recordChanges(b:Book,prev:SavingGoal|undefined,g:SavingGoal){
  if(!prev&&g.acquisition)return g
  const date=today(),changes=[...prev?.changes??[]]
  const log=(text:string)=>changes.push({date,text:text.slice(0,2000)})
  const funding=(x:SavingGoal)=>x.sources?.map(s=>(b.items.find(a=>a.id===s.account)?.name??s.account)+' '+(s.mode==='percent'?(s.value/100)+' %':'$'+(s.value/100).toFixed(2))).join(', ')||
    (x.account?b.items.find(a=>a.id===x.account)?.name:'Manual')
  if(prev?.due!==g.due)log('Fecha deseada · '+(g.due??'Sin fecha'))
  if(prev?.note!==g.note&&(prev?.note||g.note))log(g.note?'Nota · '+g.note:'Nota eliminada')
  if(prev?.buyAt!==g.buyAt)log('Precio objetivo · '+(g.buyAt?'$'+(g.buyAt/100).toFixed(2):'Sin objetivo'))
  if(prev?.account!==g.account||JSON.stringify(prev?.sources)!==JSON.stringify(g.sources))log('Seguimiento · '+funding(g))
  if(prev?.destination!==g.destination||prev?.since!==g.since)log('Reparto · '+(g.destination?g.destination+' desde '+g.since:'Sin vínculo'))
  return {...g,...(!prev?{createdOn:date}:{}),
    ...(!g.startedOn&&active(g)&&(!prev||!active(prev))?{startedOn:date}:{}),
    ...(g.completed&&!prev?.completed?{finishedOn:date}:!g.completed&&g.finishedOn?{finishedOn:undefined}:{}),
    ...(changes.length?{changes}:{})}
}
export function saveGoal(b:Book,g:SavingGoal){
  const prev=b.goals?.find(x=>x.id===g.id)
  g=recordChanges(b,prev,g)
  if(!g.acquisition&&(g.type??'Compra')==='Compra'&&prev?.target!==g.target){
    const prices=[...g.prices??[]]
    if(g.target)prices.push({date:today(),cents:g.target})
    if(prices.length)g={...g,prices}
  }
  const goals=[...(b.goals??[]).filter(x=>x.id!==g.id),g]
  const next=validate({...b,goals,revision:b.revision+1})
  if(active(g)&&g.account)ensureRoom(b,next)
  return next
}
export function report(b:Book,g:SavingGoal,d=today()){
  const rounds:Contribution[]=[]
  if(g.destination)for(const c of b.cycles??[]){
    if(c.month<g.since!||c.month>d.slice(0,7))continue
    c.rounds.forEach((r,i)=>{
      const row=r.find(x=>norm(x.name)===norm(g.destination!))
      if(row?.saved)rounds.push({date:c.month+'-'+String(i*7+1).padStart(2,'0'),cents:row.saved,note:c.month+' · Ronda '+(i+1)})
    })
  }
  const sum=(events:Contribution[])=>events.reduce((n,x)=>n+x.cents,0)
  const events:Contribution[]=[]
  const funding=g.sources?fundingHistory(b,g):undefined
  if(funding)events.push(...funding.events)
  else if(g.account){
    for(const e of b.entries){
      if(e.account!==g.account&&e.to!==g.account)continue
      events.push({date:e.date,cents:e.to===g.account||e.kind==='Ingreso'?e.cents:-e.cents,note:e.title||e.category})
    }
  }else events.push(...g.history??[],...rounds)
  events.sort((a,b)=>b.date.localeCompare(a.date))
  const opening=funding?funding.opening:g.account?find(b,g.account).initial??0:0
  const saved=g.final??(opening+sum(events))
  const missing=Math.max(0,g.target-saved)
  const recent=events.filter(x=>x.date<=d&&x.date>shift(d,-28))
  const net=sum(recent)
  const days=net>0&&new Set(recent.map(x=>x.date)).size>=2?Math.ceil(missing*28/net):0
  const estimate=days>0&&days<=36500?shift(d,days):undefined
  return {saved,missing,events,opening,marked:sum(rounds),estimate}
}
export function contribute(b:Book,g:SavingGoal,h:Contribution){
  if(!active(g)||g.account||h.date>today())throw Error('Revisa la meta y la fecha de aportación.')
  if((g.history??[]).reduce((n,x)=>n+x.cents,0)+h.cents<0)throw Error('El retiro supera las aportaciones manuales. Ajusta las marcas desde Mi reparto.')
  return saveGoal(b,{...g,history:[...g.history??[],h]})
}

export const level=(g:SavingGoal)=>g.level??'Media'
export function byPriority(a:SavingGoal,b:SavingGoal){
  const ranks={Alta:0,Media:1,Baja:2}
  return ranks[level(a)]-ranks[level(b)]||a.priority-b.priority||a.name.localeCompare(b.name)
}
export function reorder(b:Book,from:string,to:string){
  const g=b.goals?.find(x=>x.id===from)
  if(!g||g.completed||g.archived||g.acquisition)throw Error('Elige una meta o deseo.')
  const group=b.goals!.filter(x=>!x.completed&&!x.archived&&!x.acquisition&&active(x)===active(g)&&level(x)===level(g)).sort(byPriority)
  const i=group.indexOf(g),j=group.findIndex(x=>x.id===to)
  if(j<0)throw Error('Arrastra dentro del mismo nivel. Para cambiar de nivel usa Editar.')
  group.splice(i,1)
  group.splice(j,0,g)
  const ranks=new Map(group.map((x,k)=>[x,k+1]))
  return validate({...b,revision:b.revision+1,goals:b.goals!.map(x=>ranks.has(x)?{...x,priority:ranks.get(x)!}:x)})
}
