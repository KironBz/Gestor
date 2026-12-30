import {test,expect} from 'vitest'
import {demo,balances,update,find,type Book} from '../src/core/ledger'
import {advice,applyAdvice,distribute} from '../src/core/roundAdvice'
import {register,saveService,type Service} from '../src/core/subscriptions'
import {createLoan,schedule,settle} from '../src/core/loans'
import {native} from '../src/core/importer'
import {cycle,mark,template,total} from '../src/core/rounds'
import {applyPlan} from '../src/core/servicePlan'
const m='2030-01'
const service:Service={id:'s',account:'mp',name:'Meli',start:'2025-01-10',every:1,cents:19800,benefits:[],skips:[],category:'Ocio'}
function bank(b:Book){
 b.items.push({id:'cc',name:'Plata',type:'account',nature:'Crédito',initial:0,color:'#123456',emoji:'💳',card:{cut:20,pay:5,limit:100000,status:'Activa',issuer:'',network:'',digits:'',minimums:{},since:'2024-12-01'}})
 return b
}
test('pago de tarjeta y renovación capturada no vuelven a proponerse',()=>{
 const s={...service,account:'cc',end:'2025-01'}
 const b=saveService(bank(demo()),s)
 expect(advice(b,'2025-01','2025-01-01').lines).toHaveLength(0)
 expect(advice(b,'2025-02','2025-01-01').lines).toMatchObject([{name:'Suscripciones',cents:19800}])
 const charged=register(b,s,'2025-01','2025-01-10','198','cc')
 expect(advice(charged,'2025-02','2025-02-01').lines).toMatchObject([{name:'Tarjetas',cents:19800}])
 const paid=update(charged,'p',{id:'p',date:'2025-02-01',account:'mp',kind:'Transferencia',to:'cc',title:'',note:'',category:'Transferencia',cents:19800})
 expect(advice(paid,'2025-02','2025-02-02').lines).toEqual([])
})
test('solo pagos pendientes, sin sumar cobros, con metas por fecha y prioridad',()=>{
 const l={type:'Me prestaron' as const,final:60000,plan:schedule(60000,3,'2025-01-02','Mensual')}
 const b=createLoan(demo(),l,'mom','2025-01-02',60000,'mp','Libro')
 const after=settle(b,b.entries[0]!,'2025-02-01',5000,'mp',0)
 const c=createLoan(after,{...l,type:'Yo presté'},'mom','2025-01-02',60000,'mp','Familia')
 c.goals=[{id:'a',name:'Tablet',due:'2025-06-30',active:true,archived:false,completed:false,target:70000,priority:1,history:[{date:'2025-01-01',cents:10000,note:''}]}]
 expect(advice(c,'2025-02','2025-02-02').lines).toMatchObject([{name:'Préstamos',cents:15000},{name:'Tablet',cents:12000}])
 expect(advice(c,'2025-03','2025-03-03').lines[0]!.cents).toBe(35000)
})
test('anualidad con reserva, grupo y redondeo conservados',()=>{
 const b=demo()
 find(b,'subs').initial=12000
 const s={...service,start:'2030-07-10',every:12,cents:120000}
 const c=applyPlan(saveService(b,s),m,{all:true,unit:500,ids:[],destination:'Streaming',reserves:[{series:'s',date:s.start,pocket:'subs',cents:12000}]})
 const a=advice(c,m,'2029-12-02')
 expect(a.lines).toMatchObject([{name:'Streaming',cents:18000,unit:500}])
 const next=native(JSON.parse(JSON.stringify(applyAdvice(c,m,25000,a.lines))))
 expect(cycle(next,m)!.rounds[0]![0]).toMatchObject({name:'Streaming',target:4500})
 expect(cycle(next,m)!.links).toEqual(cycle(c,m)!.links)
 expect(balances(next).balance).toEqual(balances(c).balance)
})
test('los centavos caben en cada ronda y el redondeo avisa si hay déficit',()=>{
 const lines=[{name:'A',cents:101,unit:1},{name:'B',cents:103,unit:1}]
 const result=distribute(51,lines)
 expect(result.rounds.map(r=>total(r,'target'))).toEqual([51,51,51,51])
 expect(result.free).toBe(0)
 expect(distribute(51,lines,100)).toMatchObject({extra:596,free:-596})
 expect(()=>applyAdvice(demo(),m,51,lines,100)).toThrow(/supera/)
})
test('solo aplica al mes elegido, en cero y sin sustituir avances',()=>{
 const b=template(demo(),'2029-12',0,[{name:'Transporte',target:5000,saved:0}])
 const a=applyAdvice(b,m,25000,[{name:'Curso',cents:5000,unit:1}])
 expect(cycle(a,'2029-12')).toEqual(cycle(b,'2029-12'))
 expect(a.entries).toEqual([])
 expect(cycle(a,m)!.rounds.every(r=>total(r,'saved')===0&&total(r,'target')===25000)).toBe(true)
 expect(()=>applyAdvice(mark(a,m,2,0,100),m,25000,[])).toThrow(/avances/)
 expect(()=>applyAdvice(b,'2020-01',25000,[])).toThrow()
})
