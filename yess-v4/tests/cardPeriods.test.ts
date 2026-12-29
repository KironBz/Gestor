import {test,expect} from 'vitest'
import {demo,update,balances,type Entry,type Item} from '../src/core/ledger'
import {statement,type CardAction} from '../src/core/cards'
import {native} from '../src/core/importer'
import {mathAudit} from '../src/core/mathAudit'
import {monthly} from '../src/core/loans'
const purchase=(id:string,date:string,cents:number,n=1):Entry=>({id,date,kind:'Gasto',account:'cc',cents,title:id,note:'',category:'Otro',
  terms:n===1?undefined:{count:n,fee:0,from:date}})
const payment=(cents:number,date='2025-03-15',cardAction:CardAction='payment'):Entry=>({id:'p',date,cents,cardAction,kind:'Transferencia',account:'Efectivo',to:'cc',category:'Transferencia',title:'Pago',note:''})
function example(){
 const b=demo()
 const a:Item={id:'cc',type:'account',nature:'Crédito',name:'Plata',initial:0,emoji:'💳',color:'#406090',
   card:{limit:300000,cut:20,pay:5,since:'2025-01-01',issuer:'',digits:'',network:'',status:'Activa',minimums:{},confirmed:{'2025-02-20':21000}}}
 b.items.push(a)
 b.entries=[purchase('Plan','2025-03-10',140000,7),purchase('Atraso','2025-02-10',20000)]
 b.entries.unshift(purchase('Comida','2025-03-12',15000))
 return {a,b}
}
test('300 cubren 200 vencidos y 100 abiertos sin adelantar los 1200 restantes',()=>{
 const {a,b}=example()
 const n=update(b,'p',payment(30000))
 const s=statement(n,a,'2025-03-15')
 expect(s.history.get('p')?.parts.map(x=>[x.phase,x.cents])).toEqual([['Vencido',20000],['En curso',10000]])
 expect(s).toMatchObject({overdue:0,billed:0,current:25000,future:120000,credits:0})
 expect(balances(n).balance.cc).toBe(-145000)
 expect(monthly(n,'2025-03').paid).toBe(30000)
 expect(native(JSON.parse(JSON.stringify(n))).entries.length).toBe(4)
 expect(mathAudit(n,'2025-03').failed).toEqual([])
})
test('saldo a favor espera hasta el corte de la cuota y se consume una vez',()=>{
 const {a,b}=example()
 const n=update(b,'p',payment(60000))
 expect(statement(n,a,'2025-03-15')).toMatchObject({credits:5000,future:120000,net:115000})
 expect(statement(n,a,'2025-03-20')).toMatchObject({credits:5000,billed:0,current:20000})
 const s=statement(n,a,'2025-04-20')
 expect(s).toMatchObject({credits:0,billed:15000})
 expect(s.history.get('p')?.applied[0]?.cents).toBe(5000)
 expect(mathAudit(n,'2025-04').failed).toEqual([])
})
test('el día del corte no liquida una mensualidad del próximo periodo',()=>{
 const {a,b}=example()
 const n=update(b,'p',payment(60000,'2025-03-20'))
 expect(statement(n,a,'2025-03-20')).toMatchObject({credits:5000,current:20000})
})
test('adelanto condicionado y devolución al revertir',()=>{
 const {a,b}=example(),p=payment(60000,'2025-03-15','advance')
 expect(()=>update(b,'p',p)).toThrow()
 a.card!.advances=true
 const n=update(b,'p',p)
 expect(statement(n,a,p.date)).toMatchObject({credits:0,future:115000})
 expect(statement(n,a,p.date).history.get('p')?.parts.at(-1)?.phase).toBe('Adelanto')
 expect(statement(update(n,'p'),a,p.date).overdue).toBe(20000)
})
test('depósito y pago facturado se distinguen antes del vencimiento',()=>{
 const {a,b}=example(),d='2025-02-22'
 const deposit=update(b,'p',payment(30000,d,'deposit'))
 expect(monthly(deposit,'2025-02')).toMatchObject({paid:0,flow:-30000})
 expect(mathAudit(deposit,'2025-02').failed).toEqual([])
 expect(statement(deposit,a,d)).toMatchObject({credits:30000,billed:20000})
 const n=update(b,'p',payment(30000,d,'billed'))
 expect(statement(n,a,d).history.get('p')?.parts[0]?.phase).toBe('Facturado')
 expect(statement(n,a,d)).toMatchObject({credits:10000,billed:0})
})
for(const cardAction of ['refund','adjustment','cashback'] as const)test('estadísticas de '+cardAction,()=>{
 const {a,b}=example()
 const n=update(b,'y',{...purchase('y','2025-03-15',1000),kind:'Ingreso',cardAction,category:'Transporte'})
 expect(statement(n,a,'2025-03-15').overdue).toBe(19000)
 expect(monthly(n,'2025-03').income).toBe(cardAction==='cashback'?1000:0)
 expect(mathAudit(n,'2025-03').failed).toEqual([])
})
