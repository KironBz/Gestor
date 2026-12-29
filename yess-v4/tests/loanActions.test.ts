import {test,expect} from 'vitest'
import {demo,balances} from '../src/core/ledger'
import {createLoan,schedule,progress,settle} from '../src/core/loans'
import {revisePayment} from '../src/core/loanEdit'
import {changes,reverse} from '../src/core/journal'
import {mathAudit} from '../src/core/mathAudit'
import {native} from '../src/core/importer'
import {dispose,suggest,movePayment,increaseLoan,Surplus} from '../src/core/loanActions'
const d='2025-03-01'
let b=demo()
for(const [i,c] of [8000,2000,4128].entries())b=createLoan(b,{type:'Yo presté',final:c,plan:[]},'mom','2025-01-0'+(i+1),c,'mp',['Comida','Queso','Pastel'][i]!)
const e=b.entries[0]!,base=settle(b,e,d,4128,'mp',0),x=base.entries[0]!
test('Reparto exacto por antigüedad o saldo y reversión conjunta',()=>{
 const a=suggest(base,e,d,5872)
 expect(a.map(r=>r.cents)).toEqual([5872,0])
 const small=suggest(base,e,d,5872,true)
 expect(small.map(r=>r.cents)).toEqual([2000,3872])
 const n=dispose(base,x,5872,small,'none')
 expect(balances(n).balance.mp).toBe(balances(b).balance.mp!+10000)
 expect(new Set(n.entries.slice(0,3).map(r=>r.batch)).size).toBe(1)
 expect(mathAudit(n,'2025-03').failed).toEqual([])
 expect(native(JSON.parse(JSON.stringify(n))).entries.length).toBe(6)
 expect(reverse(n,changes(b,n,1)).entries).toEqual(b.entries)
 expect(()=>dispose(base,x,50,a,'none')).toThrow()
})
for(const mode of ['debt','held','income','refund'] as const)test('Resto '+mode,()=>{
 const n=dispose(base,x,500,[],mode,'held')
 expect(balances(n).balance.mp).toBe(balances(base).balance.mp!+(['debt','income'].includes(mode)?500:0))
 expect(native(JSON.parse(JSON.stringify(n))).entries.length).toBe(n.entries.length)
 expect(mathAudit(n,'2025-03').failed).toEqual([])
})
test('Traslado sin duplicar y corrección con excedente',()=>{
 const n=movePayment(base,x,b.entries[2]!.id)
 expect(balances(n).balance).toEqual(balances(base).balance)
 expect(progress(n,e).remaining).toBe(4128)
 expect(()=>movePayment(base,x,b.entries[1]!.id)).toThrow()
 expect(()=>revisePayment(base,x.id,{date:d,account:'mp',cents:5000,fee:0})).toThrow(Surplus)
})
test('Ampliación al último plazo',()=>{
 const a=createLoan(demo(),{type:'Me prestaron',final:6000,plan:schedule(6000,3,'2025-01-01','Mensual')},'mom','2025-01-01',6000,'mp','Curso')
 const z=a.entries[0]!,n=increaseLoan(a,z,1000,d,'mp')
 expect(progress(n,z).remaining).toBe(7000)
 expect(progress(n,z).dues.at(-1)?.cents).toBe(3000)
 expect(mathAudit(n,'2025-03').failed).toEqual([])
 expect(native(JSON.parse(JSON.stringify(n))).entries.length).toBe(2)
})
