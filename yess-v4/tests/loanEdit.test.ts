import {test,expect} from 'vitest'
import {demo,balances,type Entry} from '../src/core/ledger'
import {createLoan,schedule,progress,settle,monthly,undo} from '../src/core/loans'
import {reviseLoan,revisePayment} from '../src/core/loanEdit'
import {changes,reverse} from '../src/core/journal'
import {mathAudit} from '../src/core/mathAudit'
import {purchaseFor} from '../src/core/thirdParty'
import {native} from '../src/core/importer'
const d='2025-01-31',feb='2025-02-20',mar='2025-03-05'
function start(){
 const b=demo()
 b.items.push({...b.items.find(a=>a.id==='mom')!,id:'p',name:'Papá'})
 const n=createLoan(b,{type:'Me prestaron',final:120000,plan:schedule(120000,6,d,'Mensual')},'mom',d,120000,'mp','Curso')
 const e=n.entries[0]!
 return {e,b:settle(n,e,mar,40000,'mp',0)}
}
const data=(e:Entry)=>({account:e.account,title:e.title,person:e.person!,cents:e.cents,final:e.loan!.opening!.final,date:e.date,note:'ejemplo',tagIds:[],plan:e.loan!.opening!.plan})
test('12 meses, cuota parcial, auditoría, JSON y reversión',()=>{
 const {e,b}=start(),m=settle(b,e,feb,5000,'Efectivo',0)
 const n=reviseLoan(m,e.id,{...data(e),plan:schedule(120000,12,d,'Mensual')})
 const s=progress(n,n.entries.find(x=>x.id===e.id)!)
 expect(s.dues.filter(x=>!x.remaining)).toHaveLength(4)
 expect(s.dues[4]!.remaining).toBe(5000)
 expect(s.dues[1]!.date).toBe('2025-03-31')
 expect(s.payments.map(x=>x.date)).toEqual([mar,feb])
 expect(balances(n).balance).toEqual(balances(m).balance)
 expect(mathAudit(n,'2025-02').failed).toEqual([])
 expect(native(JSON.parse(JSON.stringify(n))).entries.length).toBe(3)
 expect(reverse(n,changes(m,n,1)).entries).toEqual(m.entries)
 expect(undo(n,s.payments[0]!).entries).toHaveLength(2)
})
test('corregir el origen recalcula saldos y cambia la persona sin duplicar abonos',()=>{
 const {e,b}=start()
 const n=reviseLoan(b,e.id,{...data(e),account:'Efectivo',cents:60000,final:60000,plan:[],person:'p',title:'Salud'})
 expect(n.entries).toHaveLength(2)
 expect(n.entries.every(x=>x.person==='p'&&x.title==='Salud')).toBe(true)
 expect(balances(n).balance).toMatchObject({mp:-33500,Efectivo:70000})
 expect(()=>reviseLoan(b,e.id,{...data(e),cents:10000,final:10000,plan:[]})).toThrow(/abonos/)
 expect(()=>reviseLoan(b,e.id,{...data(e),date:'2025-04-01'})).toThrow()
 expect(()=>reviseLoan(b,e.id,{...data(e),account:'held'})).toThrow()
})
test('abonos históricos, intereses y eliminación individual',()=>{
 const {e,b}=start()
 const n=reviseLoan(b,e.id,{...data(e),final:125000,plan:[]})
 const m=settle(n,e,feb,20000,'mp',0)
 const id=m.entries[0]!.id
 const z=revisePayment(m,id,{date:'2025-02-10',account:'Efectivo',cents:10000,fee:1000})
 expect(monthly(z,'2025-02').expense).toBe(1000)
 expect(balances(z).balance.Efectivo).toBe(0)
 expect(revisePayment(z,id).entries).toEqual(n.entries)
 expect(()=>revisePayment(z,id,{date:d,account:'mp',cents:100000,fee:0})).toThrow()
 expect(()=>revisePayment(z,e.id)).toThrow()
})
test('cambiar ponderación y calendario personal conserva la deuda de tarjeta',()=>{
 const b=demo()
 b.items.push({id:'cc',name:'Plata',nature:'Crédito',initial:0,emoji:'💳',color:'#006699',type:'account',
    card:{cut:22,pay:22,limit:1000000,since:d,network:'',digits:'',issuer:'',minimums:{},status:'Activa'}})
 const m=purchaseFor(b,{id:'ticket',title:'Pedido',note:'',category:'Otro',account:'cc',kind:'Gasto',date:d,cents:120000,person:'mom',terms:{from:d,count:12,fee:0}},{mode:'inherit'})
 const e=m.entries[0]!
 const n=reviseLoan(m,e.id,{...data(e),weight:50,plan:[]})
 expect(n.entries[1]!.claim?.weight).toBe(50)
 expect(balances(n).balance).toEqual(balances(m).balance)
 expect(()=>reviseLoan(n,e.id,{...data(e),cents:20000})).toThrow()
})
test('una compensación conserva ambas partes al intentar editarla como abono',()=>{
 const {b,e}=start()
 const n=createLoan(b,{type:'Yo presté',final:8000,plan:[]},'mom',d,8000,'Efectivo','Taxi')
 const paired=settle(n,e,mar,4000,'',0,n.entries[0])
 expect(()=>revisePayment(paired,paired.entries[0]!.id)).toThrow(/individuales/)
 expect(()=>reviseLoan(paired,e.id,{...data(e),person:'p'})).toThrow(/compensación/)
 expect(progress(paired,e).remaining).toBe(76000)
})
