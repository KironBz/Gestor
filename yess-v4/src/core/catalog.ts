import {balances,find,validate,type Book,type Entry,type Item} from './ledger'
import {progress,owed} from './loans'
import {weightFor} from './thirdParty'

function links(e:Entry){
  const ids=new Set([e.account,e.to,e.person])
  if(!e.loan&&!e.to&&!e.parts)ids.add(e.category)
  for(const p of e.parts??[]){ids.add(p.category);ids.add(p.person)}
  return ids
}
export function ordered(b:Book,items:Item[]){
  if(b.catalogOrder==='manual')return items
  if(b.catalogOrder==='name')return [...items].sort((x,y)=>x.name.localeCompare(y.name,'es',{numeric:true}))
  const counts=new Map<string,number>(),byId=new Map(b.items.map(x=>[x.id,x]))
  for(const e of b.entries){
    if(e.adjustment||e.loan?.opening?.purchase)continue
    const ids=links(e)
    for(const id of ids){
      const a=id&&byId.get(id)
      if(a&&a.parent)ids.add(a.parent)
      if(a&&a.owner)ids.add(a.owner)
    }
    for(const id of ids)if(id)counts.set(id,(counts.get(id)??0)+1)
  }
  return [...items].sort((a,c)=>(b.catalogOrder==='usage'?0:Number(!!c.favorite)-Number(!!a.favorite))||
    (counts.get(c.id)??0)-(counts.get(a.id)??0))
}
export function hiddenMovements(b:Book){
  const hidden=new Set(b.items.filter(a=>a.archived&&a.hideHistory).map(a=>a.id))
  for(const a of b.items)if(a.owner&&hidden.has(a.owner)||a.parent&&hidden.has(a.parent))hidden.add(a.id)
  return (e:Entry)=>[...links(e)].some(id=>id&&hidden.has(id))
}
export function archiveItem(b:Book,a:Item,hide=false){
  if(a.parent&&find(b,a.parent).archived)throw Error('Restaura primero el grupo principal.')
  const items=b.items.map(x=>{
    if(x.id===a.id)return {...x,archived:!a.archived,hideHistory:!a.archived&&hide,archivedBy:undefined}
    if(x.parent===a.id&&!a.archived&&!x.archived)return {...x,archived:true,archivedBy:a.id,hideHistory:hide}
    if(a.archived&&x.archivedBy===a.id)return {...x,archived:false,archivedBy:undefined,hideHistory:false}
    return x
  })
  return validate({...b,items,revision:b.revision+1})
}
export function profile(b:Book,a:Item){
  const {balance}=balances(b)
  const held=b.items.filter(x=>x.owner===a.id).reduce((n,x)=>n+balance[x.id]!,0)
  let receivable=0,debt=0,lent=0,recovered=0,forgiven=0
  const loans=[]
  for(const e of b.entries)if(e.person===a.id&&e.loan?.opening){
    const s=progress(b,e)
    if(owed(s.loan))debt+=s.remaining
    else{
      receivable+=s.remaining
      lent+=e.cents+s.added
      recovered+=s.paid-s.waived
      forgiven+=s.waived
    }
    loans.push({title:e.title||s.loan.type,date:e.date,left:s.remaining,owed:owed(s.loan)})
  }
  return {held,receivable,debt,lent,recovered,forgiven,loans,weight:weightFor(b,a.id)}
}

// Los destinos nuevos heredan la configuración del primer elemento.
export function merge(b:Book,source:string[],target:string,name?:string){
  const first=find(b,source[0]!)
  const dest=name===undefined?find(b,target):{...first,id:target,name:name.trim()}
  if(name!==undefined&&b.items.some(a=>a.id===target))throw Error('Identificador en uso.')
  const ids=new Set(source)
  if(ids.has(target)||!ids.size||name!==undefined&&ids.size<2)throw Error('Selecciona dos elementos distintos.')
  const group=[dest,...source.map(id=>find(b,id))]
  if(group.some(a=>a.archived||a.type!==dest.type||a.parent!==dest.parent))throw Error('Elige elementos activos del mismo grupo.')
  const next=structuredClone(b)
  const map=(id:string)=>ids.has(id)?target:id
  if(dest.type==='account'){
    if(group.some(a=>a.card||a.nature==='Crédito'||a.owner!==dest.owner||!!a.reserved!==!!dest.reserved||a.envelope!==dest.envelope))
      throw Error('Solo se combinan cuentas sin crédito del mismo dueño, reserva y sobre.')
    const involved=new Set([...ids,target])
    if(b.entries.some(e=>e.to&&involved.has(e.account)&&involved.has(e.to)))throw Error('Hay transferencias entre estas cuentas. Fusión bloqueada para conservar su historial.')
    if(b.checks?.some(c=>involved.has(c.account))||b.goals?.some(g=>g.account&&involved.has(g.account)||g.sources?.some(s=>involved.has(s.account)))||b.budget?.plans.some(p=>p.accounts.some(id=>involved.has(id))))
      throw Error('Hay conciliaciones, metas o presupuestos vinculados. Conserva estas cuentas por separado.')
    next.primary=map(next.primary)
  }
  for(const t of next.templates??[]){
    t.account=map(t.account)
    if(t.to)t.to=map(t.to);else t.category=map(t.category)
    if(t.person)t.person=map(t.person)
  }
  const result={...dest,favorite:group.some(a=>a.favorite)}
  if(dest.type==='account')result.initial=group.slice(1).reduce((n,a)=>n+a.initial!,name===undefined?dest.initial!:0)
  if(dest.type==='category'&&group.some(x=>x.scope!==dest.scope))result.scope='Ambos'
  next.items=next.items.filter(x=>!ids.has(x.id)).map(x=>x.id===target?result:x)
  if(name!==undefined)next.items.push(result)
  let children=0,owners=0
  for(const x of next.items){
    if(x.parent&&ids.has(x.parent)){x.parent=target;children++}
    if(x.owner&&ids.has(x.owner)){x.owner=target;owners++}
  }
  let movements=0,services=0
  for(const e of next.entries){
    let changed=false
    const move=(id:string)=>{if(ids.has(id))changed=true;return map(id)}
    if(dest.type==='account'){e.account=move(e.account);if(e.to)e.to=move(e.to)}
    if(dest.type==='person'&&e.person)e.person=move(e.person)
    if(dest.type==='category'&&!e.loan&&!e.to)e.category=move(e.category)
    for(const p of e.parts??[]){
      if(dest.type==='category')p.category=move(p.category)
      if(dest.type==='person'&&p.person)p.person=move(p.person)
    }
    if(changed)movements++
  }
  for(const s of next.subscriptions??[]){
    if(dest.type==='person')for(const x of s.sharing?.people||[])if(ids.has(x.person))x.person=target
    const id=s[dest.type]
    if(id&&ids.has(id)){s[dest.type]=target;services++}
  }
  next.revision++
  validate(next)
  return {next,result,movements,services,children,owners}
}
