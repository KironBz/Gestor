import {test,expect} from 'vitest'
import {demo,balances,update} from '../src/core/ledger'
import {saveGoal,contribute,report,type SavingGoal} from '../src/core/goals'
import {native} from '../src/core/importer'
import {template,mark} from '../src/core/rounds'
const g:SavingGoal={id:'l',name:'Laptop',target:10000,priority:1,completed:false,archived:false,active:true}
test('cinco activas y deseos sin precio',()=>{
  let b=demo()
  for(let i=0;i<5;i++)b=saveGoal(b,{...g,id:String(i)})
  expect(()=>saveGoal(b,g)).toThrow()
  expect(saveGoal(b,{...g,target:0,active:false}).goals).toHaveLength(6)
  expect(()=>saveGoal(demo(),{...g,target:0})).toThrow()
})
test('avances manuales, historial, ritmo y JSON',()=>{
  const a=contribute(saveGoal(demo(),g),g,{date:'2025-01-02',cents:2500,note:'Inicio'})
  expect(report(a,a.goals![0]!,'2025-01-20').estimate).toBeUndefined()
  const b=contribute(a,a.goals![0]!,{date:'2025-01-10',cents:2500,note:''})
  expect(report(b,b.goals![0]!,'2025-01-20')).toMatchObject({saved:5000,estimate:'2025-02-17'})
  expect(balances(b).total).toBe(16500)
  expect(native(JSON.parse(JSON.stringify(b))).goals).toEqual(b.goals)
  expect(()=>contribute(b,b.goals![0]!,{date:'2025-01-12',cents:-6000,note:''})).toThrow()
})
test('reparto se ajusta al desmarcar y nunca duplica la cuenta',()=>{
  const m='2025-01'
  const a=mark(template(demo(),m,0,[{name:'Ahorro',target:10000,saved:0}]),m,0,0,5000)
  const linked={...g,destination:'Ahorro',since:m}
  expect(report(a,linked).saved).toBe(5000)
  expect(report(mark(a,m,0,0,0),linked).saved).toBe(0)
  const real={...linked,account:'cashbag'}
  const b=update(saveGoal(a,real),'x',{id:'x',kind:'Transferencia',date:'2025-01-05',cents:3000,account:'Efectivo',to:'cashbag',category:'Transferencia',title:'',note:''})
  expect(report(b,real)).toMatchObject({saved:3000,marked:5000})
  expect(()=>saveGoal(b,{...real,id:'dup',destination:undefined})).toThrow()
  expect(()=>saveGoal(b,{...linked,id:'other'})).toThrow()
  expect(()=>saveGoal(a,{...g,account:'held'})).toThrow()
})
test('metas antiguas pendientes se conservan como deseos',()=>{
  const {active,...old}=g
  const b=native({...demo(),goals:[old]})
  expect(b.goals?.[0]?.active).toBeUndefined()
})
