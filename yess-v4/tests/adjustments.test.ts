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
test('se conserva el disponible y la protección de apartados propios',()=>{
  const b=demo()
  for(const id of ['cashbag','mom'])expect(()=>adjustment(b,id,-1,'real','Desconocido','')).toThrow()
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
import {worth} from '../src/core/netWorth'
import {inspect,defaults} from '../src/core/insights'
test('Resguardo con saldo negativo, apertura, restauración y separación de fugas',()=>{
 const b=demo(),d=today(),start=worth(b)
 const n=applyAdjustment(b,adjustment(b,'held',-2000,'real','Desconocido',''))
 const migrated=applyAdjustment(n,adjustment(n,'held',6500,'real','Apertura',''))
 const restored=native(JSON.parse(JSON.stringify(migrated)))
 expect(restored.entries[0]!.cents).toBe(8500)
 expect(worth(restored)).toMatchObject({net:start.net,available:start.available,total:start.total,custody:6500})
 expect(differences(restored,'',false)).toEqual([])
 expect(inspect(restored,{start:d,end:d},defaults())).toMatchObject({missing:0,extra:0,spent:0,income:0})
 expect(mathAudit(restored,d.slice(0,7)).failed).toEqual([])
 expect(worth(reverse(restored,changes(n,restored,1))).custody).toBe(-2000)
})
test('Admite resguardo independiente y excluye crédito y archivos',()=>{
 const b=demo(),a=b.items.find(x=>x.id==='held')!
 delete a.parent
 const result=applyAdjustment(b,adjustment(b,'held',100,'add','Corrección',''))
 expect(worth(result).custody).toBe(3600)
 a.archived=true
 expect(()=>adjustment(b,'held',100,'subtract','Corrección','')).toThrow()
 const cc=b.items.find(x=>x.id==='Metro')!
 cc.nature='Crédito'
 expect(()=>adjustment(b,cc.id,100,'real','Corrección','')).toThrow()
})
