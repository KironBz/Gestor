import {test,expect} from 'vitest'
import {demo,balances,type Entry} from '../src/core/ledger'
import {native} from '../src/core/importer'
import {assignTags,saveTag,matchesTags} from '../src/core/tags'
import {facts,series} from '../src/core/statistics'
const tag={id:'one',name:'Proyecto',color:'#80ccdd',emoji:'📚'}
const e:Entry={id:'e',date:'2026-12-10',account:'Efectivo',category:'Comida',kind:'Gasto',cents:18000,title:'Costo',note:''}
function setup(){
  const b=saveTag(saveTag(demo(),tag),{...tag,name:'Semestre',id:'two'})
  b.entries=[e,{...e,id:'other',cents:1000,tagIds:['one']}]
  return b
}
test('dos etiquetas, una sola compra, consultas individuales y conjuntas',()=>{
  const b=setup(),next=assignTags(b,e,['one','two'])
  const rows=facts(next)
  const total=(a='',c='')=>series(rows.filter(r=>matchesTags(r,a,c)),'2026-12')[5]?.expense
  expect([total(),total('one'),total('two'),total('one','two')]).toEqual([19000,19000,18000,18000])
  expect(balances(next).total).toBe(balances(b).total)
  const archived=saveTag(next,{...tag,name:'Nuevo',archived:true})
  expect(native(JSON.parse(JSON.stringify(archived))).entries[0]?.tagIds).toEqual(['one','two'])
  expect(e.tagIds).toBeUndefined()
})
test('rechaza repetidas, desconocidas y más de dos incluso al importar',()=>{
  const b=saveTag(setup(),{...tag,name:'Viaje',id:'three'})
  for(const ids of [['one','one'],['fake'],['one','two','three']]){
    expect(()=>assignTags(b,e,ids)).toThrow()
    expect(()=>native({...b,entries:[{...e,tagIds:ids}]})).toThrow()
  }
  expect(()=>saveTag(b,{...tag,id:'another',name:' Proyecto '})).toThrow()
  expect(()=>saveTag(b,{...tag,color:'red'})).toThrow()
})
test('las etiquetas en compras divididas solo suman conceptos propios',()=>{
  const b=setup()
  b.entries=[{...e,tagIds:['two'],parts:[{title:'Yo',category:'Comida',cents:13000},{title:'Otra',category:'Otro',person:'mom',cents:5000}]},
    {...e,id:'transfer',tagIds:['two'],kind:'Transferencia',to:'mp'}]
  expect(facts(b).filter(r=>matchesTags(r,'two')).map(x=>x.amount)).toEqual([13000])
})
test('el orden del catálogo conserva los identificadores y las referencias',()=>{
  const b=setup()
  const sorted=saveTag(b,b.tags![1]!,0)
  expect(sorted.tags?.map(t=>t.id)).toEqual(['two','one'])
  expect(b.tags?.map(t=>t.id)).toEqual(['one','two'])
  expect(sorted.entries[1]?.tagIds).toEqual(['one'])
})
