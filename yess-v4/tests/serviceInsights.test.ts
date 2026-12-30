import {test,expect} from 'vitest'
import {demo} from '../src/core/ledger'
import {saveService,register,omit,type Service} from '../src/core/subscriptions'
import {native} from '../src/core/importer'
import {currentNotices,notices,insights} from '../src/core/serviceInsights'
import {project,type Plan} from '../src/core/projection'
const s:Service={id:'r',name:'Prueba',start:'2025-01-15',account:'Efectivo',category:'Ocio',every:1,benefits:[],skips:[],cents:4400}
const base=saveService(demo(),s)
test('Avisos de cancelación, renovación, promoción y prueba sin duplicar fechas',()=>{
  const sub:Service={...s,trial:'2025-01-05',cancel:'2025-01-31',state:'Pendiente de cancelar',prices:[{from:'2025-02-01',cents:6000}]}
  const b=saveService(demo(),sub)
  expect(notices(b,'2025-01-01','2025-01-31').map(n=>n.date)).toEqual(['2025-01-02','2025-01-12','2025-01-24','2025-01-28','2025-01-29','2025-01-31'])
  expect(currentNotices(b,'2025-01-31').filter(n=>n.label==='Cancelar servicio')).toHaveLength(1)
  expect(currentNotices(omit(b,sub,'2025-01'),'2025-01-13')).toHaveLength(0)
  expect(currentNotices(register(b,sub,'2025-01','2025-01-11','44','Efectivo'),'2025-01-13')).toHaveLength(0)
  const silent=saveService(demo(),{...sub,noticeDays:-1,cancelDays:[],logo:'initials'})
  expect(notices(native(JSON.parse(JSON.stringify(silent))),'2025-01-01','2025-01-31')).toHaveLength(0)
})
test('Diferencia el equivalente anual de cobros hasta mayo y el historial estimado del real',()=>{
  const sub={...s,since:'2024-11-15',end:'2025-05'}
  const b=register(saveService(demo(),sub),sub,'2025-01','2025-01-11','41',s.account)
  const report=insights(b,'2025-01','2025-01-15')
  expect(report.registered).toBe(4100)
  expect(report.prior).toBe(8800)
  expect(report.summary[0]).toMatchObject({annual:52800,future:17600})
})
test('La simulación conserva el cargo ya registrado y omite solo renovaciones desde la fecha elegida',()=>{
  const b=register(base,s,'2025-02','2025-01-15','44',s.account)
  const before=JSON.stringify(b),now='2025-01-19'
  const p:Plan={name:'Prueba',start:'2025-01',months:6,daily:0,travel:0,begin:'2025-01-01',end:'2025-06-30',weekdays:[1],rate:100,collection:'',small:0,useHistory:false,limit:50000,changes:[]}
  const end=(from:string)=>project(b,{...p,cancellations:[{id:s.id,from,name:s.name}]},now).days.at(-1)!.close
  expect(end('2025-02-01')-end('2025-07-01')).toBe(4*4400)
  expect(end('2025-05-16')-end('2025-07-01')).toBe(4400)
  expect(JSON.stringify(b)).toBe(before)
})
