import {test,expect} from 'vitest'
import {demo,balances,update,validate,type Entry} from '../src/core/ledger'
import {acquisitionReport as report} from '../src/core/acquisitions'
import {saveGoal} from '../src/core/goals'
import {native} from '../src/core/importer'
import {createLoan,schedule,settle} from '../src/core/loans'
const date='2025-01-10'
const cash:Entry={id:'e',kind:'Gasto',date,cents:40000,account:'mp',category:'Otro',title:'Regalo',note:''}
const card:Entry={...cash,id:'c',account:'cc',cents:60000,terms:{from:date,count:6,fee:0}}
const link={source:'c',expense:'e'}
const g={id:'g',name:'Regalo',priority:1,target:120000,active:false,completed:false,archived:false,acquisition:link}
function setup(){
 const b=demo()
 b.items.push({id:'cc',type:'account',name:'Plata',nature:'Crédito',emoji:'💳',color:'#456789',initial:0,
 card:{limit:200000,issuer:'',network:'',digits:'',status:'Activa',cut:20,pay:10,since:'2025-01-01',minimums:{},advances:true}})
 b.entries=[cash,card]
 return b
}
test('compra mixta a seis meses, se respeta la asignación por cargo y las correcciones',()=>{
 const b=setup()
 const other={...cash,account:'cc',date:'2025-01-02',id:'old',cents:5000}
 b.entries.push(other)
 const next=saveGoal(b,g)
 expect(balances(next).balance).toEqual(balances(b).balance)
 expect(next.entries).toEqual(b.entries)
 expect(report(next,link)).toMatchObject({price:100000,left:60000,percent:40})
 const pay:Entry={...cash,id:'p',date:'2025-03-10',kind:'Transferencia',to:'cc',category:'Transferencia',cents:25000}
 const paid=update(next,'p',pay)
 expect(report(paid,link)).toMatchObject({left:40000,covered:2,count:6,percent:60})
 expect(report(update(paid,'p'),link).left).toBe(60000)
 const done=update(paid,'p',{...pay,cardAction:'advance',cents:65000})
 expect(report(done,link)).toMatchObject({left:0,percent:100,covered:6})
 expect(native(JSON.parse(JSON.stringify(done))).goals).toEqual([g])
})
test('disposición a cuenta, sin duplicar el gasto y con comisión',()=>{
 const b=setup()
 b.entries=[{...cash,cents:100000},{...card,to:'mp',kind:'Transferencia',category:'Transferencia',terms:{from:date,count:1,fee:500,commission:500}}]
 expect(report(saveGoal(b,g),link)).toMatchObject({price:100000,cost:100500,own:40000,left:60500})
 expect(()=>report(b,{source:'c'})).toThrow()
 expect(report(b,{expense:'e'})).toMatchObject({left:0,percent:100})
})
test('préstamo con intereses y compra financiada con anticipo',()=>{
 for(const type of ['Me prestaron','Compra financiada'] as const){
  const b=setup()
  if(type==='Me prestaron')b.entries=[{...cash,cents:100000}]
  const loan=createLoan(b,{type,plan:schedule(66000,6,date,'Mensual'),final:66000},'mom',date,60000,'mp','Libro')
  const origin=loan.entries[0]!,l={source:origin.id,expense:'e'}
  const next=saveGoal(loan,{...g,acquisition:l})
  expect(report(next,l)).toMatchObject({price:100000,own:40000,cost:106000,left:66000})
  const paid=settle(next,origin,'2025-02-10',22000,'mp',2000)
  expect(report(paid,l)).toMatchObject({left:44000,covered:2,count:6})
  expect(report(settle(paid,origin,'2025-04-10',44000,'mp',4000),l).percent).toBe(100)
 }
})
test('se liberan las cinco plazas y no se permite duplicar o borrar un vínculo',()=>{
 const b=saveGoal(setup(),g)
 b.goals!.push(...Array.from({length:5},(_,i)=>({...g,id:String(i),acquisition:undefined,active:true})))
 expect(validate(b)).toBe(b)
 expect(()=>saveGoal(b,{...g,id:'doble'})).toThrow(/otra meta/)
 expect(()=>update(b,'c')).toThrow(/Desvinc/)
 expect(()=>update(b,'e')).toThrow(/Desvinc/)
 expect(()=>saveGoal(b,{...g,acquisition:{expense:'c'}})).toThrow()
 expect(()=>saveGoal(b,{...g,acquisition:{source:'e'}})).toThrow()
})
