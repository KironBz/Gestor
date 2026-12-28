import {expect,test} from 'vitest'
import {balances,demo,update,validate,type Entry,type Book} from '../src/core/ledger'
import {createLoan,monthly,schedule,settle} from '../src/core/loans'
import {historic,project,schoolTotal,type Plan} from '../src/core/projection'
import {worth} from '../src/core/netWorth'
import {splitPurchase} from '../src/core/split'
import {facts,ratios} from '../src/core/statistics'
import {analysis} from '../src/core/exports'
import {register,saveService} from '../src/core/subscriptions'
import {mathAudit} from '../src/core/mathAudit'
import {mark,template} from '../src/core/rounds'
import {report,saveGoal} from '../src/core/goals'
import {installments} from '../src/core/cards'
import {calendar,totals} from '../src/core/calendar'
import {critical,hidden} from '../src/core/diagnostics'

const day='2025-01-15',end='2025-01-31',m='2025-01'
const e:Entry={id:'a',date:day,account:'Efectivo',kind:'Gasto',cents:1000,category:'Transporte',title:'Metro',note:''}
const plan:Plan={name:'Semestre',start:m,months:6,daily:0,travel:0,begin:'2025-01-06',end:'2025-04-25',
  weekdays:[1,2,3,4,5],rate:50,collection:'',small:0,useHistory:false,limit:50000,changes:[]}
function cardBook(){
  const b=demo()
  b.items.push({type:'account',id:'cc',name:'Plata',nature:'Crédito',color:'#665533',emoji:'💳',initial:0,
    card:{limit:1000000,cut:22,pay:22,since:'2024-01-01',issuer:'',digits:'',network:'',minimums:{},status:'Activa'}})
  return b
}
test('Las subcategorías de transporte también se excluyen del gasto hormiga',()=>{
  const b=demo()
  b.items.push({id:'bus',name:'Camión',emoji:'🚍',color:'#666666',type:'category',parent:'Transporte',scope:'Gasto'})
  const n=update(b,'a',{...e,category:'bus'})
  expect(historic(n,'2025-02-01')).toBe(0)
})
test('El escenario del 50 % reparte el redondeo entre cuotas del mismo préstamo',()=>{
  const n=createLoan(demo(),{type:'Yo presté',final:30003,plan:schedule(30003,3,day,'Mensual')},'mom',day,30003,'Efectivo','')
  const close=(r:number)=>project(n,plan,day,r).days.at(-1)!.close
  expect(close(100)-close(0)).toBe(30003)
  expect(close(50)-close(0)).toBe(15002)
})
test('Un apunte en revisión explica el saldo, pero no es gasto clasificado',()=>{
  const n=update(demo(),'a',{...e,review:'Sin contraparte'})
  expect(monthly(n,m)).toMatchObject({expense:0,income:0,flow:-1000})
  expect(facts(n)).toHaveLength(0)
})
test('El crédito sin calendario sigue siendo deuda y no efectivo',()=>{
  const b=cardBook()
  delete b.items.at(-1)!.card
  const n=update(b,'a',{...e,account:'cc'})
  expect(monthly(n,m)).toMatchObject({expense:1000,debt:1000,flow:0})
  const paid=update(n,'b',{...e,kind:'Transferencia',id:'b',to:'cc',cents:400})
  expect(monthly(paid,m)).toMatchObject({expense:1000,debt:600,flow:-400,paid:400})
})


