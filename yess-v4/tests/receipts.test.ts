import {expect,test} from 'vitest'
import {demo,balances,update,type Entry} from '../src/core/ledger'
import {saveGoal} from '../src/core/goals'
import {splitPurchase} from '../src/core/split'
import {acquisitionReport as report} from '../src/core/acquisitions'
import {native} from '../src/core/importer'
const g={id:'g',name:'Teléfono',priority:1,target:30000,active:false,completed:false,archived:false}
const date='2025-01-15'
const cash:Entry={id:'x',account:'Efectivo',kind:'Gasto',date,cents:7000,title:'Equipo',category:'Otro',note:''}
test('un regalo conserva el libro financiero, el respaldo y no admite cobros',()=>{
 const b=demo(),link={gift:date,product:'Infinix',used:true}
 const next=saveGoal(b,{...g,acquisition:link})
 expect(native(JSON.parse(JSON.stringify(next))).goals).toEqual(next.goals)
 expect(balances(b).balance).toEqual(balances(next).balance)
 expect(balances(b).available).toBe(balances(next).available)
 expect(next.entries).toEqual([])
 expect(report(b,link)).toMatchObject({price:0,left:0,cost:0,percent:100})
 expect(()=>report(b,{...link,expense:'x'})).toThrow()
 expect(()=>report(b,{gift:'2025-02-29'})).toThrow()
})
test('dos gastos propios se suman y quedan protegidos de duplicación y borrado',()=>{
 const b=demo()
 b.entries=[cash,{...cash,account:'mp',cents:5000,id:'y'}]
 const acquisition={expense:'x',more:['y']}
 const n=saveGoal(b,{...g,acquisition})
 expect(report(n,acquisition)).toMatchObject({price:12000,own:12000,left:0})
 expect(()=>saveGoal(n,{...g,id:'otra',acquisition:{expense:'y'}})).toThrow()
 expect(()=>update(n,'y')).toThrow()
 expect(()=>report(n,{expense:'x',more:['x']})).toThrow()
})
test('compra compartida a dos meses mantiene deuda íntegra y cuenta meses una sola vez',()=>{
 const b=demo()
 b.items.push({type:'account',id:'cc',name:'Plata',nature:'Crédito',color:'#665533',emoji:'💳',initial:0,
 card:{limit:1000000,cut:22,pay:22,since:'2024-01-01',issuer:'',digits:'',network:'',minimums:{},status:'Activa'}})
 const n=splitPurchase(b,{...cash,account:'cc',cents:27200,terms:{from:date,count:2,fee:0}},[
 {title:'Yo',category:'Otro',cents:20000},{title:'Papá',category:'Comida',person:'mom',cents:7200}])
 const acquisition={source:'x'}
 const linked=saveGoal(n,{...g,acquisition})
 expect(report(linked,acquisition)).toMatchObject({price:27200,others:7200,left:27200,count:2,covered:0})
 const paid=update(linked,'p',{...cash,id:'p',date:'2025-03-01',kind:'Transferencia',to:'cc',category:'Transferencia',cents:13600})
 expect(report(paid,acquisition)).toMatchObject({left:13600,count:2,covered:1})
})
