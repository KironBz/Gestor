import {checkLinks,type PlanLink} from './servicePlan'
import {today,validate,type Book} from './ledger'
export type Goal={name:string,target:number,saved:number}
export type Cycle={closedOn?:string,links?:PlanLink[],month:string,rounds:Goal[][]}
const key=(s:string)=>s.trim().toLowerCase()
const valid=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999
export const total=(goals:Goal[],field:'target'|'saved')=>goals.reduce((sum,g)=>sum+g[field],0)
export function validateRounds(b:Book){
  const seen=new Set<string>()
  for(const c of b.cycles??[]){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(c.month)||seen.has(c.month)||c.rounds.length!==4)throw Error('Revisa el mes y sus cuatro rondas.')
    if(c.closedOn!==undefined){
      const d=c.closedOn
      if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d||d.slice(0,7)<c.month)
        throw Error('Revisa la fecha de cierre del reparto.')
    }
    seen.add(c.month)
    checkLinks(c.links||[])
    for(const r of c.rounds){
      if(!r.length||r.some(x=>!x.name.trim()||x.name.length>60||!valid(x.target)||!x.target||!valid(x.saved)))throw Error('Cada destino necesita nombre y objetivo positivo.')
      if(new Set(r.map(x=>key(x.name))).size!==r.length)throw Error('Hay destinos repetidos.')
      if(!valid(total(r,'target'))||total(r,'saved')>total(r,'target'))throw Error('Lo reunido supera el total de la ronda. Reduce otra cantidad primero.')
    }
  }
}
const blank=(r:Goal[])=>r.map(g=>({...g,saved:0}))
export function cycle(b:Book,month:string):Cycle|undefined{
  const c=b.cycles?.find(x=>x.month===month)
  if(c)return structuredClone(c)
  const last=b.cycles?.filter(x=>x.month<month).sort((a,b)=>b.month.localeCompare(a.month))[0]
  if(last)return {month,links:last.links,rounds:Array.from({length:4},()=>blank(last.rounds[3]!))}
}
export function saveCycle(b:Book,c:Cycle){
  if(c.closedOn!==undefined||b.cycles?.some(x=>x.month===c.month&&x.closedOn))throw Error('Reabre el mes antes de editar el reparto.')
  return replaceCycle(b,c)
}
function replaceCycle(b:Book,c:Cycle){
  return validate({...b,revision:b.revision+1,cycles:[...(b.cycles??[]).filter(x=>x.month!==c.month),c]})
}
export function template(b:Book,month:string,from:number,goals:Goal[],scope:RoundScope="remaining"){
  const c=cycle(b,month)??{month,rounds:[]}
  if(!Number.isInteger(from)||from<0||from>3)throw Error('Selecciona una ronda válida.')
  const first=c.rounds.length&&scope!=='all'?from:0
  const end=c.rounds.length&&scope==='one'?from+1:4
  for(let i=first;i<end;i++){
    const old=c.rounds[i]??[]
    if(old.some(x=>x.saved&&!goals.some(g=>key(x.name)===key(g.name))))throw Error('Pon en cero los destinos con avances antes de quitarlos o renombrarlos.')
    c.rounds[i]=goals.map(g=>({...g,saved:old.find(x=>key(x.name)===key(g.name))?.saved??0}))
  }
  return saveCycle(b,c)
}
export function mark(b:Book,month:string,index:number,row:number,value:number){
  const c=cycle(b,month)!
  c.rounds[index]![row]!.saved=value
  return saveCycle(b,c)
}

export type RoundScope='one'|'remaining'|'all'

// Un traslado de marcas conserva el avance total, las metas y los movimientos.
export function redistribute(b:Book,m:string,index:number,from:number,to:number,cents:number){
  const c=cycle(b,m),round=c?.rounds[index],a=round?.[from],z=round?.[to]
  if(!c||!a||!z||a===z)throw Error('Elige dos destinos distintos en la misma ronda.')
  if(!valid(cents)||!cents||cents>a.saved)throw Error('No puedes mover más de lo reunido en el origen.')
  a.saved-=cents
  z.saved+=cents
  return saveCycle(b,c)
}

// Copiar el mes completo conserva las diferencias entre rondas, sin reutilizar abonos.
export function copyMonth(b:Book,source:string,m:string){
  const previous=b.cycles?.find(x=>x.month===source)
  if(!previous||source===m)throw Error('Elige otro mes guardado.')
  const current=cycle(b,m)
  if(current?.rounds.some(r=>total(r,'saved')>0))throw Error('Este mes ya tiene avances. Edita su plantilla para conservarlos.')
  const links=current?.links??[]
  const rounds=previous.rounds.map(blank)
  if(links.some(l=>!rounds.some(r=>r.some(g=>key(g.name)===key(l.destination)))))
    throw Error('La plantilla no incluye un destino vinculado a tus suscripciones. Revisa el vínculo primero.')
  return saveCycle(b,{month:m,rounds,links})
}

export function setClosed(b:Book,m:string,close:boolean,day=today()){
  const stored=b.cycles?.find(x=>x.month===m)
  if(!stored)throw Error('Guarda el reparto de este mes primero.')
  if(Boolean(stored.closedOn)===close)throw Error('El estado del mes ya cambió.')
  const c={...stored}
  if(close){
    if(m>day.slice(0,7))throw Error('No puedes cerrar un mes futuro.')
    c.closedOn=day
  }else delete c.closedOn
  return replaceCycle(b,c)
}

export function recap(c:Cycle){
  const rows=c.rounds.flat(),target=total(rows,'target'),saved=total(rows,'saved')
  const extra=rows.reduce((n,g)=>n+Math.max(0,g.saved-g.target),0)
  const complete=c.rounds.filter(r=>r.every(g=>g.saved>=g.target)).length
  return {target,saved,extra,complete,remaining:target-saved,missing:target-saved+extra}
}
