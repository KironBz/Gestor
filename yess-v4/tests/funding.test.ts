import {expect,test} from 'vitest'
import {demo,balances,update} from '../src/core/ledger'
import {native} from '../src/core/importer'
import {saveGoal,report,type SavingGoal} from '../src/core/goals'
import {distributeSavings,pool,losses,type Source} from '../src/core/funding'
const goal=(id:string,sources?:Source[]):SavingGoal=>({id,name:id,priority:1,active:true,target:50000,completed:false,archived:false,account:sources?.[0]?.account,sources})
const s=(value:number,mode:Source['mode']='fixed',account='Efectivo'):Source=>({account,value,mode})
test('dos cuentas y metas comparten fondos sin duplicar los saldos',()=>{
 const a=goal('a',[s(6000),s(5000,'percent','mp')])
 const b=saveGoal(saveGoal(demo(),a),goal('b',[s(2500,'percent')]))
 expect(report(b,a).saved).toBe(9250)
 expect(pool(b,'Efectivo').free).toBe(1500)
 expect(balances(b).total).toBe(16500)
 expect(native(JSON.parse(JSON.stringify(b))).goals).toEqual(b.goals)
 expect(()=>saveGoal(b,goal('c',[s(1501)]))).toThrow()
 expect(()=>saveGoal(b,goal('c',[s(7600,'percent')]))).toThrow()
 expect(()=>saveGoal(b,goal('c',[s(1),s(1)]))).toThrow()
 expect(()=>saveGoal(b,goal('c',[s(1,'fixed','held')]))).toThrow()
})
test('una salida consume primero lo no asignado y conserva el motivo',()=>{
 const g=goal('Laptop',[s(6000)])
 const b=saveGoal(demo(),g)
 const spend=(cents:number)=>update(b,'e',{id:'e',kind:'Gasto',date:'2026-12-13',account:'Efectivo',title:'Pasaje',category:'Transporte',note:'',cents})
 expect(losses(b,spend(4000))).toEqual([])
 const next=spend(4700)
 expect(losses(b,next)).toEqual([{name:'Laptop',loss:700}])
 expect(report(next,g)).toMatchObject({saved:5300,events:[{note:'Pasaje',cents:-700}]})
 expect(pool(next,'Efectivo').free).toBe(0)
})
test('propuesta por prioridad, secuencial y tope de cada meta',()=>{
 const b=saveGoal(saveGoal(demo(),{...goal('a'),level:'Alta'}),{...goal('b'),level:'Baja'})
 const preview=distributeSavings(b,'Efectivo',8000,false)
 expect(preview.lines.map(r=>r.amount)).toEqual([6000,2000])
 expect(distributeSavings(b,'Efectivo',8000,true).lines.map(r=>r.amount)).toEqual([8000])
 expect(preview.next.entries).toEqual(b.entries)
 expect(pool(b,'Efectivo').free).toBe(10000)
 expect(pool(preview.next,'Efectivo').free).toBe(2000)
 expect(()=>distributeSavings(preview.next,'Efectivo',2001,false)).toThrow()
})
test('la asignación no suma las marcas de reparto y protege vínculos anteriores',()=>{
 const g={...goal('a',[s(5000)]),destination:'Laptop',since:'2026-01'}
 const b=saveGoal(demo(),g)
 b.cycles=[{month:'2026-01',rounds:Array.from({length:4},()=>[{name:'Laptop',saved:500,target:1000}])}]
 expect(report(b,g,'2026-01-31')).toMatchObject({saved:5000,marked:2000})
 expect(()=>saveGoal(b,{...goal('x'),account:'Efectivo'})).toThrow()
})
