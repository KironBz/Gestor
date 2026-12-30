import {find,own,today,validate,type Book} from './ledger'
import {purchase,type Acquisition} from './acquisitions'
import {shift} from './budgets'

export const types=['Compra','Ahorro','Fondo de emergencia'] as const
export type Contribution={date:string,cents:number,note:string}
export type SavingGoal={
  id:string,name:string,target:number,priority:number,completed:boolean,archived:boolean,
  active?:boolean,type?:typeof types[number],due?:string,note?:string,account?:string,
  acquisition?:Acquisition,
  destination?:string,since?:string,history?:Contribution[],final?:number
}
export const active=(g:SavingGoal)=>!!g.active&&!g.archived&&!g.completed
const validDate=(d:string)=>/^\d{4}-\d\d-\d\d$/.test(d)&&isFinite(Date.parse(d))&&shift(d,0)===d
const valid=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999
const norm=(s:string)=>s.trim().toLowerCase()
export function validateGoals(b:Book){
  const linked=new Set<string>()
  const goals=b.goals??[],ids=new Set<string>(),accounts=new Set<string>(),rows=new Set<string>()
  if(goals.filter(active).length>5)throw Error('Ya tienes cinco metas activas. Devuelve una a Deseos o archívala.')
  for(const g of goals){
    if(!g.id||ids.has(g.id)||!g.name.trim()||!valid(g.target)||!valid(g.priority))throw Error('Revisa nombre, identificador, precio y prioridad de la meta.')
    ids.add(g.id)
    if(g.acquisition){
      if(g.active||g.archived||g.completed||g.type&&g.type!=='Compra')throw Error('Estado incompatible con la adquisición.')
      purchase(b,g.acquisition)
      for(const id of [g.acquisition.source,g.acquisition.expense])if(id){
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
      if(active(g)&&accounts.has(a.id))throw Error('El saldo ya está vinculado a otra meta activa.')
      if(active(g))accounts.add(a.id)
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
export function saveGoal(b:Book,g:SavingGoal){
  const goals=[...(b.goals??[]).filter(x=>x.id!==g.id),g]
  return validate({...b,goals,revision:b.revision+1})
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
  if(g.account){
    for(const e of b.entries){
      if(e.account!==g.account&&e.to!==g.account)continue
      events.push({date:e.date,cents:e.to===g.account||e.kind==='Ingreso'?e.cents:-e.cents,note:e.title||e.category})
    }
  }else events.push(...g.history??[],...rounds)
  events.sort((a,b)=>b.date.localeCompare(a.date))
  const opening=g.account?find(b,g.account).initial??0:0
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
