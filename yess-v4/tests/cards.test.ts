import {test,expect} from 'vitest'
import {balances,demo,update,validate,type Entry,type Item} from '../src/core/ledger'
import {exceeds,monthly} from '../src/core/loans'
import {installments,statement,type Card} from '../src/core/cards'

const config:Card={limit:1000000,cut:22,pay:22,since:'2025-01-01',issuer:'',digits:'',network:'',status:'Activa',minimums:{}}
function setup(){
  const b=demo()
  const a:Item={id:'cc',type:'account',nature:'Crédito',name:'Banco',initial:0,emoji:'💳',color:'#406090',card:structuredClone(config)}
  b.items.push(a)
  return {a,b}
}
const purchase:Entry={id:'x',date:'2025-01-15',account:'cc',category:'Otro',title:'Teléfono',note:'',kind:'Gasto',cents:600000}
const payment:Entry={...purchase,id:'p',date:'2025-02-10',kind:'Transferencia',account:'Efectivo',to:'cc',category:'Transferencia',cents:50000}
const msi={...purchase,terms:{count:12,fee:0,from:purchase.date}}
test('compra completa y doce meses sin doble gasto',()=>{
  const {b,a}=setup()
  b.entries=[msi]
  expect(monthly(b,'2025-01')).toMatchObject({expense:600000,flow:0,total:0,debt:600000})
  expect(balances(b).available).toBe(16500)
  expect(statement(b,a,'2025-01-23')).toMatchObject({available:400000,billed:50000,due:'2025-02-22'})
  for(let i=2;i<=12;i++)expect(monthly(b,'2025-'+String(i).padStart(2,'0')).total).toBe(50000)
  expect(monthly(b,'2026-01').total).toBe(50000)
  b.entries.unshift(payment)
  expect(monthly(b,'2025-02')).toMatchObject({expense:0,flow:-50000,paid:50000,due:0,total:50000,debt:550000})
  expect(statement(b,a,'2025-02-11')).toMatchObject({available:450000,billed:0})
  expect(balances(b).balance.cc).toBe(-550000)
})
test('corte inclusivo, cruce de año, febrero y redondeo',()=>{
  expect(installments(config,'x','2025-12-22',100,1)[0]?.due).toBe('2026-01-22')
  expect(installments(config,'x','2025-12-23',100,1)[0]?.due).toBe('2026-02-22')
  const schedule=installments({...config,cut:31,pay:5},'x','2024-01-30',10000,3)
  expect(schedule.map(x=>x.cut)).toEqual(['2024-01-31','2024-02-29','2024-03-31'])
  expect(schedule.map(x=>x.amount)).toEqual([3334,3333,3333])
  expect(schedule[1]?.due).toBe('2024-03-05')
})
test('diferimiento posterior conserva el gasto original y fecha del cargo financiero',()=>{
  const {b,a}=setup()
  b.entries=[{...purchase,terms:{from:'2025-02-03',fee:60000,count:12}}]
  expect(monthly(b,'2025-01')).toMatchObject({expense:600000,debt:600000})
  expect(monthly(b,'2025-02')).toMatchObject({expense:60000,debt:660000,flow:0,total:0})
  expect(monthly(b,'2025-03').total).toBe(55000)
  expect(statement(b,a,'2025-02-10').debt).toBe(-balances(b).balance.cc!)
  expect(exceeds(demo(),b)).toBe('2025-03')
})
test('mínimo, pagos parciales, compras nuevas y cashback manual',()=>{
  const {b,a}=setup()
  a.card!.minimums['2025-01-22']=10000
  b.entries=[{...purchase,id:'r',kind:'Ingreso',date:'2025-02-11',cents:1000},{...payment,cents:4000},{...purchase,id:'y',date:'2025-01-23',cents:20000},msi]
  expect(statement(b,a,'2025-02-11')).toMatchObject({minimum:6000,after:20000,billed:45000,debt:615000})
  expect(monthly(b,'2025-02')).toMatchObject({flow:-4000,expense:0,income:1000,total:49000})
})
test('se bloquean compras con tarjeta bloqueada, fuera de línea o con plan inválido',()=>{
  const {b,a}=setup()
  expect(()=>update(b,'x',{...purchase,cents:1000001})).toThrow()
  expect(()=>update(b,'x',{...purchase,terms:{from:purchase.date,fee:0,count:0}})).toThrow()
  a.card!.status='Bloqueada'
  expect(()=>update(b,'x',purchase)).toThrow()
  b.entries=[purchase]
  expect(()=>update(b,'p',payment)).not.toThrow()
  a.card!.cut=0
  expect(()=>validate(b)).toThrow()
})
