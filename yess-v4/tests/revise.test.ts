import {test,expect} from 'vitest'
import {balances} from '../src/core/ledger'
import {progress,settle,monthly} from '../src/core/loans'
import {forgive} from '../src/core/thirdParty'
import {reviseSplit} from '../src/core/split'
import {native} from '../src/core/importer'
import example from '../examples/YESS-Ejemplo-v4.json'

const original=native(example)
const claim=original.entries.find(x=>x.id==='cr')!
const paid=settle(original,claim,'2026-12-10',4000,'cash',0)
const drafts=(n:number)=>[{title:'Mío',category:'mine',cents:27200-n},{source:'cr',person:'dad',title:'Papá',category:'tools',cents:n,weight:75}]
test('corregir $72 a $60 preserva abono, tarjeta y orden de actividades',()=>{
  const next=reviseSplit(paid,'order',drafts(6000),'Corregida','Nueva nota')
  expect(next.entries.map(e=>e.id)).toEqual(paid.entries.map(e=>e.id))
  expect(balances(next).balance).toEqual(balances(paid).balance)
  const status=progress(next,next.entries.find(e=>e.id==='cr')!)
  expect(status.remaining).toBe(2000)
  expect(status.dues.map(x=>x.remaining)).toEqual([0,2000])
  expect(monthly(next,'2026-12').expense).toBe(22200)
  expect(native(JSON.parse(JSON.stringify(next)))).toEqual(next)
})
test('bloquea borrar, reasignar y recortar por debajo de lo cubierto',()=>{
  const before=JSON.stringify(paid)
  const parts=drafts(3000)
  expect(()=>reviseSplit(paid,'order',parts,'','')).toThrow('cubierto')
  parts[1]!.person='mom'
  expect(()=>reviseSplit(paid,'order',parts,'','')).toThrow('responsable')
  expect(()=>reviseSplit(paid,'order',[parts[0]!,{title:'Yo',category:'mine',cents:3000}],'','')).toThrow()
  expect(JSON.stringify(paid)).toBe(before)
})
test('conserva condonaciones y permite una parte nueva',()=>{
  const b=forgive(paid,claim,'2026-12-11',1500)
  const parts=drafts(5500)
  parts[0]!.cents-=1000
  const next=reviseSplit(b,'order',[...parts,{title:'Extra',category:'mine',person:'mom',cents:1000}],'','')
  expect(progress(next,next.entries.find(e=>e.id==='cr')!).remaining).toBe(0)
  expect(monthly(next,'2026-12').credit).toBe(1000)
  expect(()=>reviseSplit(b,'order',drafts(5400),'','')).toThrow('cubierto')
})
