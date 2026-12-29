import {test,expect} from 'vitest'
import {demo,balances} from '../src/core/ledger'
import {native} from '../src/core/importer'
import {mathAudit} from '../src/core/mathAudit'
import {monthly,settle} from '../src/core/loans'
import {saveService,register,type Service} from '../src/core/subscriptions'
import {mark,cycle,template} from '../src/core/rounds'
import {applyPlan,proposal,type PlanLink} from '../src/core/servicePlan'
const s:Service={id:'A',name:'Ejemplo',start:'2025-01-15',category:'Ocio',account:'Efectivo',cents:19800,benefits:[],skips:[],every:1}
const m='2030-01'
const link:PlanLink={destination:'Suscripciones',unit:1,all:true,ids:[],reserves:[]}
test('242 entre 4, redondeo tras sumar, un servicio y rondas protegidas',()=>{
  const b=saveService(saveService(demo(),s),{...s,name:'Otro servicio',id:'B',cents:4400,end:m})
  expect(proposal(b,m,link).target).toBe(6050)
  expect(proposal(b,m,{...link,unit:500}).target).toBe(6500)
  expect(proposal(b,m,{...link,all:false,ids:['B']}).target).toBe(1100)
  expect(proposal(b,'2030-02',link).target).toBe(4950)
  const a=template(b,m,0,[{name:'Ahorro',target:500,saved:0}])
  const next=applyPlan(a,m,link)
  expect(native(JSON.parse(JSON.stringify(next))).cycles).toEqual(next.cycles)
  expect(cycle(next,m)?.rounds[2]![1]?.target).toBe(6050)
  expect(()=>applyPlan(mark(next,m,2,0,100),m,link)).toThrow(/avances/)
  expect(()=>applyPlan(next,m,{...link,destination:'Duplicado'})).toThrow()
})
test('La parte asignada a una anualidad se limita al saldo real compartido',()=>{
  const base=demo()
  base.items.find(a=>a.id==='subs')!.initial=50000
  const a={...s,every:12,start:'2030-07-05',cents:120000}
  const b=saveService(saveService(base,a),{...a,id:'B',name:'Segunda anualidad'})
  const reserve={series:'A',date:a.start,pocket:'subs',cents:12000}
  const l={...link,reserves:[reserve]}
  const p=proposal(b,m,l)
  expect(p.lines.map(x=>x.monthly)).toEqual([18000,20000])
  expect(()=>proposal(b,m,{...l,reserves:[reserve,{...reserve,series:'B',cents:39000}]})).toThrow(/saldo/)
  expect(balances(b).balance).toEqual(balances(base).balance)
})
for(const mode of ['fixed','percent'] as const)test('Pago compartido '+mode,()=>{
  const a={...s,cents:30000,sharing:{mode,basis:'mine' as const,people:[{person:'mom',value:mode==='fixed'?15000:5000}]}}
  const b=saveService(demo(),a)
  expect(proposal(b,m,link).monthly).toBe(15000)
  expect(monthly(b,'2025-01').total).toBe(15000)
  const c=register(b,a,'2025-01',s.start,'300',s.account)
  expect(c.entries.find(e=>e.parts)?.parts).toHaveLength(2)
  expect(monthly(c,'2025-01')).toMatchObject({credit:15000,total:15000,expense:15000})
  expect(mathAudit(c,'2025-01').failed).toEqual([])
  expect(native(JSON.parse(JSON.stringify(c))).entries).toHaveLength(2)
})
test('La deuda con otra persona no retira dinero ni duplica el compromiso',()=>{
  const a={...s,sharing:{mode:'owed' as const,basis:'total' as const,people:[{person:'mom',value:1}]}}
  const b=saveService(demo(),a)
  const c=register(b,a,'2025-01',s.start,'80',s.account)
  expect(balances(c).balance).toEqual(balances(b).balance)
  expect(monthly(c,'2025-01')).toMatchObject({debt:8000,total:8000,expense:8000})
  expect(mathAudit(c,'2025-01').failed).toEqual([])
  const d=settle(c,c.entries[0]!,'2025-01-16',8000,s.account,0)
  expect(monthly(d,'2025-01')).toMatchObject({debt:0,total:8000})
})
test('Tarjeta, ponderación y fecha de pago',()=>{
  const base=demo()
  base.items.push({id:'cc',type:'account',nature:'Crédito',name:'Banco',initial:0,emoji:'💳',color:'#406090',card:{limit:1000000,cut:22,pay:10,since:'2025-01-01',issuer:'',digits:'',network:'',status:'Activa',minimums:{}}})
  const a={...s,account:'cc',cents:30000,sharing:{mode:'fixed' as const,basis:'weighted' as const,people:[{person:'mom',value:20000}]}}
  const b=saveService(base,a)
  expect(proposal(b,m,link).monthly).toBe(25000)
  const c=register(b,a,'2025-01',s.start,'300',a.account)
  for(const x of [b,c]){
    expect(monthly(x,'2025-02').total).toBe(25000)
    expect(mathAudit(x,'2025-02').failed).toEqual([])
  }
})
