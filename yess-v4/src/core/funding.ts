import {balances,find,own,validate,type Book} from './ledger'
import {active,byPriority,level,report,recordChanges,type SavingGoal} from './goals'

export type Source={account:string,mode:'fixed'|'percent',value:number}
export function sources(g:SavingGoal):Source[]{
  return g.sources??(g.account?[{account:g.account,mode:'percent',value:10000}]:[])
}
export function checkSources(b:Book){
  const totals=new Map<string,number>()
  for(const g of b.goals??[]){
    if(g.sources&&(!Array.isArray(g.sources)||!g.sources.length||g.sources[0]?.account!==g.account||g.history?.length))throw Error('Revisa las fuentes de ahorro.')
    const seen=new Set<string>()
    for(const s of sources(g)){
      const a=find(b,s.account)
      if(a.type!=='account'||!own(a)||seen.has(s.account))throw Error('Usa cuentas propias sin repetir apartados.')
      seen.add(s.account)
      if(!['fixed','percent'].includes(s.mode)||!Number.isSafeInteger(s.value)||s.value<=0||s.value>(s.mode==='percent'?10000:999999999999))throw Error('Indica un monto positivo o un porcentaje de hasta 100 %.')
      if(active(g)){
        const n=(totals.get(a.id)??0)+(s.mode==='percent'?s.value:0)
        if(n>10000)throw Error('Las metas superan el 100 % de '+a.name+'.')
        totals.set(a.id,n)
      }
    }
  }
}
// Los porcentajes usan el saldo directo. Los importes fijos comparten el resto por prioridad.
export function pool(b:Book,id:string,balance=balances(b).balance[id]!){
  const available=Math.max(0,balance)
  let free=available,short=0
  const shares=new Map<string,number>()
  const rows=(b.goals??[]).filter(active).sort(byPriority).flatMap(g=>sources(g).filter(s=>s.account===id).map(s=>({g,s})))
  for(const {g,s} of rows)if(s.mode==='percent'){
    const n=Number(BigInt(available)*BigInt(s.value)/10000n)
    shares.set(g.id,n)
    free-=n
  }
  for(const {g,s} of rows)if(s.mode==='fixed'){
    const n=Math.min(free,s.value)
    shares.set(g.id,n)
    short+=s.value-n
    free-=n
  }
  return {free,short,shares,available}
}
export function ensureRoom(b:Book,next:Book){
  const bal=balances(next).balance
  for(const id of new Set(next.goals?.filter(active).flatMap(g=>sources(g).map(s=>s.account)))){
    if(pool(next,id,bal[id]!).short>pool(b,id,bal[id]!).short)throw Error('Saldo sin asignar insuficiente en '+find(next,id).name+'. Reduce la cantidad o el porcentaje.')
  }
}
export function fundingHistory(b:Book,g:SavingGoal){
  const ids=sources(g).map(s=>s.account)
  const amounts=new Map(ids.map(id=>[id,find(b,id).initial??0]))
  const current=()=>ids.reduce((n,id)=>n+(pool(b,id,amounts.get(id)!).shares.get(g.id)??0),0)
  const opening=current()
  let saved=opening
  const events=[]
  for(const e of b.entries.filter(e=>amounts.has(e.account)||e.to&&amounts.has(e.to)).sort((a,z)=>(a.date+(a.time??'')).localeCompare(z.date+(z.time??'')))){
    if(amounts.has(e.account))amounts.set(e.account,amounts.get(e.account)!+(e.kind==='Ingreso'?e.cents:-e.cents-(e.terms?.fee??0)))
    if(e.to&&amounts.has(e.to))amounts.set(e.to,amounts.get(e.to)!+e.cents)
    const n=current()
    if(n!==saved)events.push({date:e.date,cents:n-saved,note:e.title||e.note||e.category})
    saved=n
  }
  return {opening,events}
}
export function losses(b:Book,next:Book){
  if(!b.goals?.some(g=>active(g)&&g.account)||b.entries===next.entries&&b.items===next.items)return []
  const before=balances(b).balance,after=balances(next).balance
  return b.goals.filter(g=>active(g)&&g.account&&next.goals?.some(x=>x.id===g.id&&active(x))).flatMap(g=>{
    const loss=sources(g).reduce((n,s)=>{
      const id=s.account
      return n+(pool(b,id,before[id]!).shares.get(g.id)??0)-(pool(b,id,after[id]!).shares.get(g.id)??0)
    },0)
    return loss>0?[{name:g.name,loss}]:[]
  })
}

export function distributeSavings(b:Book,id:string,cents:number,first:boolean){
  const a=find(b,id)
  if(!own(a)||a.type!=='account'||!Number.isSafeInteger(cents)||cents<=0||cents>pool(b,id).free)throw Error('Revisa el monto sin asignar.')
  const candidates=(b.goals??[]).filter(active).sort(byPriority).filter(g=>!g.history?.length&&
    !sources(g).some(s=>s.account===id&&s.mode==='percent')&&(g.account||!g.destination))
    .map(g=>({g,cap:report(b,g).missing,weight:{Alta:3,Media:2,Baja:1}[level(g)],amount:0}))
  let left=cents
  while(left){
    const open=candidates.filter(r=>r.cap>r.amount)
    if(!open.length)break
    const sum=open.reduce((n,r)=>n+r.weight,0),budget=left
    for(const r of open){
      const add=Math.min(left,r.cap-r.amount,first?left:Math.max(1,Math.floor(budget*r.weight/sum)))
      r.amount+=add
      left-=add
    }
  }
  const lines=candidates.filter(r=>r.amount)
  if(!lines.length)throw Error('No hay metas compatibles con saldo pendiente. Revisa sus fuentes.')
  const goals=b.goals!.map(g=>{
    const n=lines.find(r=>r.g===g)?.amount
    if(!n)return g
    const list=sources(g).map(s=>({...s}))
    const match=list.find(s=>s.account===id)
    if(match)match.value+=n
    else list.push({account:id,mode:'fixed',value:n})
    return recordChanges(b,g,{...g,account:list[0]!.account,sources:list})
  })
  const next=validate({...b,goals,revision:b.revision+1})
  ensureRoom(b,next)
  return {next,lines,left}
}
