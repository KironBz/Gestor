import {test,expect} from 'vitest'
import {demo} from '../src/core/ledger'
import {createLoan,schedule} from '../src/core/loans'
import {liveForecast} from '../src/core/liveForecast'
import {outlook} from '../src/core/timeline'
import {project,type Plan} from '../src/core/projection'
import {saveTerm} from '../src/core/periods'
const now='2026-12-30',end='2027-03-31',first='2027-01-31'
test('tres porcentajes y mismo cierre conservador que el calendario',()=>{
 const b=createLoan(demo(),{type:'Yo presté',final:10000,plan:schedule(10000,2,now,'Mensual')},'mom',now,10000,'Efectivo','')
 const before=JSON.stringify(b)
 const r=liveForecast(b,now,end,0)
 expect(r.alternatives.map(x=>x.close)).toEqual([6500,11500,16500])
 expect(r.close).toBe(outlook(b,now,end,now)?.close)
 expect(JSON.stringify(b)).toEqual(before)
})
test('adelanto de centavos, fin de mes y cuotas fuera del horizonte',()=>{
 const r=liveForecast(demo(),now,end,50,{price:240001,count:4,first})
 expect(r.rows.map(m=>m.fee)).toEqual([0,60001,60000,60000])
 expect(r.rows[2]!.list.at(-1)!.fee).toBe(60000)
 expect(r.negative?.date).toBe(first)
 expect(r.low.close).toBe(16500-180001)
 expect(r.beyond+r.cost).toBe(240001)
 expect(r.rows[1]!.commitments).toBeGreaterThan(r.limit)
})
test('contado sin compromiso, cobro sin plazo solo con fecha y entradas válidas',()=>{
 const b=createLoan(demo(),{type:'Yo presté',final:5000,plan:[]},'mom',now,5000,'Efectivo','')
 expect(liveForecast(b,now,end,100).close).toBe(11500)
 const r=liveForecast(b,now,end,100,{price:3000,count:1,first},first)
 expect(r.close).toBe(13500)
 expect(r.rows[1]!.commitments).toBe(0)
 expect(()=>liveForecast(b,now,end,0,{price:1,count:0,first})).toThrow()
 expect(()=>liveForecast(b,now,now,0)).toThrow()
})
test('un periodo anterior afecta al saldo de apertura y no se duplica',()=>{
 const b=saveTerm(demo(),{id:'s',name:'Semestre',school:true,start:'2027-01-04',end:'2027-02-01',income:5000,travel:1000,days:[1],rates:{},mode:'same',funds:[],account:'Efectivo',category:'Transporte',costCategory:'Transporte',capture:'confirm',joint:true,pin:true,note:'',closed:false,records:{},exceptions:{}})
 const p:Plan={source:'book',name:'Febrero',start:'2027-02',months:1,daily:5000,travel:0,begin:'2027-02-01',end:'2027-02-28',weekdays:[1],rate:100,collection:'',small:0,useHistory:false,limit:50000,changes:[]}
 expect(project(b,p,now).opening).toBe(32500)
 expect(project(b,p,now).days.at(-1)?.close).toBe(36500)
 expect(project(b,{...p,source:'manual'},now).days.at(-1)?.close).toBe(36500)
 expect(project(b,{...p,source:'manual'},now).opening).toBe(16500)
})
