import {test,expect} from 'vitest'
import {demo} from '../src/core/ledger'
import {loanEvent,loanView} from '../src/core/loanView'
import {createLoan,settle} from '../src/core/loans'
function setup(){
 const b=demo()
 b.items.push({id:'ana',name:'Ana',type:'person',color:'#123456',emoji:'🌸'})
 let n=createLoan(b,{type:'Yo presté',final:10000,plan:[],deadline:'2027-01-20'},'mom','2026-12-22',10000,'Efectivo','Comida')
 n=createLoan(n,{type:'Me prestaron',final:6000,plan:[],deadline:'2027-01-10'},'mom','2026-12-08',5000,'Efectivo','Taxi')
 return createLoan(n,{type:'Yo presté',final:2500,plan:[]},'ana','2026-12-12',2500,'Efectivo','Café')
}
test('orden, vencimientos, búsqueda combinada y totales independientes',()=>{
 const b=setup()
 const run=(order:string,q='')=>loanView(b,'Activos',order,q,true)
 const titles=(k:string)=>run(k).list.map(r=>r.e.title)
 expect(titles('recent')).toEqual(['Comida','Café','Taxi'])
 expect(titles('old')).toEqual(['Taxi','Café','Comida'])
 expect(titles('name')[0]).toBe('Café')
 expect(titles('high')).toEqual(['Comida','Taxi','Café'])
 expect(titles('low')).toEqual(['Café','Taxi','Comida'])
 expect(titles('due')).toEqual(['Taxi','Comida','Café'])
 expect(run('recent').groups[0]).toMatchObject({pay:6000,collect:10000,indices:[0,2]})
 const n=run('recent','mama $50 taxi')
 expect(n.list).toHaveLength(1)
 expect(n.credit).toBe(12500)
 expect(n.groups[0]!.collect).toBe(0)
 expect(run('recent','prestaron').list).toHaveLength(1)
 expect(loanView(b,'Activos','recent','50',false).list).toHaveLength(0)
})
test('compensación y condonación sin signo de ingreso o gasto',()=>{
 const b=setup(),e=b.entries[0]!
 expect(loanEvent(e).sign).toEqual('−')
 const n=settle(b,b.entries[2]!,'2026-12-23',1000,'',0,b.entries[1])
 expect(loanEvent(n.entries[0]!)).toMatchObject({sign:'',color:'offset'})
 expect(loanEvent({...e,loan:{id:e.id,fee:0,waived:true}}).color).toBe('neutral')
})
