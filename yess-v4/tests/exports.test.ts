import {expect,test} from 'vitest'
import {analysis,movements,csv,daysSince} from '../src/core/exports'
import {demo,update,type Entry} from '../src/core/ledger'
const all={from:'',to:''}
const e:Entry={id:'1',date:'2026-12-02',kind:'Ingreso',account:'Efectivo',category:'Transporte',cents:5010,note:'Privado',title:'=1+1',person:'mom'}
test('Resumen propio, fechas inclusivas y texto opcional',()=>{
  let b=update(demo(),e.id,e)
  b=update(b,'2',{...e,id:'2',kind:'Gasto',cents:1000})
  b=update(b,'3',{...e,id:'3',date:'2026-12-03',kind:'Transferencia',category:'Transferencia',person:undefined,to:'mp'})
  b=update(b,'4',{...e,id:'4',account:'held',person:undefined})
  const summary=analysis(b,all)
  expect(summary.diferencia).toBe(40.1)
  expect(summary.ingresos).toBe(50.1)
  expect(summary.gastos).toBe(10)
  expect(JSON.stringify(summary)).not.toMatch(/Mamá|Privado|=1\+1|Efectivo/)
  const table=movements(b,{from:e.date,to:e.date},false)
  expect(table.rows.length).toBe(3)
  expect(csv(table)).not.toMatch(/Mamá|Privado|=1\+1/)
  expect(csv(movements(b,all,true))).toContain("'=1+1")
  expect(analysis(b,{from:'2026-12-03',to:''}).meses).toHaveLength(0)
})
test('CSV protege fórmulas y conserva comas, saltos de línea y comillas',()=>{
  const text=csv({title:'tabla',headers:['A','B'],rows:[['+1','@x'],['"a,b"','uno\ndos']]})
  expect(text).toContain("'+1")
  expect(text).toContain("'@x")
  expect(text).toContain('"""a,b"""')
  expect(text).toContain('"uno\ndos"')
})
test('Semana de respaldo sin desfase al cambiar de año',()=>{
  expect(daysSince('2026-12-28','2027-01-04')).toBe(7)
})
