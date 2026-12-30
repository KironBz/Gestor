import {test,expect} from 'vitest'
import {demo} from '../src/core/ledger'
import {byPriority,saveGoal,reorder,type SavingGoal} from '../src/core/goals'
import {native} from '../src/core/importer'
const wish=(id:string,priority=1):SavingGoal=>({id,name:id,priority,completed:false,archived:false,target:50000})
test('niveles, reordenamiento local y conservación de metas activas',()=>{
 const b={...demo(),goals:[wish('a'),wish('b',2),{...wish('c',3),level:'Alta' as const},{...wish('d'),active:true}]}
 const out=reorder(b,'b','a')
 expect(out.goals!.filter(x=>!x.active).sort(byPriority).map(x=>x.id)).toEqual(['c','b','a'])
 expect(()=>reorder(b,'a','c')).toThrow()
 expect(()=>reorder(b,'a','d')).toThrow()
 expect(out.entries).toEqual(b.entries)
})
test('respaldo conserva precios, etiquetas, finalidad y enlace',()=>{
 const b={...demo(),tags:[{id:'uni',emoji:'📒',name:'Escuela',color:'#008aff'}]}
 const a=saveGoal(b,{...wish('Teléfono'),purpose:'Estudiar',collection:'Escuela',tagIds:['uni'],url:'https://example.org',color:'#87bfff'})
 const c=saveGoal(a,{...a.goals![0]!,target:42000})
 const g=native(JSON.parse(JSON.stringify(c))).goals![0]!
 expect(g.prices?.map(x=>x.cents)).toEqual([50000,42000])
 expect(g.tagIds).toEqual(['uni'])
 expect(()=>saveGoal(c,{...g,url:'javascript:alert(1)'})).toThrow()
 expect(()=>saveGoal(c,{...g,tagIds:['uni','uni']})).toThrow()
})