function audit(b:Book,month=m){
  const before=JSON.stringify(b)
  const result=mathAudit(validate(b),month)
  expect(result.failed).toEqual([])
  expect(JSON.stringify(b)).toBe(before)
  return result
}
test('El reparto marcado y la meta vinculada no duplican la reserva ni el resguardo',()=>{
  const b=update(demo(),'a',{...e,kind:'Transferencia',to:'cashbag',cents:2500})
  const rounds=mark(template(b,m,0,[{name:'Ahorro',target:2500,saved:0}]),m,0,0,2500)
  const g={id:'g',name:'Laptop',type:'Ahorro' as const,priority:1,archived:false,completed:false,active:true,account:'cashbag',destination:'Ahorro',since:m,target:50000}
  const n=saveGoal(rounds,g)
  expect(report(n,g,end)).toMatchObject({saved:2500,marked:2500,missing:47500})
  expect(audit(n).w).toMatchObject({total:16500,available:14000,saved:2500,custody:3500,net:16500})
  expect(balances(n).total).toBe(balances(b).total)
})
test('Compra de 272 con 72 de otra persona y cobro antes de pagar la tarjeta',()=>{
  const n=splitPurchase(cardBook(),{...e,account:'cc',cents:27200},[
    {title:'Yo',category:'Otro',cents:20000},{title:'Mamá',category:'Comida',person:'mom',cents:7200}])
  expect(audit(n).w).toMatchObject({debts:27200,receivable:7200,net:-3500})
  expect(audit(n,'2025-02').period).toMatchObject({actual:27200,total:25400,discount:1800})
  expect(analysis(n,{from:day,to:end})).toMatchObject({gastos:200,ingresos:0})
  const paid=settle(n,n.entries.find(x=>x.loan?.opening)!,end,7200,'Efectivo',0)
  expect(audit(paid,'2025-02').period).toMatchObject({actual:27200,total:27200,credit:0})
  expect(worth(paid).net).toBe(-3500)
})
test('El abono del 15 reduce la cuota de febrero y no se agrega a lo pendiente',()=>{
  const b=createLoan(demo(),{type:'Me prestaron',final:100000,plan:schedule(100000,2,end,'Mensual')},'mom',end,100000,'Efectivo','')
  const n=settle(b,b.entries[0]!,'2025-02-15',50000,'Efectivo',0)
  expect(audit(n,'2025-02').period).toMatchObject({paid:50000,due:0,total:50000,flow:-50000,debt:50000})
  expect(totals(calendar(n,'2025-02-01','2025-03-31','2025-02-15'))).toMatchObject({pay:50000})
  expect(worth(n).net).toBe(16500)
})
test('La suscripción en tarjeta se cuenta una sola vez al vencer',()=>{
  const s={id:'s',name:'Meli+',start:day,end:m,category:'Ocio',account:'cc',cents:9900,benefits:['Disney+'],skips:[],every:1}
  const b=saveService(cardBook(),s)
  expect(audit(b,'2025-02').period.actual).toBe(9900)
  const n=register(b,s,m,day,'99','cc')
  expect(audit(n).period).toMatchObject({expense:9900,flow:0,actual:0})
  expect(audit(n,'2025-02').period).toMatchObject({due:9900,recurring:0,actual:9900})
  expect(project(n,plan,end).days.at(-1)!.close).toBe(6600)
})
test('16 semanas con y sin transporte cubierto, y denominadores de endeudamiento',()=>{
  expect(schoolTotal({...plan,daily:5000})).toEqual({days:80,gross:400000,net:400000})
  expect(schoolTotal({...plan,daily:5000,travel:1000}).net).toBe(320000)
  expect(ratios(50000,100000,20000)).toEqual({normal:.5,real:.625})
  expect(ratios(50000,100000,100000).real).toBeNull()
})
test('Cuotas conservan los centavos al cruzar febrero, fin de año y el día de corte',()=>{
  const card=cardBook().items.at(-1)!.card!
  for(const date of ['2024-01-31','2025-01-31','2025-12-22','2025-12-23'])
    for(const count of [2,3,6,12,24,120])for(const amount of [121,27201,600001]){
      const slices=installments(card,'x',date,amount,count)
      const dues=schedule(amount,count,date,'Mensual')
      expect(slices.reduce((n,s)=>n+s.amount,0)).toBe(amount)
      expect(dues.reduce((n,s)=>n+s.cents,0)).toBe(amount)
      expect(slices.every(s=>s.due>s.cut)).toBe(true)
    }
})
test('El control de tarjetas detecta descuadres y no se puede silenciar',()=>{
  const b=cardBook()
  const a=b.items.at(-1)!
  a.initial=-1000
  a.card!.since='9999-01-01'
  expect(mathAudit(b,m).failed).toContain('cards')
  expect(critical('math')).toBe(true)
  expect(hidden({rule:'math',ids:['cards']},[{rule:'math'}])).toBe(false)
})
test('Cancelar una tarjeta no borra lo que estaba pendiente en un cierre histórico',()=>{
  const b=cardBook()
  b.items.at(-1)!.card!.status='Cancelada'
  b.entries=[{...e,id:'p',kind:'Transferencia',date:'2025-03-01',to:'cc'},{...e,account:'cc'}]
  expect(totals(calendar(b,'2025-02-01','2025-02-28','2025-02-28')).pay).toBe(1000)
  expect(audit(b,'2025-02').period.due).toBe(1000)
  expect(totals(calendar(b,'2025-03-01','2025-03-31','2025-03-31')).pay).toBe(0)
})
