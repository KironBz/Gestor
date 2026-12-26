import {test,expect} from 'vitest'
import {parseBook,native} from '../src/core/importer'
import {monthly,settle} from '../src/core/loans'
import {balances,demo,type Entry} from '../src/core/ledger'
import {splitPurchase,removeSplit} from '../src/core/split'
import template from '../examples/YESS-Plantilla-v4.json'
import example from '../examples/YESS-Ejemplo-v4.json'
const data={__metadata:{schemaVersion:2,appName:'yess'},__credentials:{token:'DUMMY_IGNORE'},cuentas:[{id:'1',nombre:'B',saldoInicial:35.5},{id:'2',nombre:'A',saldoInicial:0}],categorias:[],personas:[{id:'1',nombre:'Mamá'}],metas:[],movimientos:[]}
function row(id:string,tipo:string,categoria:string,monto:number,cuentaId='1'){
  return {id,tipo,categoria,cuentaId,fechaOcurrido:'2025-01-06T00:00:00',monto,personaId:'1',referenciaAuto:'ref1'}
}
test('v2 concilia, une transferencias, mantiene deudas, descarta credenciales y vuelve a abrir',()=>{
  const r=parseBook(JSON.stringify({...data,movimientos:[row('x','Ingreso','Préstamo',100),row('y','Egreso','Pago',20),row('o','Egreso','Transferencia',10),row('i','Ingreso','Transferencia',10,'2'),row('z','Egreso','Otro',5.25)]}))
  const b=r.book
  expect(balances(b).balance).toMatchObject({'a-1':10025,'a-2':1000})
  expect(b.entries).toHaveLength(4)
  expect(monthly(b,'2025-01')).toMatchObject({income:0,expense:525,debt:8000})
  expect(JSON.stringify(b)).not.toContain('DUMMY_IGNORE')
  expect(parseBook(JSON.stringify(b)).book).toEqual(b)
})
test('apuntes ambiguos conservan saldo sin inventar préstamos',()=>{
  const r=parseBook(JSON.stringify({...data,movimientos:[row('o','Egreso','Transferencia',10),row('z','Ingreso','Abono',10)]}))
  expect(r.warnings).toHaveLength(2)
  expect(monthly(r.book,'2025-01')).toMatchObject({income:0,expense:0,flow:0})
  expect(balances(r.book).available).toBe(3550)
})
test('plantilla, demo y ejemplo de 272 en dos cuotas',()=>{
  expect(native(template).entries).toHaveLength(0)
  expect(native(JSON.parse(JSON.stringify(demo()))).primary).toBe('Efectivo')
  const b=native(example)
  expect(monthly(b,'2026-12')).toMatchObject({expense:21000,debt:33200,credit:7200})
  expect(monthly(b,'2027-01')).toMatchObject({actual:23500,total:22600})
  expect(balances(b).balance.plata).toBe(-27200)
})
test('rechaza libros dañados, duplicados y campos desconocidos',()=>{
  for(const value of [{...example,primary:'ausente'},{...example,items:example.items.concat(example.items)},{...example,__credentials:{}},{...example,entries:example.entries.slice(1).filter(e=>e.id!=='cr')}]){
    expect(()=>native(value)).toThrow()
  }
})
test('reparto en efectivo, cobro y bloqueo al borrar una compra con abonos',()=>{
  const e:Entry={id:'x',kind:'Gasto',category:'Otro',date:'2025-01-05',cents:8000,account:'Efectivo',title:'Ticket',note:''}
  const drafts=[{title:'A',category:'Otro',cents:6000},{title:'B',category:'Comida',cents:2000,person:'mom'}]
  expect(()=>splitPurchase(demo(),{...e,cents:7999},drafts)).toThrow()
  const b=splitPurchase(demo(),e,drafts),purchase=b.entries.at(-1)!
  expect(monthly(b,'2025-01')).toMatchObject({credit:2000,expense:6000,flow:-8000})
  expect(removeSplit(b,purchase).entries).toHaveLength(0)
  const paid=settle(b,b.entries[0]!,e.date,2000,'Efectivo',0)
  expect(()=>removeSplit(paid,purchase)).toThrow()
  expect(monthly(paid,'2025-01')).toMatchObject({credit:0,expense:6000,flow:-6000})
})
