import {expect,test} from 'vitest'
import {balances,demo,update} from '../src/core/ledger'
import {monthly} from '../src/core/loans'
import {native} from '../src/core/importer'
import {omit,register,saveService,type Service} from '../src/core/subscriptions'
import {automatic,manualReview,payTogether,timeline} from '../src/core/renewals'

const s:Service={id:'r',name:'Suscripción',start:'2025-01-31',account:'Efectivo',category:'Ocio',every:1,benefits:[],skips:[],cents:4400}
const base=saveService(demo(),s)
const rows=timeline(base,s.id,'2025-03-31').map(r=>({...r,price:'44',paid:'2025-03-20'}))
test('Un pago conjunto conserva fechas de renovación y es atómico',()=>{
  expect(rows.map(x=>x.date)).toEqual(['2025-01-31','2025-02-28','2025-03-31'])
  const next=payTogether(base,rows)
  expect(next.entries).toHaveLength(3)
  expect(monthly(next,'2025-03').total).toBe(13200)
  expect(monthly(next,'2025-02').total).toBe(0)
  expect(()=>payTogether(next,rows)).toThrow()
  expect(()=>payTogether(base,[...rows,rows[0]!])).toThrow()
  expect(base.entries).toHaveLength(0)
  expect(native(JSON.parse(JSON.stringify(next))).entries).toHaveLength(3)
})
test('Una omisión anotada sobrevive a una nueva versión y se puede revertir',()=>{
  const a=omit(base,s,'2025-01','Pagado externamente','Comprobante')
  const next=saveService(a,{...s,id:'v2',name:'Nuevo',start:'2025-02-28'},a.subscriptions![0])
  const copy=native(JSON.parse(JSON.stringify(next)))
  expect(timeline(copy,s.id,'2025-02-28').map(x=>x.service.name)).toEqual([s.name,'Nuevo'])
  expect(copy.subscriptions![0]!.exceptions![0]?.note).toBe('Comprobante')
  expect(balances(copy).total).toBe(balances(base).total)
  expect(monthly(copy,'2025-01').total).toBe(0)
  expect(monthly(omit(copy,copy.subscriptions![0]!,'2025-01'),'2025-01').total).toBe(4400)
})
test('Activación local, sin retroactividad, sin duplicidad ni reaparición tras revertir',()=>{
  const auto:Service={...s,action:'Registrar automáticamente',autoFrom:'2025-02-01'}
  const book=saveService(demo(),auto)
  const run=(b:typeof book)=>automatic(b,()=>true,'2025-02-28')
  expect(automatic(book,()=>false,'2025-02-28').count).toBe(0)
  const next=run(book).book
  expect(next.entries.map(e=>e.renewal?.period)).toEqual(['2025-02'])
  expect(run(next).count).toBe(0)
  expect(run(manualReview(update(next,next.entries[0]!.id),auto,'2025-02')).count).toBe(0)
  const possible=update(book,'dup',{...next.entries[0]!,id:'dup',renewal:undefined})
  expect(run(possible)).toMatchObject({count:0,review:1})
  expect(()=>payTogether(possible,[{...rows[1]!,service:auto,paid:'2025-02-28'}])).toThrow(/similar/)
  expect(()=>saveService(demo(),{...auto,mode:'Manual'})).toThrow()
})
test('El pago anticipado y el atrasado no desplazan el siguiente vencimiento',()=>{
  const b=register(base,s,'2025-01','2025-01-10','44',s.account)
  const c=register(b,s,'2025-02','2025-03-02','44',s.account)
  expect(timeline(c,s.id,'2025-03-31').at(-1)?.date).toBe('2025-03-31')
})
