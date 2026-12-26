import {expect,test} from 'vitest'
import {balances,demo,update,validate} from '../src/core/ledger'
import {createLoan,exceeds,monthly,policy,progress,schedule,settle,undo,type LoanType} from '../src/core/loans'
const jan='2027-01-31',feb='2027-02-15',acc='Efectivo'
function open(type:LoanType='Me prestaron',final=100000,count=0){
  return createLoan(demo(),{type,final,plan:count?schedule(final,count,jan,'Mensual'):[]},'mom',jan,100000,acc,'')
}
test('el préstamo del 31 y el abono del 15 caen en meses distintos',()=>{
  const b=open(),s=b.entries[0]!,n=settle(b,s,feb,50000,acc,0)
  expect(monthly(n,'2027-01')).toMatchObject({debt:100000,received:100000,income:0,expense:0,flow:100000})
  expect(monthly(n,'2027-02')).toMatchObject({debt:50000,paid:50000,returned:50000,expense:0,flow:-50000,total:50000})
  expect(progress(n,s).remaining).toBe(50000)
  expect(balances(n).available).toBe(66500)
  expect(()=>update(n,s.id)).toThrow()
})
test('intereses separados y fecha de fin de mes',()=>{
  const b=open('Me prestaron',105000,3),s=b.entries[0]!,n=settle(b,s,feb,50000,acc,5000)
  expect(progress(n,s).capital).toBe(55000)
  expect(monthly(n,'2027-02')).toMatchObject({paid:50000,returned:45000,expense:5000,total:50000})
  expect(progress(n,s).dues.map(d=>d.date)).toEqual(['2027-02-28','2027-03-31','2027-04-30'])
  expect(monthly(n,'2027-03').due).toBe(20000)
  expect(()=>settle(n,s,feb,55000,acc,1)).toThrow()
})
test('abonos parciales y anticipos FIFO, sin duplicar compromisos',()=>{
  const b=open('Me prestaron',100000,10),s=b.entries[0]!,n=settle(b,s,feb,4000,acc,0)
  expect(progress(n,s).dues[0]?.remaining).toBe(6000)
  expect(monthly(n,'2027-02').total).toBe(10000)
  const a=settle(n,s,feb,16000,acc,0)
  expect(progress(a,s).dues.filter(x=>!x.remaining)).toHaveLength(2)
  expect(monthly(a,'2027-03').total).toBe(0)
  expect(schedule(10000,3,jan,'Semanal').map(d=>d.cents)).toEqual([3334,3333,3333])
})
test('compensar no modifica el efectivo y se revierte en par',()=>{
  const b=open(),s=b.entries[0]!
  const both=createLoan(b,{type:'Yo presté',final:25000,plan:[]},'mom',jan,25000,acc,'')
  const other=both.entries[0]!,n=settle(both,s,feb,10000,'',0,other)
  expect(progress(n,s).remaining).toBe(90000)
  expect(progress(n,other).remaining).toBe(15000)
  expect(balances(n).available).toEqual(balances(both).available)
  expect(undo(n,n.entries[0]!).entries).toEqual(both.entries)
  expect(()=>validate({...n,entries:n.entries.slice(1)})).toThrow()
})
for(const t of ['Compra financiada','Pagaron por mí'] as const)test(t+' reconoce gasto una sola vez',()=>{
  const b=open(t),s=b.entries[0]!,n=settle(b,s,feb,50000,acc,0)
  expect(monthly(n,'2027-01')).toMatchObject({flow:0,expense:100000})
  expect(monthly(n,'2027-02')).toMatchObject({flow:-50000,expense:0})
})
test('pago por otra persona y devolución con excedente',()=>{
  const b=open('Pagué por alguien'),s=b.entries[0]!
  expect(monthly(b,'2027-01')).toMatchObject({flow:-100000,expense:0})
  expect(()=>settle(b,s,feb,105000,acc,0)).toThrow()
  const n=settle(b,s,feb,105000,acc,0,undefined,5000)
  expect(monthly(n,'2027-02')).toMatchObject({flow:105000,income:5000})
  expect(progress(n,s).remaining).toBe(0)
})
test('límite mensual con fijos y fechas personalizadas',()=>{
  const b=demo(),p=policy(b)
  expect(p).toMatchObject({limit:50000,mode:'Informativo'})
  const n=createLoan(b,{type:'Me prestaron',final:80000,plan:[{date:feb,cents:45000},{date:'2027-03-10',cents:35000}]},'mom',jan,80000,acc,'')
  expect(exceeds(b,n)).toBeUndefined()
  n.policy={...p,rules:[{name:'Meli+',cents:10000,start:'2027-02',end:'2027-02'}]}
  expect(exceeds(b,n)).toBe('2027-02')
  expect(monthly(n,'2027-03').total).toBe(35000)
  expect(()=>createLoan(b,{type:'Me prestaron',final:80000,plan:[{date:feb,cents:45000}]},'mom',jan,80000,acc,'')).toThrow()
})
