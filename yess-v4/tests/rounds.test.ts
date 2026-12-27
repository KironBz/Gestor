import {test,expect} from 'vitest'
import {cycle,template,mark} from '../src/core/rounds'
import {demo,balances} from '../src/core/ledger'
import {native} from '../src/core/importer'
const m='2026-12',next='2027-01'
const goals=[{name:'Ahorro',target:3000,saved:0},{name:'Deudas',target:22000,saved:0}]
const create=()=>template(demo(),m,0,goals)
test('reasignación sin crear movimientos, persistencia y avance independiente',()=>{
  const a=mark(create(),m,0,0,3000)
  const b=mark(mark(a,m,0,0,0),m,0,1,25000)
  expect(b.entries).toHaveLength(0)
  expect(balances(b).total).toBe(balances(a).total)
  expect(()=>mark(b,m,0,0,1)).toThrow()
  const c=cycle(native(JSON.parse(JSON.stringify(b))),m)!
  expect(c.rounds[0]![1]!.saved).toBe(25000)
  expect(c.rounds[1]).toEqual(goals)
  expect(cycle(a,m)!.rounds[0]![0]!.saved).toBe(3000)
})
test('cambiar deudas desde ronda 3 preserva lo anterior y enero inicia vacío',()=>{
  const a=mark(create(),m,1,1,12500)
  const changed=[{...goals[1]!,target:18000},goals[0]!]
  const b=template(a,m,2,changed)
  expect(cycle(b,m)!.rounds[1]).toEqual(cycle(a,m)!.rounds[1])
  expect(cycle(b,m)!.rounds[3]).toEqual(changed)
  expect(cycle(b,next)!.rounds).toEqual(Array(4).fill(changed))
  const c=template(b,next,0,goals)
  expect(cycle(c,m)).toEqual(cycle(b,m))
})
test('protege aportaciones, nombres y estructura de cuatro rondas',()=>{
  const a=mark(create(),m,1,1,12500)
  expect(()=>template(a,m,1,[goals[0]!])).toThrow()
  expect(()=>template(a,m,1,[goals[1]!,goals[1]!])).toThrow()
  expect(()=>native({...a,cycles:[{month:m,rounds:[goals]}]})).toThrow()
})
