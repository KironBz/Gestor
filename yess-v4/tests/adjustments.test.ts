import {test,expect} from 'vitest'
import {demo,balances,today,update} from '../src/core/ledger'
import {native} from '../src/core/importer'
import {adjustment,applyAdjustment,differences} from '../src/core/adjustments'
import {facts} from '../src/core/statistics'
import {mathAudit} from '../src/core/mathAudit'
import {changes,reverse} from '../src/core/journal'
test('faltante de 100, respaldo, auditoría, borrado y deshacer',()=>{
  const b=demo()
  const row=adjustment(b,'Efectivo',0,'real','Desconocido','efectivo')
  const next=native(JSON.parse(JSON.stringify(applyAdjustment(b,row))))
  expect(balances(next).available).toBe(6500)
  expect(facts(next)).toEqual([])
  expect(mathAudit(next,today().slice(0,7)).failed).toEqual([])
  expect(reverse(next,changes(b,next,1)).entries).toHaveLength(0)
  expect(balances(update(next,next.entries[0]!.id)).available).toBe(16500)
  expect(()=>applyAdjustment(next,row)).toThrow()
  next.entries[0]!.adjustment!.after=10
  expect(()=>native(next)).toThrow()
})
test('ajustes de apertura y correcciones fuera de los faltantes desconocidos',()=>{
  let b=demo()
  b=applyAdjustment(b,adjustment(b,'mp',100,'subtract','Desconocido',''))
  b=applyAdjustment(b,adjustment(b,'Efectivo',800,'subtract','Desconocido',''))
  b=applyAdjustment(b,adjustment(b,'Efectivo',900,'add','Desconocido',''))
  b=applyAdjustment(b,adjustment(b,'mp',5000,'subtract','Apertura',''))
  expect(differences(b,'',true).map(x=>[x.id,x.loss,x.gain])).toEqual([['Efectivo',800,900],['mp',100,0]])
  expect(differences(b,'',false)[0]!.loss).toBe(5100)
  expect(differences(b,'1900-01',false)).toEqual([])
  expect(b.items.filter(a=>a.name==='Ajustes de saldo')).toHaveLength(1)
})
test('se conserva el disponible y la protección de apartados y resguardos',()=>{
  const b=demo()
  for(const id of ['held','cashbag','mom'])expect(()=>adjustment(b,id,-1,'real','Desconocido','')).toThrow()
  expect(()=>adjustment(b,'mp',6500,'real','Desconocido','')).toThrow()
  const n=applyAdjustment(b,adjustment(b,'cashbag',1000,'real','Apertura',''))
  expect(balances(n).available).toBe(16500)
  expect(balances(n).total).toBe(17500)
  expect(balances(n).balance.Efectivo).toBe(10000)
})
test('Migración desde saldo negativo conserva gastos y no registra fuga',()=>{
 const b=demo()
 b.items.find(a=>a.id==='Efectivo')!.initial=0
 const start=update(b,'g',{id:'g',kind:'Gasto',account:'Efectivo',cents:2000,category:'Otro',title:'Compra',note:'',date:today()})
 const delta=adjustment(start,'Efectivo',6500,'real','Apertura','Migración')
 expect(delta.cents).toBe(8500)
 const end=applyAdjustment(start,delta)
 expect(balances(end).balance.Efectivo).toBe(6500)
 expect(facts(end)).toEqual(facts(start))
 expect(differences(end,today().slice(0,7),true)).toHaveLength(0)
})
