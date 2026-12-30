import {balances,find,path,type Book,type Entry,type Item} from './ledger'
export function owners(b:Book,e:Entry){
  return [e.account,e.to].flatMap(id=>id&&find(b,id).owner?[find(b,id).owner!]:[])
}
export function matchesOwner(b:Book,e:Entry,filter:string){
  if(!filter)return true
  const ids=owners(b,e)
  if(filter==='own')return !ids.length
  return filter==='other'?!!ids.length:ids.includes(filter.slice(2))
}
export function compatible(from:Item,to:Item){
  if(from.id===to.id)return false
  if(from.card)return to.nature!=='Crédito'&&!to.card
  if(from.owner&&to.nature==='Crédito'||to.owner&&from.nature==='Crédito')return false
  return !to.card||from.nature!=='Crédito'
}
export function custodyWarnings(b:Book,next:Book,format:(n:number)=>string,e?:Entry){
  const warnings:string[]=[]
  if(e?.to){
    const from=find(next,e.account),to=find(next,e.to)
    if(from.owner!==to.owner){
      const label=(a:Item)=>a.owner?find(next,a.owner).name:'Yo'
      warnings.push('Cambio de propietario · '+label(from)+' → '+label(to)+' · '+format(e.cents)+
        '\n'+path(next,from)+' → '+path(next,to)+'\nEsta transferencia no crea un préstamo.')
    }
  }
  const before=balances(b).balance,after=balances(next).balance
  for(const a of next.items){
    if(!a.owner||a.type!=='account')continue
    const n=after[a.id]!
    if(n<0&&n<(before[a.id]??0))warnings.push('Saldo ajeno negativo · '+path(next,a)+'\n'+format(before[a.id]??0)+' → '+format(n))
  }
  return warnings
}
