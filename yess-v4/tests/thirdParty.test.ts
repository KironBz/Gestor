import {expect,test} from 'vitest'
import {balances,demo,update,validate,type Entry} from '../src/core/ledger'
import {monthly,progress,settle,undo,createLoan,exceeds} from '../src/core/loans'
import {statement} from '../src/core/cards'
import {purchaseFor,forgive,weightFor,type Agreement} from '../src/core/thirdParty'

const jan='2025-01-05'
const row:Entry={id:'ticket',title:'Pedido',note:'',category:'Otro',account:'cc',kind:'Gasto',date:jan,cents:120000,person:'mom',terms:{from:jan,count:12,fee:0}}
function setup(){
  const b=demo()
  b.items.push({id:'cc',name:'Plata',nature:'Crédito',initial:0,emoji:'💳',color:'#006699',type:'account',
    card:{cut:22,pay:22,limit:1000000,since:jan,network:'',digits:'',issuer:'',minimums:{},status:'Activa'}})
  return b
}
const buy=(p:Agreement={mode:'inherit'})=>purchaseFor(setup(),row,p)
test('Plata → yo → mamá crea dos registros y una sola deuda bancaria',()=>{
  const b=buy(),origin=b.entries[0]!
  expect(b.entries.length).toBe(2)
  expect(progress(b,origin).dues[0]).toMatchObject({date:'2025-02-22',cents:10000})
  expect(monthly(b,'2025-01')).toMatchObject({debt:120000,credit:120000,expense:0,flow:0,total:0})
  expect(monthly(b,'2025-02')).toMatchObject({actual:10000,total:7500})
  expect(balances(b).available).toBe(16500)
  expect(()=>update(b,row.id)).toThrow()
  expect(()=>validate({...b,entries:[origin]})).toThrow()
  expect(undo(b,origin).entries).toHaveLength(0)
})
test('adelantar tres mensualidades cambia exactamente las tres primeras',()=>{
  const b=buy(),origin=b.entries[0]!
  const n=settle(b,origin,jan,30000,'Efectivo',0)
  for(const m of ['02','03','04'])expect(monthly(n,'2025-'+m).total).toBe(10000)
  expect(monthly(n,'2025-05').total).toBe(7500)
  const paid=settle(n,origin,'2025-05-01',90000,'Efectivo',0)
  expect(monthly(paid,'2025-05')).toMatchObject({total:10000,credit:0,debt:120000,income:0,flow:90000})
  expect(statement(paid,paid.items.at(-1)!,'2025-05-01').debt).toBe(120000)
})
test('la condonación cubre la cola y no inventa flujo, gasto ni ingreso',()=>{
  const b=buy(),origin=b.entries[0]!,n=forgive(b,origin,jan,20000)
  expect(progress(n,origin).dues.at(-1)?.forgiven).toBe(10000)
  expect(monthly(n,'2025-11').total).toBe(7500)
  expect(monthly(n,'2025-12').total).toBe(10000)
  expect(monthly(n,'2025-01')).toMatchObject({expense:0,flow:0,income:0,debt:120000,credit:100000})
  expect(undo(n,n.entries[0]!).entries).toEqual(b.entries)
  expect(()=>forgive(n,origin,jan,100001)).toThrow()
  const full=forgive(n,origin,jan,100000)
  expect(progress(full,origin).remaining).toBe(0)
  expect(monthly(full,'2025-02').total).toBe(10000)
})
test('cobro parcial y abono al banco no duplican el compromiso',()=>{
  const b=buy(),origin=b.entries[0]!,n=settle(b,origin,jan,4000,'Efectivo',0)
  const payment:Entry={id:'p',account:'Efectivo',to:'cc',date:'2025-02-07',title:'',note:'',kind:'Transferencia',category:'Transferencia',cents:7000}
  const a=update(n,'p',payment)
  expect(monthly(a,'2025-02')).toMatchObject({actual:10000,total:8500,paid:7000,due:3000,flow:-7000})
  expect(monthly(a,'2025-03').total).toBe(7500)
})
test('la operación prevalece sobre persona y valor general, plan independiente',()=>{
  const b=setup()
  b.policy={weight:55,mode:'Restrictivo',limit:6000,rules:[]}
  expect(weightFor(b,'mom')).toBe(55)
  b.items.find(a=>a.id==='mom')!.weight=65
  expect(weightFor(b,'mom')).toBe(65)
  const a=purchaseFor(b,row,{mode:'monthly',count:6,weight:50})
  expect(progress(a,a.entries[0]!).dues).toHaveLength(6)
  expect(monthly(a,'2025-02').total).toBe(5000)
  expect(exceeds(b,a)).toBeUndefined()
  expect(exceeds(b,purchaseFor(b,row,{mode:'free'}))).toBe('2025-02')
  expect(()=>purchaseFor(b,row,{mode:'free',weight:101})).toThrow()
})
test('un préstamo directo no utiliza ponderación ni reconoce intereses al condonar',()=>{
  const b=createLoan(demo(),{type:'Yo presté',final:11000,plan:[]},'mom',jan,10000,'Efectivo','')
  const n=forgive(b,b.entries[0]!,jan,11000)
  expect(monthly(n,'2025-01')).toMatchObject({expense:0,flow:-10000,income:0,discount:0})
})
