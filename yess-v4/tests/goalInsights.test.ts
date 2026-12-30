import {test,expect} from 'vitest'
import {demo,find,today} from '../src/core/ledger'
import {native} from '../src/core/importer'
import {saveGoal,type SavingGoal} from '../src/core/goals'
import {timing,goalStats,shopping} from '../src/core/goalInsights'
import {template,mark,setClosed} from '../src/core/rounds'
import {saveService,register} from '../src/core/subscriptions'
import type {Plan} from '../src/core/projection'
const day='2026-12-30'
const g:SavingGoal={id:'a',name:'Kit',active:true,target:10000,priority:1,archived:false,completed:false}
test('calendario de reparto omite avances y meses cerrados, exige ahorro para la fecha',()=>{
 const a=template(demo(),'2026-12',0,[{name:'Ahorro',target:2500,saved:0}])
 const b=setClosed(mark(a,'2026-12',0,0,2500),'2026-12',true,day)
 const x={...g,destination:'Ahorro',since:'2026-12',due:'2027-01-13'}
 expect(timing(b,x,day)).toMatchObject({weekly:3750,planDate:'2027-01-15',late:true})
 expect(timing(b,{...x,due:day},day).weekly).toBeUndefined()
 expect(timing(b,{...x,history:[{date:'2026-12-12',cents:200,note:''},{date:'2026-12-19',cents:300,note:''}]},day).estimate).not.toBe('2027-01-15')
})
test('historial y JSON conservan objetivos, fechas y notas sin cambios de prioridad',()=>{
 const b=saveGoal(demo(),{...g,buyAt:8000,note:'Escuela'})
 const x=b.goals![0]!
 const c=saveGoal(b,{...x,priority:7,target:8000,due:day,note:'Laboratorio'})
 const y=native(JSON.parse(JSON.stringify(c))).goals![0]!
 expect(y.startedOn).toBe(today())
 expect(y.prices?.map(x=>x.cents)).toEqual([10000,8000])
 expect(y.changes?.map(x=>x.text)).toEqual(['Nota · Escuela','Precio objetivo · $80.00','Fecha deseada · '+day,'Nota · Laboratorio'])
 expect(()=>native({...c,goals:[{...y,buyAt:-1}]})).toThrow()
})
test('regalos, compra rebajada, duración conocida, meta antigua y 60 días sin avance',()=>{
 const b=demo()
 b.entries=[{id:'tx',account:'Efectivo',kind:'Gasto',date:day,cents:8500,title:'Kit',category:'Otro',note:''}]
 b.goals=[{...g,startedOn:'2026-09-01'},{...g,id:'b',active:false,startedOn:'2026-12-20',acquisition:{expense:'tx'}},
 {...g,id:'c',active:false,acquisition:{gift:day}},{...g,id:'d',active:false,completed:true}]
 const s=goalStats(b,day)
 expect(s.idle).toEqual(['Kit'])
 expect(s.undated).toBe(1)
 expect(s.years.get('2026')).toMatchObject({count:2,cash:1,gifts:1,savings:1500,durations:[10]})
})
test('margen individual excluye ahorro reservado y ajeno, no duplica renovación y permite simular ingresos',()=>{
 const b=demo()
 find(b,'cashbag').initial=90000
 b.goals=[{...g,account:'mp',sources:[{account:'mp',mode:'fixed',value:4000}]},
 {...g,id:'w',active:false,target:9000},{...g,id:'z',active:false,target:7000}]
 const sub={id:'s',name:'Meli',start:'2027-01-03',account:'mp',category:'Ocio',every:1,cents:5000,benefits:[],skips:[]}
 const n=saveService(b,sub)
 const x=shopping(n,day)
 expect(x).toMatchObject({startCash:12500,margin:7500,commitments:5000,end:'2027-01-31'})
 expect(x.wishes.map(x=>x.id)).toEqual(['z'])
 const p:Plan={name:'Clases',start:'2026-12',months:2,begin:'2026-12-31',end:'2026-12-31',weekdays:[4],daily:5000,travel:1000,small:0,rate:0,collection:'',useHistory:false,limit:0,changes:[]}
 expect(shopping(n,day,p).margin).toBe(11500)
 const more={...n,goals:n.goals!.map(x=>x.active?{...x,target:17500}:x)}
 expect(shopping(more,day).opportunities[0]?.date).toBeUndefined()
 expect(shopping(more,day,{...p,daily:8000}).opportunities[0]?.date).toBe('2026-12-31')
 const earlier={...sub,start:'2025-01-03'}
 const unpaid=saveService(b,earlier)
 expect(shopping(unpaid,'2025-01-03')).toMatchObject({pending:5000,commitments:10000,margin:2500})
 const paid=register(unpaid,earlier,'2025-01','2025-01-03','50','Efectivo')
 expect(shopping(paid,'2025-01-03')).toMatchObject({pending:0,commitments:5000,margin:2500})
})
