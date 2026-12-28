import {test,expect} from 'vitest'
import {demo,update,balances,type Entry} from '../src/core/ledger'
import {changes,reverse} from '../src/core/journal'
import {createLoan,settle,schedule} from '../src/core/loans'
const e:Entry={id:'a',account:'Efectivo',date:'2026-01-01',title:'Metro',note:'',category:'Transporte',kind:'Gasto',cents:1000}
test('Restaurar una edición sin perder un ingreso posterior',()=>{
  const b=update(demo(),e.id,e),n=update(b,e.id,{...e,cents:3000})
  const other=update(n,'b',{...e,id:'b',kind:'Ingreso',cents:5000})
  const restored=reverse(other,changes(b,n,1))
  expect(balances(restored).available).toBe(20500)
  expect(restored.entries[0]?.id).toBe('b')
  expect(reverse(restored,changes(other,restored,2,'undo',1)).entries).toEqual(other.entries)
  expect(()=>reverse(restored,changes(b,n,1))).toThrow()
})
test('No se quita el préstamo si tiene pagos y el abono se revierte entero',()=>{
  const b=demo(),n=createLoan(b,{type:'Me prestaron',final:100000,plan:schedule(100000,2,e.date,'Mensual')},'mom',e.date,100000,e.account,'')
  const paid=settle(n,n.entries[0]!,'2026-02-01',50000,e.account,0)
  expect(()=>reverse(paid,changes(b,n,1))).toThrow()
  expect(reverse(paid,changes(n,paid,2)).entries).toEqual(n.entries)
})
test('La recuperación mantiene el orden de varios eliminados',()=>{
  const b={...demo(),entries:['a','b','c','d'].map(id=>({...e,id}))}
  const n=update(update(b,'b'),'c')
  expect(reverse(n,changes(b,n,1)).entries).toEqual(b.entries)
})
test('La recuperación agrupa las secciones modificadas y bloquea conflictos',()=>{
  const b=demo(),n={...b,primary:'mp',budget:{weekly:4500,plans:[]}}
  const j=changes(b,n,1)
  expect(reverse(n,j)).toEqual({...b,revision:1})
  expect(()=>reverse({...n,primary:'Metro'},j)).toThrow()
})
