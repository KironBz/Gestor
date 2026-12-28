import {expect,test} from 'vitest'
import {demo,type Entry} from '../src/core/ledger'
import {summary} from '../src/modules/overview'

const e:Entry={id:'x',date:'2027-01-31',account:'Efectivo',category:'coffee',title:'Café',kind:'Gasto',cents:1000,note:''}
test('el domingo de enero cuenta solo si la semana empieza el domingo',()=>{
  const b=demo()
  b.entries=[e,{...e,id:'i',date:'2027-02-01',kind:'Ingreso',cents:5000},
    {...e,id:'f',date:'2027-02-02'},{...e,id:'t',kind:'Transferencia',to:'mp'},{...e,id:'h',account:'heldCash'}]
  expect(summary(b,'2027-02-01',false)).toEqual({start:'2027-01-31',income:5000,expense:1000,current:5000,last:0,until:'2027-01-01'})
  expect(summary(b,'2027-02-01',true)).toMatchObject({start:'2027-02-01',expense:0,income:5000})
})
test('el 31 de marzo compara hasta el último día de febrero incluso en año bisiesto',()=>{
  const b=demo()
  b.entries=[{...e,date:'2028-02-29'}]
  expect(summary(b,'2028-03-31',false)).toMatchObject({until:'2028-02-29',last:-1000,current:0})
  expect(summary(b,'2027-03-31',false).until).toBe('2027-02-28')
})
