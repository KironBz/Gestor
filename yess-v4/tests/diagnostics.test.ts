import {expect,test} from 'vitest'
import {demo,type Entry} from '../src/core/ledger'
import {approve,review,unchanged,diagnose,hidden,keyOf,previewRemoval} from '../src/core/diagnostics'
const e:Entry={id:'a',kind:'Gasto',title:'Metro',date:'2026-01-01',cents:1000,account:'Efectivo',note:'',category:'Transporte'}
const pair=()=>({...demo(),entries:[e,{...e,id:'b'}]})
test('La vista previa no modifica el libro ni el dinero de terceros',()=>{
  const b=pair(),f=diagnose(b)[0]!
  expect(f.rule).toBe('duplicate')
  const p=previewRemoval(b,f)
  expect([p.before.available,p.after.available,p.after.balance.held]).toEqual([14500,15500,3500])
  expect(b.entries).toHaveLength(2)
  expect(diagnose(p.next)).toEqual([])
  b.entries[1]={...e,id:'b',note:'otro viaje'}
  expect(diagnose(b)).toEqual([])
  expect(()=>previewRemoval(b,f)).toThrow()
})
test('Ignorar un grupo no ignora una tercera captura y posponer caduca',()=>{
  const b=pair(),f=diagnose(b)[0]!,filters=[{rule:f.rule,key:keyOf(f),until:10}]
  expect(hidden(f,filters,9)).toBe(true)
  expect(hidden(f,filters,10)).toBe(false)
  b.entries.push({...e,id:'c'})
  expect(hidden(diagnose(b)[0]!,filters,9)).toBe(false)
})
test('Una referencia rota es crítica incluso con una preferencia inválida',()=>{
  const f=diagnose({...demo(),entries:[{...e,account:'missing'}]})[0]!
  expect(f.rule).toBe('integrity')
  expect(hidden(f,[{rule:f.rule}])).toBe(false)
})
test('Solo se usa la conciliación más reciente de cada alcance',()=>{
  const c={account:'mp',label:'Mercado Pago',date:'2026-01-01',expected:6500,observed:6200,group:false}
  expect(diagnose({...demo(),checks:[{...c,observed:6500},c]})).toEqual([])
  expect(diagnose({...demo(),checks:[c]})[0]?.rule).toBe('difference')
})
test('Un monedero negativo se advierte sin crear una recarga',()=>{
  const b={...demo(),entries:[{...e,account:'Metro'}]}
  expect(diagnose(b)).toEqual([{rule:'cash',ids:['Metro']}])
  expect(b.entries).toHaveLength(1)
})
test('La referencia de conciliación se conserva al añadir una de otra cuenta',()=>{
  const c={account:'mp',label:'Mercado Pago',date:'2026-01-01',expected:6500,observed:6200,group:false}
  const f=diagnose({...demo(),checks:[c]})[0]!
  expect(diagnose({...demo(),checks:[{...c,account:'Metro'},c]})).toContainEqual(f)
})
test('Conservar ambos protege esos dos aunque el tercero esté al final',async()=>{
  const b=pair(),prior=await approve(b,diagnose(b)[0]!,[])
  expect((await review(b,prior)).items).toEqual([])
  const third={...b,entries:[...b.entries,{...e,id:'c'}]}
  const f=(await review(third,prior)).items[0]!
  expect(f.protectedIds).toEqual(['a','b'])
  const p=previewRemoval(third,f)
  expect(p.target.id).toBe('c')
  expect((await review(p.next,prior)).items).toEqual([])
  const all=await approve(third,f,prior)
  expect((await review(third,all)).items).toEqual([])
})
test('Una edición invalida la aprobación, incluso si se restaura el valor',async()=>{
  const b=pair(),prior=await approve(b,diagnose(b)[0]!,[])
  const changed={...b,entries:[{...e,note:'regreso'},b.entries[1]!]}
  const kept=unchanged(b,changed,prior)
  expect(kept).toEqual([prior[1]])
  expect((await review(changed,prior)).approved).toEqual(kept)
  expect((await review(b,kept)).items[0]?.protectedIds).toEqual(['b'])
  expect((await review({...b,entries:b.entries.map(x=>({...x,cents:2000}))},prior)).items).toHaveLength(1)
})
