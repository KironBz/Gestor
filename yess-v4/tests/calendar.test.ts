import {test,expect} from 'vitest'
import {demo,update,type Entry} from '../src/core/ledger'
import {createLoan,schedule,settle} from '../src/core/loans'
import {calendar,totals} from '../src/core/calendar'
import {saveService,register,omit,type Service} from '../src/core/subscriptions'
import {purchaseFor} from '../src/core/thirdParty'
const jan='2025-01-01',feb='2025-02-01',end='2025-02-28'
function setup(){
  const b=demo()
  b.items.push({id:'cc',name:'Plata',nature:'Crédito',initial:0,emoji:'💳',color:'#006699',type:'account',
    card:{cut:22,pay:22,limit:1000000,since:jan,network:'',digits:'',issuer:'',minimums:{},status:'Activa'}})
  return b
}
const s:Service={id:'sub',name:'Meli+',cents:9900,account:'cc',start:jan,category:'Ocio',benefits:['Disney+'],every:1,skips:[]}
test('renovación con tarjeta pasa al vencimiento sin sumar el corte',()=>{
  const b=saveService(setup(),s)
  expect(totals(calendar(b,jan,'2025-01-31',jan))).toEqual({pay:0,collect:0,renew:9900})
  const a=register(b,s,'2025-01',jan,'99','cc')
  expect(calendar(a,jan,'2025-01-31',jan).map(e=>e.kind)).toEqual(['cut'])
  expect(totals(calendar(a,feb,end,feb))).toEqual({pay:9900,collect:0,renew:9900})
  const next=omit(a,s,'2025-02')
  expect(totals(calendar(next,feb,end,feb)).renew).toBe(0)
})
test('compras por encargo y pago parcial, importe bancario completo',()=>{
  const charge:Entry={id:'purchase',title:'Regalo',note:'',category:'Otro',account:'cc',kind:'Gasto',date:jan,cents:10000,person:'mom'}
  const a=purchaseFor(setup(),charge,{mode:'inherit'})
  const b=update(a,'pay',{...charge,id:'pay',person:undefined,kind:'Transferencia',category:'Transferencia',account:'Efectivo',to:'cc',cents:3000,date:feb})
  const list=calendar(b,feb,end,feb)
  expect(totals(list)).toEqual({pay:7000,collect:10000,renew:0})
  expect(list.filter(e=>e.kind==='pay')).toHaveLength(1)
})
test('fin de mes, abono anticipado y vencidos separados',()=>{
  const d='2025-01-31'
  const a=createLoan(demo(),{type:'Me prestaron',final:100000,plan:schedule(100000,2,d,'Mensual')},'mom',d,100000,'Efectivo','')
  const b=settle(a,a.entries[0]!,'2025-02-15',50000,'Efectivo',0)
  expect(calendar(b,feb,end,end)).toHaveLength(0)
  const events=calendar(b,'2025-04-01','2025-04-30','2025-04-01',true)
  expect(events).toMatchObject([{kind:'pay',date:'2025-03-31',cents:50000}])
  expect(calendar(b,'2025-04-01','2025-04-30','2025-04-01')).toHaveLength(0)
})
test('sin plazo no se inventa fecha, las metas no cobran',()=>{
  const b=createLoan(demo(),{type:'Yo presté',final:1000,plan:[]},'mom',jan,1000,'Efectivo','')
  b.goals=[{id:'g',name:'Laptop',target:500000,priority:1,active:true,completed:false,archived:false,due:feb}]
  const snapshot=JSON.stringify(b)
  const events=calendar(b,feb,end,feb)
  expect(events.map(e=>e.kind)).toEqual(['goal'])
  expect(totals(events)).toEqual({pay:0,collect:0,renew:0})
  expect(JSON.stringify(b)).toBe(snapshot)
})
test('la agenda conserva renovaciones pendientes de meses pasados',()=>{
  const b=saveService(demo(),{...s,account:'mp',start:'2025-01-31'})
  expect(calendar(b,feb,end,feb,true).map(x=>x.date)).toEqual(['2025-01-31',end])
})
