import {checkLinks,type PlanLink} from './servicePlan'
import {validate,type Book} from './ledger'
export type Goal={name:string,target:number,saved:number}
export type Cycle={links?:PlanLink[],month:string,rounds:Goal[][]}
const key=(s:string)=>s.trim().toLowerCase()
const valid=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999
export const total=(goals:Goal[],field:'target'|'saved')=>goals.reduce((sum,g)=>sum+g[field],0)
export function validateRounds(b:Book){
  const seen=new Set<string>()
  for(const c of b.cycles??[]){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(c.month)||seen.has(c.month)||c.rounds.length!==4)throw Error('Revisa el mes y sus cuatro rondas.')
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
  return validate({...b,revision:b.revision+1,cycles:[...(b.cycles??[]).filter(x=>x.month!==c.month),c]})
}
export function template(b:Book,month:string,from:number,goals:Goal[]){
  const c=cycle(b,month)??{month,rounds:[]}
  for(let i=c.rounds.length?from:0;i<4;i++){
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
