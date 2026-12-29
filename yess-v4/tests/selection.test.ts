import {test,expect} from 'vitest'
import {previewBalances,frequentRoots} from '../src/core/selection'
import {habits,patterns} from '../src/core/habits'
import {demo,find,type Entry} from '../src/core/ledger'
const e:Entry={kind:'Gasto',id:'a',category:'coffee',account:'Efectivo',title:'Café',date:'2026-12-21',cents:1500,note:''}
test('editar sustituye la salida y excluye dinero ajeno de la cuenta principal',()=>{
  const b=demo()
  b.entries=[e]
  const preview=previewBalances(b,'Gasto',2000,e)
  expect(preview(find(b,'Efectivo'),false)).toEqual({now:8500,after:8000})
  expect(preview(find(b,'mp'),false)).toEqual({now:6500,after:4500})
  expect(preview(find(b,'held'),false)).toEqual({now:3500,after:1500})
})
test('la línea disponible contempla comisión, pago y saldo a favor',()=>{
  const b=demo(),a=find(b,'mp')
  a.card={limit:100000,issuer:'',network:'',digits:'',cut:10,pay:15,since:'2026-01-01',status:'Activa',minimums:{}}
  a.initial=-20000
  expect(previewBalances(b,'Gasto',30000,undefined,31000)(a,false)).toEqual({now:80000,after:49000})
  expect(previewBalances(b,'Transferencia',11000)(a,true).after).toBe(91000)
  expect(previewBalances(b,'Ingreso',22000)(a,false).after).toBe(100000)
})
test('agrupar subcategorías y limitar frecuentes a cuatro',()=>{
  const b=demo()
  b.entries=['coffee','mobile1','Otro','Transporte','Ocio'].flatMap(category=>[e,e].map(x=>({...x,category})))
  const list=frequentRoots(b,b.items.filter(a=>a.type==='category'&&!a.parent),true,'Gasto')
  expect(list).toHaveLength(4)
  expect(list.map(a=>a.name)).toContain('Comida')
  expect(list.map(a=>a.name)).toContain('Teléfono')
})
test('frecuencia primero, día en empates y controles locales sin alterar el libro',()=>{
  const b=demo(),m={muted:[],excluded:[]}
  b.entries=[e,{...e,id:'b',date:'2026-12-22',cents:2000}]
  const top=patterns(b,m,'2026-12-29')[0]!
  expect(top.entry.cents).toBe(2000)
  b.entries.push({...e,id:'c'})
  expect(habits(b,'Gasto','cafe',m,'2026-12-29').choices[0]?.entry.cents).toBe(1500)
  expect(habits(b,'Gasto','Café',{muted:[top.key],excluded:['a']}).count).toBe(1)
  expect(b.entries).toHaveLength(3)
})
