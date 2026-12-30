import {mathAudit} from '../src/core/mathAudit'
import {test,expect} from 'vitest'
import {demo,update,balances,find,type Item,type Entry} from '../src/core/ledger'
import {drawCommission,statement} from '../src/core/cards'
import {monthly} from '../src/core/loans'
import {saveGoal,report} from '../src/core/goals'
import {worth} from '../src/core/netWorth'
import {facts} from '../src/core/statistics'
import {native} from '../src/core/importer'
const date='2025-12-20'
const draw:Entry={id:'d',date,account:'plata',to:'mp',category:'Transferencia',title:'',note:'',kind:'Transferencia',cents:20000}
function setup(){
 const b=demo()
 const a:Item={type:'account',name:'Plata',id:'plata',emoji:'💳',color:'#554433',nature:'Crédito',initial:0,
 card:{limit:50000,cut:22,pay:10,status:'Activa',since:'2025-01-01',minimums:{},network:'',issuer:'',digits:''}}
 b.items.push(a)
 find(b,'mp').name='Dinn'
 return {a,b}
}
test('Plata a Dinn, cumplir y comprar sin contar apartados ni duplicar el gasto',()=>{
 const {a,b}=setup()
 find(b,'subs').initial=8000
 const g={id:'g',name:'Navidad',active:true,account:'mp',priority:1,target:26500,completed:false,archived:false}
 const start=saveGoal(b,g)
 expect(report(start,g).saved).toBe(6500)
 const next=update(start,'d',draw)
 expect(report(next,g).missing).toBe(0)
 expect(worth(next).net).toBe(worth(start).net)
 expect(statement(next,a,'2025-12-22')).toMatchObject({billed:20000,due:'2026-01-10',credits:0})
 expect(monthly(next,'2025-12')).toMatchObject({income:0,expense:0,paid:0,debt:20000,flow:20000})
 const done={...g,completed:true,active:false,final:report(next,g).saved}
 const bought=update(saveGoal(next,done),'gasto',{...draw,account:'mp',id:'gasto',kind:'Gasto',category:'Otro',to:undefined,cents:26500})
 expect(report(bought,done).saved).toBe(26500)
 expect(balances(bought).balance.mp).toBe(0)
 expect(facts(bought).map(x=>x.amount)).toEqual([26500])
})
test('retiro, comisión por porcentaje o fija, edición y borrado',()=>{
 const {a,b}=setup()
 a.card!.drawFee={unit:'percent',value:250}
 expect(drawCommission(a.card!,20020)).toBe(501)
 a.card!.drawFee={unit:'fixed',value:500}
 expect(drawCommission(a.card!,20020)).toBe(500)
 const next=native(JSON.parse(JSON.stringify(update(b,'d',{...draw,to:'Efectivo',terms:{count:1,fee:500,commission:500,from:date}}))))
 expect(balances(next).balance).toMatchObject({plata:-20500,Efectivo:30000})
 expect(mathAudit(next,'2025-12').failed).toEqual([])
 expect(facts(next).map(x=>x.amount)).toEqual([500])
 expect(monthly(next,'2025-12').expense).toBe(500)
 expect(statement(next,a,date).net).toBe(20500)
 expect(statement(update(next,'d',draw),a,date).net).toBe(20000)
 expect(balances(update(next,'d')).balance).toEqual(balances(b).balance)
})
test('resguardo ajeno, cuotas e intereses, sin ingreso propio',()=>{
 const {a,b}=setup()
 const next=update(b,'d',{...draw,to:'held',terms:{count:3,fee:1000,commission:500,from:date}})
 expect(balances(next).available).toBe(balances(b).available)
 expect(balances(next).balance.held).toBe(23500)
 expect(statement(next,a,date).slices.map(x=>x.amount)).toEqual([7000,7000,7000])
 expect(monthly(next,'2025-12')).toMatchObject({expense:1000,income:0,flow:0})
 const paid=update(next,'p',{...draw,id:'p',account:'mp',to:a.id,date:'2026-01-03',cents:7000})
 expect(mathAudit(paid,'2026-01').failed).toEqual([])
 expect(statement(paid,a,'2026-01-03')).toMatchObject({net:14000,billed:0})
})
test('rechaza otra tarjeta, exceso de línea, comisión falsa, tarjeta bloqueada y metas de crédito o ajenas',()=>{
 const {a,b}=setup()
 b.items.push({...a,id:'cc',name:'Otra'})
 for(const to of ['cc','plata'])expect(()=>update(b,'d',{...draw,to})).toThrow()
 for(const account of ['plata','held'])expect(()=>saveGoal(b,{id:'g',name:'Test',active:true,account,priority:1,target:100,completed:false,archived:false})).toThrow()
 expect(()=>update(b,'d',{...draw,cents:50001})).toThrow()
 expect(()=>update(b,'d',{...draw,terms:{count:1,fee:100,commission:200,from:date}})).toThrow()
 a.card!.status='Bloqueada'
 expect(()=>update(b,'d',draw)).toThrow()
})
