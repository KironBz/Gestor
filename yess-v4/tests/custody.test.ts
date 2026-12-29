import {test,expect} from 'vitest'
import {demo,balances,update,type Entry,today} from '../src/core/ledger'
import {matchesOwner,custodyWarnings} from '../src/core/custody'
import {mathAudit} from '../src/core/mathAudit'
import {native} from '../src/core/importer'
import {facts} from '../src/core/statistics'
const row:Entry={id:'x',date:today(),kind:'Transferencia',category:'Transferencia',account:'held',to:'heldCash',cents:5000,title:'',note:''}
test('resguardo negativo con aviso, sin alterar el patrimonio al mover entre resguardos',()=>{
  const b=demo(),n=update(b,row.id,row)
  expect(custodyWarnings(b,n,String,row)).toHaveLength(1)
  expect(balances(n).balance.held).toBe(-1500)
  expect(balances(n).total).toBe(balances(b).total)
  expect(native(JSON.parse(JSON.stringify(n))).entries).toEqual([row])
  expect(mathAudit(n,today().slice(0,7)).failed).toEqual([])
  expect(facts(n)).toEqual([])
})
test('entre personas cambia el dueño y un abono no vuelve a avisar por un negativo que mejora',()=>{
  const b=demo()
  b.items.push({...b.items.find(a=>a.id==='mom')!,id:'p',name:'Papá'},{...b.items.find(a=>a.id==='heldCash')!,id:'his',owner:'p'})
  const e={...row,to:'his'},n=update(b,e.id,e)
  expect(custodyWarnings(b,n,String,e)).toHaveLength(2)
  for(const filter of ['p:mom','p:p','other',''])expect(matchesOwner(b,e,filter)).toBe(true)
  expect(matchesOwner(b,e,'own')).toBe(false)
  const pay:Entry={...row,id:'y',cents:1000,kind:'Ingreso',category:'Otro',to:undefined}
  const next=update(n,pay.id,pay)
  expect(custodyWarnings(n,next,String,pay)).toEqual([])
  expect(custodyWarnings(next,n,String)).toHaveLength(1)
  expect(facts(next)).toEqual([])
})
test('ambos sentidos de cambio de dueño, sin duplicar gastos, con reservas propias protegidas',()=>{
  const b=demo()
  for(const [account,to,cents] of [['Efectivo','held',15500],['held','Efectivo',17500]] as const){
    const e={...row,account,to,cents:1000},n=update(b,e.id,e)
    expect(balances(n).total).toBe(cents)
    expect(custodyWarnings(b,n,String,e)[0]).toContain('Cambio de propietario')
    expect(facts(n)).toEqual([])
    expect(mathAudit(n,today().slice(0,7)).failed).toEqual([])
  }
  expect(()=>update(b,'x',{...row,account:'cashbag'})).toThrow()
})
