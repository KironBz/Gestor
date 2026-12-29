import {test,expect} from 'vitest'
import {demo,balances,update} from '../src/core/ledger'
import {monthly,policy,undo,settle,progress} from '../src/core/loans'
import {native} from '../src/core/importer'
import {saveService,scheduleDate,register,stopService,omit,type Service} from '../src/core/subscriptions'
const s:Service={id:'s',name:'Meli+',start:'2025-01-31',category:'Ocio',account:'Efectivo',cents:10000,benefits:['Disney+'],skips:[],every:1}
const m='2025-01',feb='2025-02'
test('beneficio incluido, fin de mes, omisión y baja',()=>{
  const b=saveService(demo(),s)
  expect(scheduleDate(s,feb)).toBe('2025-02-28')
  expect(scheduleDate(s,'2025-03')).toBe('2025-03-31')
  expect(monthly(b,m)).toMatchObject({expense:0,total:10000})
  expect(monthly(omit(b,s,m),m).total).toBe(0)
  expect(monthly(stopService(b,s,feb),feb).total).toBe(0)
  expect(scheduleDate({...s,every:12},feb)).toBe('')
})
test('importe real, versión nueva y JSON',()=>{
  const b=register(saveService(demo(),s),s,m,s.start,'90',s.account)
  expect(monthly(b,m)).toMatchObject({expense:9000,total:9000})
  expect(()=>register(b,s,m,s.start,'90',s.account)).toThrow()
  expect(()=>stopService(b,s,m)).toThrow()
  const next=saveService(b,{...s,id:'n',start:'2025-02-15',cents:8000},s)
  const copy=native(JSON.parse(JSON.stringify(next)))
  expect(monthly(copy,m).total).toBe(9000)
  expect(monthly(copy,feb).total).toBe(8000)
})
test('adelanto en efectivo, deuda vinculada y reversión',()=>{
  const b=register(saveService(demo(),s),s,m,s.start,'100',s.account,'mom')
  expect(balances(b).total).toBe(6500)
  expect(monthly(b,m)).toMatchObject({total:10000,expense:0,credit:10000})
  const opening=b.entries.find(e=>e.loan?.opening)!
  expect(progress(b,opening).remaining).toBe(10000)
  const paid=settle(b,opening,'2025-02-01',10000,s.account,0)
  expect(balances(paid).total).toBe(16500)
  expect(progress(paid,opening).remaining).toBe(0)
  expect(monthly(paid,feb).income).toBe(0)
  expect(()=>undo(paid,opening)).toThrow()
  expect(undo(b,opening).entries).toHaveLength(0)
})
test('tarjeta después del corte, cargo ponderado una sola vez',()=>{
  const b=demo()
  b.items.push({id:'cc',type:'account',nature:'Crédito',name:'Banco',initial:0,emoji:'💳',color:'#406090',card:{limit:1000000,cut:22,pay:22,since:'2025-01-01',issuer:'',digits:'',network:'',status:'Activa',minimums:{}}})
  const card={...s,account:'cc',person:'mom'}
  const a=saveService(b,card)
  for(const x of [a,register(a,card,m,s.start,'100','cc','mom')]){
    expect(monthly(x,feb).total).toBe(0)
    expect(monthly(x,'2025-03')).toMatchObject({actual:10000,total:7500})
  }
})
test('convertir fijo conserva el mes anterior',()=>{
  const b=demo()
  b.policy={...policy(b),rules:[{name:s.name,cents:9500,start:'2024-12'}]}
  expect(()=>saveService(b,s)).toThrow()
  const x=saveService(b,s,undefined,0)
  expect(monthly(x,'2024-12').total).toBe(9500)
  expect(monthly(x,m).total).toBe(10000)
})
test('vincular movimiento existente sin duplicar el saldo',()=>{
  const b=update(saveService(demo(),s),'old',{id:'old',account:s.account,date:s.start,kind:'Gasto',category:s.category,title:'Compras',note:'',cents:s.cents})
  const a=register(b,s,m,s.start,'100',s.account,undefined,'old')
  expect(a.entries).toHaveLength(1)
  expect(a.entries[0]?.renewal?.period).toBe(m)
  expect(balances(a).balance).toEqual(balances(b).balance)
})

import {periods,status,nextDue,suggested} from '../src/core/subscriptions'
import {calendar} from '../src/core/calendar'
import {mathAudit} from '../src/core/mathAudit'
test('16.4.1 · cinco cobros semanales, edición y JSON sin cambiar el primero',()=>{
  const weekly={...s,start:'2025-01-01',days:7}
  const dates=periods(weekly,m).map(p=>p.period)
  expect(dates).toEqual([1,8,15,22,29].map(d=>'2025-01-'+String(d).padStart(2,'0')))
  const b=register(saveService(demo(),weekly),weekly,weekly.start,weekly.start,'90',weekly.account)
  const next=saveService(b,{...weekly,id:'w2',start:'2025-01-08',cents:5000},weekly)
  const copy=native(JSON.parse(JSON.stringify(next)))
  expect(copy.entries).toEqual(b.entries)
  expect(monthly(copy,m).total).toBe(29000)
  expect(calendar(copy,'2025-01-01','2025-01-31','2025-01-01')).toHaveLength(4)
  expect(mathAudit(copy,m).failed).toEqual([])
})
test('16.4.1 · pausa, prueba, cambio de precio y cancelación manual',()=>{
  const promo={...s,trial:s.start,prices:[{from:'2025-02-01',cents:4400}],state:'Pendiente de cancelar' as const,cancel:'2025-02-20'}
  const b=saveService(demo(),promo)
  expect(monthly(b,m).total).toBe(0)
  expect(monthly(b,feb).total).toBe(4400)
  expect(monthly(b,'2025-03').total).toBe(4400)
  expect(status({...promo,state:'Activa'},s.start)).toBe('En prueba')
  expect(periods({...promo,state:'Pausada'},feb)).toEqual([])
  expect(periods({...promo,state:'Cancelada'},feb)).toEqual([])
  expect(nextDue({...s,every:12},'2025-02-01')).toBe('2026-01-31')
  expect(()=>saveService(demo(),{...s,days:0})).toThrow()
})
test('16.4.1 · ingresos y promedio fuera de los compromisos',()=>{
  const inc={...s,type:'Ingreso recurrente' as const,mode:'Promedio' as const}
  let b=saveService(demo(),inc)
  expect(monthly(b,m).total).toBe(0)
  b=register(b,inc,m,s.start,'50',s.account)
  b=register(b,inc,feb,'2025-02-28','40',s.account)
  expect(monthly(b,m)).toMatchObject({income:5000,total:0})
  expect(mathAudit(b,m).failed).toEqual([])
  expect(suggested(b,inc,'2025-03-31')).toBe(4500)
})
