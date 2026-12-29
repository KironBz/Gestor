import {test,expect} from 'vitest'
import {movements} from '../src/core/exports'
import {demo,balances,validate} from '../src/core/ledger'
import {createLoan,progress,monthly} from '../src/core/loans'
import {multi,distribute,combine,separate} from '../src/core/multi'
import {mathAudit} from '../src/core/mathAudit'
import {native} from '../src/core/importer'
import {changes,reverse} from '../src/core/journal'
import {revisePayment} from '../src/core/loanEdit'
for(const type of ['Yo presté','Me prestaron'] as const)test(type+' · reparto mixto con intereses y auditoría',()=>{
 let b=demo()
 for(const [i,c] of [8000,2000].entries())b=createLoan(b,{type,final:c+100,plan:[]},'mom','2025-01-0'+(i+1),c,'mp','Compra '+i)
 const [one,two]=[b.entries[0]!,b.entries[1]!]
 const a=distribute(b.entries,b,6150,true)
 expect(a[0]!.cents).toBe(2100)
 expect(distribute(b.entries,b,6150,false)[0]!.id).toBe(two.id)
 const n=multi(b,'mp','2025-02-01',6150,a)
 expect(n.entries.length).toBe(3)
 const range={from:'2025-02-01',to:'2025-02-28'}
 expect(movements(n,range,true).rows).toHaveLength(1)
 expect(movements(n,range,true).rows[0]!.at(-1)).toContain('Compra 1 · $21.00')
 expect(JSON.stringify(movements(n,range,false))).not.toContain('Compra 1')
 expect(balances(n).balance.mp).toBe(balances(b).balance.mp!+(type==='Yo presté'?6150:-6150))
 expect(progress(n,one).remaining).toBe(0)
 expect(progress(n,two).remaining).toBe(4050)
 expect(progress(n,two,'2025-01-31').remaining).toBe(8100)
 expect(n.entries[0]?.loan?.fee).toBe(150)
 expect(native(JSON.parse(JSON.stringify(n))).entries.length).toBe(3)
 expect(mathAudit(n,'2025-02').failed).toEqual([])
 expect(reverse(n,changes(b,n,1)).entries).toEqual(b.entries)
 expect(()=>revisePayment(n,n.entries[0]!.id)).toThrow()
 expect(()=>multi(b,'mp','2025-02-01',6100,a)).toThrow()
 expect(()=>multi(b,'mp','2025-02-01',4200,[a[0]!,a[0]!])).toThrow()
 expect(()=>multi(b,'mp','2025-01-01',6150,a)).toThrow()
 const bad=structuredClone(n)
 bad.entries[0]!.loan!.shares![1]!.cents++
 expect(()=>validate(bad)).toThrow()
 const grouped=combine(b,[one.id,two.id],'Diciembre')
 expect(monthly(grouped,'2025-01')).toEqual(monthly(b,'2025-01'))
 const paid=multi(grouped,'mp','2025-02-01',6150,a)
 expect(native(JSON.parse(JSON.stringify(paid))).entries.length).toBe(3)
 expect(separate(paid,grouped.entries[0]!.loan!.bundle!.id).entries.slice(1)).toEqual(b.entries)
})
