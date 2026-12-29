import {balances,type Book,type Entry,type Item,type Kind} from './ledger'

// El saldo directo excluye los apartados del mismo grupo. Al editar se sustituye
// el movimiento anterior, aunque cambie de cuenta o de sentido.
export function previewBalances(book:Book,kind:Kind,cents:number,editing?:Entry,total?:number){
  const current=balances(book).balance, balance={...current}
  if(editing){
    balance[editing.account]=balance[editing.account]!+(editing.kind==='Ingreso'?-editing.cents:editing.cents+(editing.terms?.fee??0))
    if(editing.to)balance[editing.to]=balance[editing.to]!-editing.cents
  }
  return (a:Item,destination:boolean)=>{
    const raw=balance[a.id]!
    const available=(n:number)=>a.card?a.card.limit+Math.min(0,n):n
    const delta=destination||kind==='Ingreso'?cents:-(a.card&&kind==='Gasto'?total??cents:cents)
    return {now:available(current[a.id]!),after:cents?available(raw+delta):undefined}
  }
}

export function frequentRoots(b:Book,roots:Item[],category:boolean,kind?:Kind){
  const map=new Map(b.items.map(a=>[a.id,a.parent??a.id]))
  const hits=new Map<string,number>()
  for(const e of b.entries){
    if(e.adjustment||kind&&kind!==e.kind||e.loan?.opening?.purchase)continue
    const ids=category?e.parts?e.parts.map(p=>p.category):e.loan||e.to?[]:[e.category]:[e.account,e.to]
    for(const id of new Set(ids.map(x=>x&&map.get(x))))if(id)hits.set(id,(hits.get(id)??0)+1)
  }
  return roots.filter(a=>(hits.get(a.id)??0)>=2).sort((a,c)=>hits.get(c.id)!-hits.get(a.id)!).slice(0,4)
}
