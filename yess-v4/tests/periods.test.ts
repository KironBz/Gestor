import {native} from '../src/core/importer'
import {expect,test} from 'vitest'
import {demo,balances} from '../src/core/ledger'
import {batch,confirmDays,saveTerm,scheduled,summary,type Term} from '../src/core/periods'
import {timeline,totalsFor,outlook} from '../src/core/timeline'
import {schoolTotal} from '../src/core/projection'
const start='2027-01-04',second='2027-01-05',end='2027-04-25'
const t:Term={id:'s',name:'UNAM',school:true,start,end,income:5000,travel:1000,days:[1,2,3,4,5],rates:{},mode:'same',funds:[],account:'Efectivo',category:'Transporte',costCategory:'Transporte',capture:'confirm',joint:true,pin:true,note:'',closed:false,records:{},exceptions:{}}
test('16 semanas sin duplicar el ingreso anterior del simulador',()=>{
 const b=saveTerm(demo(),t)
 expect(summary(b,t,start)).toMatchObject({original:400000,remaining:80000})
 expect(schoolTotal({start:'2027-01',months:4,begin:start,end,weekdays:t.days,daily:5000,travel:1000,rate:0,small:0,limit:0,collection:'',changes:[],name:'',useHistory:false},b)).toMatchObject({days:80,gross:400000,net:320000})
 expect(outlook(b,start,end,'2027-01-03')?.close).toBe(336500)
 expect(b.entries).toHaveLength(0)
})
test('adelanto de importe menor y viaje al día siguiente',()=>{
 const b=confirmDays(demo(),t,[{date:second,early:true,received:3500}],start)
 const p=b.periods![0]!
 expect(b.entries[0]?.date).toBe(start)
 expect(totalsFor(timeline(b,second,second,start))).toMatchObject({collect:0,pay:1000})
 const next=batch(b,p,[second],second)
 expect(next.entries.map(e=>e.date)).toEqual([second,start])
 expect(summary(next,next.periods![0]!,second)).toMatchObject({income:3500,spent:1000,net:2500})
 expect(()=>batch(next,next.periods![0]!,[second],second)).toThrow()
})
test('fondo, lote y ausencia',()=>{
 const p:Term={...t,mode:'fund',funds:['mp'],exceptions:{[second]:{reason:'Festivo',attend:false,income:0,travel:0}}}
 const b=batch(demo(),p,[start,second,'2027-01-06'],'2027-01-06')
 expect(b.entries).toHaveLength(4)
 expect(summary(b,b.periods![0]!,'2027-01-06')).toMatchObject({net:10000,fund:4500,covered:4,lost:5000,attended:2})
 expect(balances(b).total).toBe(24500)
 expect(native(JSON.parse(JSON.stringify(b)))).toEqual(b)
})
test('coincidencia manual y vínculos únicos',()=>{
 const b=demo()
 b.entries.push({id:'a',kind:'Ingreso',date:start,account:'mp',title:'Metro',note:'',cents:4500,category:t.category})
 expect(()=>batch(b,t,[start],start)).toThrow()
 const next=confirmDays(b,t,[{date:start,received:'a'}],start)
 expect(next.entries).toHaveLength(1)
 expect(()=>saveTerm(next,{...next.periods![0]!,id:'b'})).toThrow()
 expect(()=>confirmDays(next,t,[{date:second,received:5000}],start)).toThrow()
})
test('eventos sin clases, excepción explícita y periodo general independiente',()=>{
 const b=demo()
 b.calendarPlans=[{id:'1',date:start,end:second,kind:'Evento',cents:0,noSchool:true,title:'Sin clases'}]
 expect(scheduled(b,t,start).dueIn).toBe(0)
 expect(scheduled(b,{...t,school:false},start).dueIn).toBe(5000)
 expect(scheduled(b,{...t,exceptions:{[start]:{attend:false,income:3000,travel:0,reason:'Virtual'}}},start).dueIn).toBe(3000)
})
