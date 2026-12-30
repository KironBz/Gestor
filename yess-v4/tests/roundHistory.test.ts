import {test,expect} from 'vitest'
import {cycle,template,mark,setClosed,recap,copyMonth,saveCycle} from '../src/core/rounds'
import {demo} from '../src/core/ledger'
import {native} from '../src/core/importer'
const m='2026-12',next='2027-01'
const goals=[{name:'Ahorro',target:3000,saved:0},{name:'Deudas',target:22000,saved:0}]
const b=template(demo(),m,0,goals)
test('cierre parcial distingue excesos y faltantes y sobrevive al respaldo',()=>{
 const a=mark(b,m,0,0,4000)
 const closed=native(JSON.parse(JSON.stringify(setClosed(a,m,true,m+'-30'))))
 expect(recap(cycle(closed,m)!)).toEqual({complete:0,target:100000,saved:4000,extra:1000,missing:97000,remaining:96000})
 expect(()=>mark(closed,m,0,0,0)).toThrow(/Reabre/)
 expect(()=>saveCycle(closed,cycle(b,m)!)).toThrow(/Reabre/)
 expect(closed.entries).toEqual(a.entries)
 expect(cycle(setClosed(closed,m,false),m)).toEqual(cycle(a,m))
})
test('copia las cuatro rondas sin arrastrar avances ni cierre y conserva enero al corregir diciembre',()=>{
 const a=template(mark(b,m,0,0,3000),m,1,[goals[0]!],'one')
 const closed=setClosed(a,m,true,m+'-31')
 const c=copyMonth(closed,m,next)
 expect(cycle(c,next)?.rounds.map(r=>r.length)).toEqual([2,1,2,2])
 expect(recap(cycle(c,next)!).saved).toBe(0)
 expect(cycle(c,next)?.closedOn).toBeUndefined()
 const fixed=mark(setClosed(c,m,false),m,0,0,0)
 expect(cycle(fixed,next)).toEqual(cycle(c,next))
})
test('rechaza mes heredado, fecha inválida, cierre futuro y sustitución de mes cerrado sin avances',()=>{
 expect(()=>setClosed(b,next,true,next+'-15')).toThrow()
 expect(()=>setClosed(b,m,true,'2026-11-30')).toThrow()
 expect(()=>setClosed(b,m,true,'2026-12-32')).toThrow()
 const c=setClosed(copyMonth(b,m,next),next,true,next+'-03')
 expect(()=>copyMonth(c,m,next)).toThrow(/Reabre/)
})
