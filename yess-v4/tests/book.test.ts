import {test,expect} from 'vitest'
import {balances,amount,demo,update,today,type Entry} from '../src/core/ledger'
import {preview} from '../src/core/preview'
import {write} from '../src/services/local'
const e:Entry={id:'a',kind:'Ingreso',date:today(),account:'Efectivo',cents:5000,title:'',note:'',category:'Transporte'}
test('centavos',()=>{
  expect(amount('10,05')).toBe(1005)
  for(const x of ['-5','0.00','0.009','1e6',''])expect(()=>amount(x)).toThrow()
})
test('saldo, corrección y anulación',()=>{
  const b=update(demo(),'a',e)
  expect(balances(b).total).toBe(15000)
  expect(balances(update(b,'a',{...e,cents:200})).total).toBe(10200)
  expect(balances(update(b,'a')).total).toBe(10000)
})
test('transferencia indivisible',()=>{
  const t:Entry={...e,kind:'Transferencia',to:'Metro',cents:3000}
  expect(()=>update(demo(),'a',{...t,to:'Efectivo'})).toThrow()
  const b=update(demo(),'a',t)
  expect(balances(b).balance.Metro).toBe(3000)
  expect(balances(b).total).toBe(10000)
  expect(balances(update(b,'a')).balance.Metro).toBe(0)
})
test('rechaza sobreescritura desde copia antigua',()=>{
  const storage={getItem:()=>JSON.stringify(update(demo(),'a',e))} as unknown as Storage
  expect(()=>write(storage,demo(),demo())).toThrow(/pestaña/)
})
test('proyección de v2',()=>{
  const m={id:'m',tipo:'Egreso',cuentaId:'a',monto:1.05,categoria:'Ocio',fechaOcurrido:'2026-10-01'}
  const data={__metadata:{schemaVersion:2,appName:'yess'},personas:[],metas:[],categorias:[],cuentas:[{id:'a',nombre:'Demo',saldoInicial:10}],movimientos:[m]}
  expect(preview(JSON.stringify(data)).accounts[0]?.cents).toBe(895)
  expect(()=>preview('{}')).toThrow()
  expect(()=>preview(JSON.stringify({...data,movimientos:[m,m]}))).toThrow()
})
