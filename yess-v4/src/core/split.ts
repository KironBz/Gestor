import {portion} from './multi'
import {enabled,find,own,update,validate,type Book,type Entry} from './ledger'
import {installments,type Slice} from './cards'
import {percent,weightFor} from './thirdParty'

export type Part={title:string,category:string,cents:number,person?:string,claim?:{id:string,weight:number}}
export type Draft=Omit<Part,'claim'>&{weight?:number,source?:string}

// Reparto proporcional sobre el saldo restante. La última fila absorbe los centavos.
function distribute(amount:number,weights:number[]){
  let total=weights.reduce((a,c)=>a+c,0),rest=amount
  return weights.map(w=>{
    const n=total?Number(BigInt(rest)*BigInt(w)/BigInt(total)):0
    total-=w
    rest-=n
    return n
  })
}
export function charges(e:Entry){
  return distribute(e.terms?.fee||0,e.parts!.map(p=>p.cents))
}
export function myFee(e:Entry){
  if(e.claim||!e.terms)return 0
  if(!e.parts)return e.terms.fee
  return charges(e).reduce((v,n,i)=>v+(e.parts![i]!.person?0:n),0)
}
export function dividePlan(e:Entry,plan:Slice[]){
  if(!e.parts)return plan
  const fees=charges(e),left=e.parts.map((p,i)=>p.cents+fees[i]!)
  return plan.flatMap(s=>distribute(s.amount,left).flatMap((amount,i)=>{
    left[i]!-=amount
    return amount?[{...s,amount,left:amount,part:i}]:[]
  }))
}
function check(b:Book,e:Entry){
  const parts=e.parts!
  if(e.kind!=='Gasto'||e.loan||e.claim||e.review||e.person||find(b,e.account).owner||parts.length<2||
    parts.some(p=>!Number.isSafeInteger(p.cents)||p.cents<=0)||parts.reduce((n,p)=>n+p.cents,0)!==e.cents)
    throw Error('Usa al menos dos partes positivas que sumen exactamente el total.')
  for(const p of parts){
    const cat=find(b,p.category)
    if(cat.type!=='category'||cat.scope==='Ingreso')throw Error('Categoría incompatible con el gasto.')
    if(p.person&&find(b,p.person).type!=='person')throw Error('Persona no válida.')
  }
}
export function splitPurchase(b:Book,row:Entry,drafts:Draft[]){
  if(b.entries.some(e=>e.id===row.id))throw Error('Divide una compra nueva.')
  return build(b,row,drafts,false)
}

// Los identificadores del préstamo mantienen el vínculo aunque cambie la posición de la fila.
export function reviseSplit(b:Book,id:string,drafts:Draft[],title:string,note:string){
  const original=b.entries.find(x=>x.id===id)
  if(!original?.parts)throw Error('No se encontró la compra dividida.')
  return build(b,{...original,title,note},drafts,true)
}
function build(b:Book,row:Entry,drafts:Draft[],editing:boolean){
  const oldIds=new Set(row.parts?.flatMap(p=>p.claim?[p.claim.id]:[])??[])
  const kept=new Set<string>()
  const account=find(b,row.account)
  if(!own(account)&&!account.card)throw Error('Configura la tarjeta o usa una cuenta propia.')
  const parts:Part[]=drafts.map(({weight,source,...p})=>{
    if(source){
      if(!oldIds.has(source)||kept.has(source))throw Error('Vínculo de compra inválido.')
      kept.add(source)
    }
    if(!enabled(b,find(b,p.category))||p.person&&!enabled(b,find(b,p.person)))throw Error('Elige registros activos.')
    if(p.person)return {...p,claim:{id:source||crypto.randomUUID(),weight:account.card?weight??weightFor(b,p.person):100}}
    return p
  })
  const root={...row,person:undefined,category:parts[0]?.category||''}
  const purchase={...root,parts}
  check(b,purchase)
  if(!editing)update(b,row.id,root)
  const plan=account.card?dividePlan(purchase,installments(account.card,row.id,row.terms?.from||row.date,row.cents+(row.terms?.fee||0),row.terms?.count||1)):[]
  const fees=charges(purchase)
  const children:Entry[]=[]
  parts.forEach((p,i)=>{
    if(!p.claim)return
    const id=p.claim.id,final=p.cents+fees[i]!
    children.push({id,date:row.date,title:p.title||find(b,p.category).name,note:'',person:p.person,category:'Financiamiento',kind:'Gasto',cents:final,account:'',
      loan:{id,fee:0,opening:{type:'Pagué por alguien',purchase:row.id,final,plan:plan.filter(x=>x.part===i).map(x=>({date:x.due,cents:x.amount}))}}})
  })
  const replacements=new Map(children.map(e=>[e.id,e]))
  for(const id of oldIds){
    const history=b.entries.map(x=>portion(x,id)).filter((x):x is Entry=>!!x)
    const bundle=b.entries.find(x=>x.id===id)?.loan?.bundle
    if(bundle){
      const row=replacements.get(id)
      if(!row)throw Error('Separa el consolidado antes de eliminar esta parte.')
      row.loan!.bundle=bundle
    }
    if(!history.length)continue
    const revised=replacements.get(id)
    if(!revised||revised.person!==history[0]!.person)
      throw Error('Esa parte tiene movimientos vinculados. Conserva a su responsable o deshaz primero los movimientos.')
    const settled=history.reduce((n,e)=>n+e.cents-(e.loan!.extra||0),0)
    if(revised.cents<settled)throw Error('La parte de '+find(b,revised.person!).name+' no puede ser menor al importe ya cubierto.')
  }
  const entries=editing?b.entries.flatMap(e=>{
    if(e.id===row.id)return [...children.filter(x=>!oldIds.has(x.id)),purchase]
    if(!oldIds.has(e.id))return [e]
    const replacement=replacements.get(e.id)
    return replacement?[replacement]:[]
  }):[...children,purchase,...b.entries]
  return validate({...b,revision:b.revision+1,entries})
}
export function validateParts(b:Book){
  const index=new Map(b.entries.map(e=>[e.id,e]))
  for(const e of b.entries)if(e.parts){
    check(b,e)
    const fees=charges(e),seen=new Set<string>()
    e.parts.forEach((p,i)=>{
      if(!p.person&&!p.claim)return
      const l=index.get(p.claim?.id||'')
      if(!p.person||!p.claim||!percent(p.claim.weight)||seen.has(p.claim.id)||l?.loan?.opening?.purchase!==e.id||
        l.person!==p.person||l.date!==e.date||l.cents!==p.cents+fees[i]!)throw Error('Parte sin préstamo válido · '+e.id)
      seen.add(p.claim.id)
    })
  }
}
export function removeSplit(b:Book,e:Entry){
  if(!e.parts)throw Error('No es una compra dividida.')
  const ids=new Set(e.parts.flatMap(p=>p.claim?[p.claim.id]:[]))
  if(b.entries.some(x=>x.loan&&ids.has(x.loan.id)&&!x.loan.opening))throw Error('Deshaz primero los cobros, compensaciones y condonaciones asociados.')
  return validate({...b,revision:b.revision+1,entries:b.entries.filter(x=>x.id!==e.id&&!ids.has(x.id))})
}
