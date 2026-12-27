import {test,expect} from 'vitest'
import {archiveItem,merge,profile,ordered,hiddenMovements} from '../src/core/catalog'
import {demo,find,balances,type Entry} from '../src/core/ledger'
import {createLoan,settle} from '../src/core/loans'
import {native} from '../src/core/importer'
const e:Entry={id:'a',account:'Efectivo',category:'coffee',kind:'Gasto',date:'2026-01-01',title:'Café',note:'',cents:1000}
test('archivo de grupo y restauración selectiva sin cambios de saldo',()=>{
  const b=demo()
  b.entries=[e]
  const a=archiveItem(b,find(b,'Comida'),true)
  expect(hiddenMovements(a)(e)).toBe(true)
  expect(balances(a).total).toBe(balances(b).total)
  const r=archiveItem(a,find(a,'Comida'))
  expect(hiddenMovements(r)(e)).toBe(false)
  expect(find(r,'coffee').archived).toBe(false)
  const sub=archiveItem(b,find(b,'coffee'))
  const group=archiveItem(sub,find(sub,'Comida'))
  expect(find(archiveItem(group,find(group,'Comida')),'coffee').archived).toBe(true)
  expect(()=>archiveItem(b,find(b,'Efectivo'))).toThrow()
})
test('orden por uso agregado y favorito con ida y vuelta JSON',()=>{
  const b=demo()
  b.entries=[e]
  b.catalogOrder='smart'
  const c=b.items.filter(x=>x.type==='category'&&!x.parent)
  expect(ordered(b,c)[0]?.id).toBe('Comida')
  find(b,'Otro').favorite=true
  find(b,'Otro').description='Varios'
  find(b,'mom').relation='Familia'
  expect(ordered(b,c)[0]?.id).toBe('Otro')
  expect(native(JSON.parse(JSON.stringify(b)))).toEqual(b)
})
test('fusión sin modificar el original, categoría combinada y subcategoría vinculada',()=>{
  const b=demo()
  b.entries=[e,{...e,id:'f',category:'Comida'}]
  const x=merge(b,['Comida','Ocio'],'new','Salidas')
  expect(find(x.next,'coffee').parent).toBe('new')
  expect(x.movements).toBe(1)
  expect(find(b,'coffee').parent).toBe('Comida')
  expect(balances(x.next).total).toBe(balances(b).total)
  expect(()=>merge(b,['Comida'],'coffee')).toThrow()
})
test('fusión de personas con préstamos y resguardos',()=>{
  const b=createLoan(demo(),{type:'Yo presté',final:5000,plan:[]},'mom',e.date,5000,'Efectivo','')
  const n=settle(b,b.entries[0]!,e.date,2000,'Efectivo',0)
  n.items.push({...find(n,'mom'),id:'m',name:'Madre'})
  const {next}=merge(n,['mom'],'m')
  expect(profile(next,find(next,'m'))).toMatchObject({lent:5000,recovered:2000,receivable:3000,held:3500,debt:0,weight:75})
})
test('fusión de cuentas suma saldos y bloquea transferencias internas',()=>{
  const b=demo()
  find(b,'Metro').initial=800
  find(b,'Metro 2').initial=900
  expect(balances(merge(b,['Metro'],'Metro 2').next).balance['Metro 2']).toBe(1700)
  b.entries=[{...e,account:'Metro',kind:'Transferencia',to:'Metro 2',category:'Transferencia'}]
  expect(()=>merge(b,['Metro'],'Metro 2')).toThrow(/transferencias/)
})
