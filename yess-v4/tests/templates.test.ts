import {test,expect} from 'vitest'
import {demo,validate,update} from '../src/core/ledger'
import {templates,draft,instant} from '../src/core/templates'
import {native} from '../src/core/importer'
test('Las plantillas viajan en JSON y las versiones anteriores mantienen sus accesos',()=>{
  const b=demo()
  expect(templates(native(b))).toHaveLength(2)
  const t={...templates(b)[0]!,instant:true}
  const copy=native(JSON.parse(JSON.stringify({...b,templates:[t]})))
  expect(copy.templates).toEqual([t])
  const r=instant(copy,t)
  expect(update(r.book,r.id).entries).toEqual([])
  expect(templates({...b,templates:[]})).toHaveLength(0)
})
test('Detecta referencias inválidas y no registra cantidades variables',()=>{
  const b=demo(),t=templates(b)[0]!
  for(const invalid of [{account:'held'},{tagIds:['missing']},{cents:0,instant:true},{kind:'Transferencia' as const,to:b.primary}]){
    expect(()=>validate({...b,templates:[{...t,...invalid}]})).toThrow()
  }
  expect(()=>instant(b,t)).toThrow()
  b.items.find(x=>x.id===t.category)!.archived=true
  expect(()=>draft(b,t)).toThrow()
})
