import {test,expect} from 'vitest'
import {demo,type Entry} from '../src/core/ledger'
import {distribution,facts,ratios,series} from '../src/core/statistics'
const e:Entry={id:'x',date:'2026-12-31',account:'Efectivo',category:'coffee',title:'Café',kind:'Gasto',cents:27200,note:''}
test('ingresos con y sin transporte fijo',()=>{
  expect(ratios(50000,100000,20000)).toEqual({normal:.5,real:.625})
  expect(ratios(50000,100000,0).real).toBe(.5)
  expect(ratios(50000,100000,null).real).toBeNull()
  expect(ratios(50000,0,0)).toEqual({normal:null,real:null})
  expect(ratios(1,20,30).real).toBeNull()
})
test('partes propias y categorías, sin transferencias ni resguardos',()=>{
  const b=demo()
  b.entries=[{...e,parts:[{title:'Yo',category:'coffee',cents:20000},{title:'Otra',category:'Otro',person:'mom',cents:7200}]},
    {...e,id:'y',kind:'Transferencia',to:'mp'},{...e,id:'z',account:'heldCash'}]
  const rows=facts(b)
  expect(distribution(rows,false,false)).toEqual([['cat:Comida',20000]])
  expect(distribution(rows,false,true)).toEqual([['cat:coffee',20000]])
  expect(series(rows,'2027-01','cat:Comida')[4]?.expense).toBe(20000)
  expect(series(rows,'2027-01','','mp')[4]?.expense).toBe(0)
})
