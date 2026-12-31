import {find,path,type Book} from './ledger'
import {economicKind,spending} from './loans'
import {myFee} from './split'
import {month,moveMonth} from './subscriptions'

export type Fact={tagIds?:string[],id:string,date:string,amount:number,income:boolean,category:string,parent:string,account:string,label:string}
export const special={fee:'fee',finance:'finance'}
export function facts(b:Book){
  const rows:Fact[]=[]
  for(const e of b.entries){
    if(e.adjustment||e.review||e.account&&find(b,e.account).owner)continue
    const add=(amount:number,category:string,label:string,date=e.date,income=false)=>{
      if(!amount)return
      const a=category.startsWith('cat:')?find(b,category.slice(4)):undefined
      rows.push({tagIds:e.tagIds,id:e.id,date,amount,income,category,parent:a?.parent?'cat:'+a.parent:category,
        account:e.account,label:label||(a?path(b,a):category===special.fee?'Intereses y cargos':'Financiamiento')})
    }
    if(e.to){if(e.terms)add(myFee(e),special.fee,e.title,e.terms.from);continue}
    if(e.parts){
      for(const p of e.parts)if(!p.person)add(p.cents,'cat:'+p.category,p.title||e.title)
    }else{
      add(spending(e),e.loan?(e.loan.opening?special.finance:special.fee):'cat:'+e.category,e.title,e.date,economicKind(e)==='Ingreso')
    }
    if(e.terms)add(myFee(e),special.fee,e.title,e.terms.from)
  }
  return rows
}
export function categoryName(b:Book,id:string){
  if(id==='cardCash')return 'Pagos y disposiciones de crédito'
  if(id==='loanCash')return 'Préstamos y abonos'
  if(id===special.fee)return 'Intereses y cargos'
  if(id===special.finance)return 'Financiamiento'
  const a=find(b,id.slice(4))
  return a.emoji+' '+path(b,a)
}
export function series(rows:Fact[],m:string,category='',account=''){
  const months=Array.from({length:6},(_,i)=>({date:moveMonth(m,i-5),income:0,expense:0,rows:[] as Fact[]}))
  for(const r of rows){
    if(category&&r.category!==category&&r.parent!==category||account&&r.account!==account)continue
    const bucket=months.find(x=>x.date===month(r.date))
    if(!bucket)continue
    bucket[r.income?'income':'expense']+=r.amount
    bucket.rows.push(r)
  }
  return months
}
export function distribution(rows:Fact[],income:boolean,byChild:boolean){
  const groups=new Map<string,number>()
  for(const r of rows)if(r.income===income){
    const key=byChild?r.category:r.parent
    groups.set(key,(groups.get(key)??0)+r.amount)
  }
  return [...groups].sort((a,b)=>b[1]-a[1])
}

export function ratios(payments:number,income:number,transport:number|null){
  return {normal:income>0?payments/income:null,
    real:transport!==null&&income>transport?payments/(income-transport):null}
}
