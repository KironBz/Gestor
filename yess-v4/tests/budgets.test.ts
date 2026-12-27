import {test,expect} from 'vitest'
import {demo,balances,update,type Book} from '../src/core/ledger'
import {groupAccounts,configure,createBag,shift,status,summary,type Plan} from '../src/core/budgets'
import {native} from '../src/core/importer'
const start='2026-12-07'
const p:Plan={id:'p',bag:'Sobre 120',target:50000,start,end:shift(start,27),accounts:['cashbag','debt']}
const book=()=>configure(demo(),[p])
function move(b:Book,account:string,cents:number,to?:string,date=start){
  const id=String(b.revision)
  return update(b,id,{id,account,to,cents,date,kind:to?'Transferencia':'Gasto',category:to?'Transferencia':'Comida',title:'',note:''})
}
test('un presupuesto no crea asientos ni reserva dinero',()=>{
  const b=book()
  expect(b.entries).toHaveLength(0)
  expect(status(b,p,start)).toMatchObject({held:0,missing:50000,suggested:12500})
  expect(balances(b).available).toBe(16500)
})
test('efectivo y digital, traslado interno, consumo y liberación',()=>{
  let b=move(book(),'Efectivo',10000,'cashbag')
  expect(status(b,p,start).suggested).toBe(2500)
  b=move(b,'mp',2500,'debt')
  b=move(b,'cashbag',3500,'debt')
  expect(status(b,p,start)).toMatchObject({held:12500,weekAdded:12500,used:0,suggested:0})
  expect(balances(b)).toMatchObject({available:4000,total:16500})
  b=move(b,'debt',2000)
  expect(status(b,p,start)).toMatchObject({used:2000,missing:37500,held:10500})
  b=move(b,'debt',1000,'mp')
  expect(status(b,p,start)).toMatchObject({held:9500,missing:38500,weekAdded:11500,suggested:1000})
  expect(native(JSON.parse(JSON.stringify(b))).budget).toEqual(b.budget)
})
test('remanente inicial y cierre sin arrastrar gasto',()=>{
  let b=move(book(),'mp',3000,'debt',shift(start,-1))
  expect(status(b,p,start)).toMatchObject({held:3000,added:0,missing:47000})
  b=move(b,'debt',1000,undefined,shift(start,28))
  expect(status(b,p,shift(start,28))).toMatchObject({held:3000,used:0,schedule:[]})
})
test('centavos y adelantos mantienen la suma pendiente',()=>{
  for(const paid of [0,1,1000,1250,1251,1900,4900,5000]){
    const b=paid?move(book(),'mp',paid,'debt'):book()
    const state=status(b,{...p,target:5001},start)
    expect(state.schedule.reduce((n,x)=>n+x.cents,0)).toBe(state.missing)
    if(!paid)expect(state.schedule.map(x=>x.cents)).toEqual([1251,1250,1250,1250])
  }
})
test('evita periodos duplicados y cuentas ajenas',()=>{
  expect(()=>configure(book(),[p,{...p,id:'q'}])).toThrow()
  expect(()=>configure(book(),[{...p,accounts:['held']}])).toThrow()
  expect(()=>configure(book(),[p],-1)).toThrow()
  expect(()=>createBag(book(),'Beca',['held'],[])).toThrow()
})
test('reservas en dos lugares y traslado entre sobres',()=>{
  const b=configure(createBag(book(),'Beca',['mp','Efectivo'],['subs']),[p])
  const a=move(move(b,'mp',2000,'debt'),'debt',1000,'subs')
  const all=a.items.filter(x=>x.envelope)
  expect(summary(a,all,start,start,p.end)).toMatchObject({weekAdded:2000,held:2000,used:0})
  expect(status(a,p,start).held).toBe(1000)
})
test('agrupar y desagrupar conserva los saldos, los movimientos y los planes anteriores',()=>{
  const b=move(book(),'mp',3000,'debt')
  const renamed=groupAccounts(b,p.bag,'Servicios',[],p.accounts)
  const detached=groupAccounts(renamed,'Servicios','',[],[])
  for(const x of [renamed,detached]){
    const restored=native(JSON.parse(JSON.stringify(x)))
    expect(restored.budget).toEqual(b.budget)
    expect(restored.entries).toEqual(b.entries)
    expect(balances(restored).balance).toEqual(balances(b).balance)
    expect(balances(restored).available).toBe(balances(b).available)
  }
  expect(()=>groupAccounts(b,undefined,'Ajeno',[],['held'])).toThrow()
  expect(()=>groupAccounts(b,undefined,'Duplicado',[],['debt'])).toThrow()
})
