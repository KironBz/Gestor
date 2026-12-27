import {balances,find,own,today,validate,type Book,type Item} from './ledger'
import {owed,progress} from './loans'

export type Checkpoint={
  account:string,label:string,date:string,group:boolean,expected:number,observed:number
}
export function validateChecks(b:Book){
  for(const c of b.checks??[]){
    if(find(b,c.account).type!=='account'||!c.label.trim()||!/^\d{4}-\d\d-\d\d$/.test(c.date)||
      !isFinite(Date.parse(c.date))||new Date(c.date).toISOString().slice(0,10)!==c.date||
      ![c.expected,c.observed,c.observed-c.expected].every(Number.isSafeInteger))throw Error('Conciliación incompatible con el libro.')
  }
}
const add=(a:number,b:number)=>{
  const n=a+b
  if(!Number.isSafeInteger(n))throw Error('El balance supera el rango de importes.')
  return n
}
export function worth(b:Book){
  const {balance,sum,total,available}=balances(b)
  const accounts=b.items.filter(a=>a.type==='account')
  const funds=accounts.filter(own)
  const held=accounts.filter(a=>a.owner)
  const credit=accounts.filter(a=>a.nature==='Crédito')
  const cards=credit.filter(a=>balance[a.id]!<0)
  const favorable=credit.filter(a=>balance[a.id]!>0)
  const obligations=b.entries.filter(e=>e.loan?.opening).map(e=>({
    entry:e,remaining:progress(b,e).remaining,payable:owed(e.loan!.opening!)
  })).filter(x=>x.remaining>0)
  const due=obligations.filter(x=>x.payable),claims=obligations.filter(x=>!x.payable)
  const receivable=claims.reduce((v,x)=>add(v,x.remaining),0)
  const loans=due.reduce((v,x)=>add(v,x.remaining),0)
  const cardDebt=Math.abs(sum(cards)),surplus=sum(favorable)
  const debts=add(loans,cardDebt)
  const net=add(add(add(total,receivable),surplus),-debts)
  return {balance,total,available,free:funds.filter(a=>!a.reserved),reserved:funds.filter(a=>a.reserved),
    saved:sum(funds.filter(a=>a.reserved)),held,custody:sum(held),due,claims,receivable,loans,
    cards,cardDebt,favorable,surplus,debts,net}
}
// Una conciliación compara el saldo que muestra la institución o el efectivo contado.
// Agrupar solo suma saldos directos, incluso los que están en resguardo.
export function comparison(b:Book,a:Item,group:boolean){
  const {balance,sum}=balances(b)
  const items=b.items.filter(x=>x.type==='account'&&(x.id===a.id||group&&x.parent===a.id))
  const expected=sum(items)
  return {items,expected,balance}
}
export function reconcile(b:Book,account:string,group:boolean,observed:number){
  const a=find(b,account)
  if(a.type!=='account'||group&&a.parent)throw Error('Revisa la ubicación seleccionada.')
  const {expected}=comparison(b,a,group)
  const label=(a.parent?find(b,a.parent).name+' › ':'')+a.name+(a.owner?' · '+find(b,a.owner).name:'')
  const check={account,label,date:today(),expected,observed,group}
  return validate({...b,revision:b.revision+1,checks:[check,...b.checks??[]]})
}
