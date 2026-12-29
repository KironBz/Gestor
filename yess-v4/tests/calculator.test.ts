import {test,expect} from 'vitest'
import {calculate} from '../src/core/calculator'
test('operaciones y redondeo final',()=>{
  for(const [s,n] of Object.entries({'249 + 89 + 35':37300,'100÷3×3':10000,'2+3*4':1400,'200−15%':17000,'120+10%':13200,'100*5%':500,'1,20/2':60,'0.01/2':1}))expect(calculate(s)).toBe(n)
})
test('no acepta operaciones incompletas, importes inválidos ni código',()=>{
  for(const x of ['','0','100/0','1+','2-3','1.123','1.','2**2','alert(1)','1 2','9999999999*2'])expect(()=>calculate(x)).toThrow()
})

import {native} from '../src/core/importer'
import {demo} from '../src/core/ledger'
test('el respaldo permite hora opcional y rechaza una hora inválida',()=>{
  const b=demo()
  b.entries=[{id:'a',kind:'Gasto',title:'Papel',date:'2026-12-01',time:'09:03',category:'coffee',account:'Efectivo',note:'',cents:100}]
  expect(native(JSON.parse(JSON.stringify(b))).entries[0]?.time).toBe('09:03')
  b.entries[0]!.time='24:00'
  expect(()=>native(b)).toThrow()
})
