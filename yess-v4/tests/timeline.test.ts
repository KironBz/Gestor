import {test,expect} from 'vitest'
import {demo,validate} from '../src/core/ledger'
import {createLoan,schedule,settle} from '../src/core/loans'
import {range,dayBalance,timeline,totalsFor,outlook} from '../src/core/timeline'
import {schoolTotal} from '../src/core/projection'
const jan='2025-01-31',feb='2025-02-15',end='2025-02-28'
test('semana configurable, semestre y año bisiesto',()=>{
  expect(range('2024-02-14','month',false).end).toBe('2024-02-29')
  expect(range(feb,'week',true).start).toBe('2025-02-10')
  expect(range(feb,'week',false).start).toBe('2025-02-09')
  expect(range('2025-07-01','half',false)).toEqual({start:'2025-07-01',end:'2025-12-31'})
})
test('pago anticipado registrado una vez y fecha de vencimiento cubierta',()=>{
  const a=createLoan(demo(),{type:'Me prestaron',final:100000,plan:schedule(100000,2,jan,'Mensual')},'mom',jan,100000,'Efectivo','')
  const b=settle(a,a.entries[0]!,feb,50000,'Efectivo',0)
  const rows=timeline(b,feb,end,feb)
  expect(rows).toMatchObject([{date:feb,state:'real'},{date:end,state:'done'}])
  expect(totalsFor(rows)).toMatchObject({expense:50000,pay:0})
  expect(dayBalance(b,feb).accounts).toHaveLength(1)
})
test('evento de varios días afecta una vez al cierre y suspende clases',()=>{
  const b=demo()
  b.calendarPlans=[{id:'1',date:'2025-02-17',end:'2025-02-18',title:'Salida',kind:'Evento',cents:20000,noSchool:true}]
  validate(JSON.parse(JSON.stringify(b)))
  expect(totalsFor(timeline(b,feb,end,feb)).pay).toBe(20000)
  expect(outlook(b,feb,end,feb)?.close).toBe(-3500)
  expect(schoolTotal({begin:'2025-02-17',end:'2025-02-19',daily:5000,travel:1000,weekdays:[1,2,3],changes:[],name:'',start:'2025-02',months:1,rate:0,limit:0,collection:'',small:0,useHistory:false},b).days).toBe(1)
  expect(b.entries).toHaveLength(0)
  b.calendarPlans[0]!.end='2025-02-30'
  expect(()=>validate(b)).toThrow()
})
test('resguardos no aparecen en la actividad ni en las cuentas del día',()=>{
  const b=demo()
  b.entries.push({id:'x',kind:'Gasto',title:'Ajeno',note:'',cents:100,account:'held',date:feb,category:'Otro'})
  expect(timeline(b,feb,end,feb)).toHaveLength(0)
  expect(dayBalance(b,feb).accounts).toEqual([])
})
