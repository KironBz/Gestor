import {test,expect} from 'vitest'
import {historic,project,schoolTotal,snapshot,type Plan,type WhatIf} from '../src/core/projection'
import {demo,update,type Entry} from '../src/core/ledger'
import {createLoan,settle} from '../src/core/loans'
import {saveService} from '../src/core/subscriptions'
const now='2026-12-27'
const p:Plan={name:'Semestre',start:'2027-01',months:6,daily:5000,travel:0,begin:'2027-01-01',end:'2027-04-22',weekdays:[1,2,3,4,5],rate:100,collection:'',small:0,useHistory:false,limit:50000,changes:[]}
const change:WhatIf={name:'Laptop',kind:'Compra a meses',date:'2027-01-01',end:'',first:'2027-02-01',final:0,count:12,cents:360000}
const income:Entry={id:'a',date:'2027-01-01',account:'Efectivo',kind:'Ingreso',category:'Transporte',title:'',note:'',cents:5000}
test('16 semanas de lunes a viernes y excepciones',()=>{
  expect(schoolTotal(p)).toEqual({days:80,gross:400000,net:400000})
  const plan={...p,travel:1000,changes:[{...change,kind:'Vacaciones' as const,end:'2027-01-07'},{...change,kind:'Cambio de ingreso' as const,cents:6000}]}
  expect(schoolTotal(plan)).toEqual({days:75,gross:450000,net:375000})
})
test('conservar la línea inicial, sustituir pasado y hoy, recalcular mañana',()=>{
  const a=demo(),s=snapshot(a,p,now)
  const b=update(a,'a',{...income,cents:3000})
  const result=project(b,p,'2027-01-04')
  expect(s.original.at(-1)).toBe(416500)
  expect(result.days.at(-1)?.close).toBe(409500)
  expect(result.days[3]!.flows).toHaveLength(0)
  expect(result.days[0]!.flows).toHaveLength(1)
  expect(result.days[4]!.close).toBe(24500)
})
test('meses sin intereses y saldo posterior al semestre sin cambios reales',()=>{
  const b=demo(),copy=JSON.stringify(b)
  const r=project(b,{...p,changes:[change]},now)
  expect(r.beyond).toBe(210000)
  expect(r.days.at(-1)?.close).toBe(266500)
  expect(JSON.stringify(b)).toBe(copy)
})
test('préstamo simulado, compra, suscripción y centavos',()=>{
  const r=project(demo(),{...p,daily:0,changes:[
    {...change,kind:'Préstamo recibido',count:3,cents:10000,final:10100},
    {...change,kind:'Compra de contado',cents:2000},
    {...change,kind:'Suscripción',cents:1000,end:'2027-02-01'}
  ]},now)
  expect(r.days.at(-1)?.close).toBe(12400)
})
test('cobros parciales, vencidos y sin fecha, excluye lo ya cobrado',()=>{
  const a=createLoan(demo(),{type:'Yo presté',final:10000,plan:[]},'mom',now,10000,'Efectivo','')
  const b=settle(a,a.entries[0]!,now,3000,'Efectivo',0)
  expect(project(b,p,now).undated).toBe(7000)
  const amounts=[0,50,100].map(r=>project(b,{...p,collection:'2027-02-01'},now,r).days.at(-1)?.close)
  expect(amounts).toEqual([409500,413000,416500])
})
test('reserva propia no reduce el total y dinero de terceros se excluye',()=>{
  const b=update(demo(),'a',{...income,kind:'Transferencia',to:'cashbag',category:'Transferencia'})
  expect(project(b,p,'2027-01-01').days[0]!.close).toBe(16500)
})
test('hormiga histórico y mensual prorrateado',()=>{
  const b=update(demo(),'a',{...income,kind:'Gasto',category:'Comida',date:'2026-11-10',cents:3000})
  expect(historic(b,now)).toBe(1000)
  expect(project(b,{...p,months:1,daily:0,useHistory:true},now).days.at(-1)?.close).toBe(12500)
})
test('renovación a crédito se paga solo al vencimiento',()=>{
  const b=demo()
  b.items.push({id:'cc',type:'account',name:'Plata',emoji:'💳',initial:0,nature:'Crédito',color:'#225588',card:{limit:1000000,cut:22,pay:22,since:now,network:'',digits:'',issuer:'',minimums:{},status:'Activa'}})
  const a=saveService(b,{id:'s',name:'Meli+',account:'cc',category:'Ocio',start:'2027-01-10',end:'2027-01',every:1,cents:9900,skips:[],benefits:[]})
  const r=project(a,{...p,daily:0},now)
  expect(r.days.filter(d=>d.flows.length).map(x=>x.date)).toEqual(['2027-02-22'])
})
