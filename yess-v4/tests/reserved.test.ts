import {test,expect} from 'vitest'
import {balances,demo,find,update,type Entry} from '../src/core/ledger'
import {facts} from '../src/core/statistics'
test('transferir a reserva reduce el disponible y gastar desde ella reduce el total',()=>{
  const b=demo()
  find(b,'mp').initial=0
  const e:Entry={id:'a',date:'2026-12-27',title:'Separar',note:'',kind:'Transferencia',account:'Efectivo',to:'cashbag',category:'Transferencia',cents:3500}
  const separated=update(b,e.id,e)
  expect(balances(separated)).toMatchObject({total:10000,available:6500})
  expect(facts(separated)).toHaveLength(0)
  const paid=update(separated,'b',{...e,id:'b',account:'cashbag',kind:'Gasto',category:'Transporte',to:undefined,cents:1000})
  expect(balances(paid)).toMatchObject({total:9000,available:6500})
  expect(facts(paid)).toMatchObject([{income:false,amount:1000}])
  expect(()=>update(paid,'c',{...e,id:'c',account:'cashbag',to:'Efectivo',cents:2600})).toThrow()
})
