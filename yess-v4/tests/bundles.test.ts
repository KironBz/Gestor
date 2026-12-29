import {test,expect} from 'vitest'
import {demo,balances,validate} from '../src/core/ledger'
import {templates,post,draft,resolve} from '../src/core/templates'
import {native} from '../src/core/importer'
import {changes,reverse} from '../src/core/journal'
test('los grupos se conservan en JSON y se recuperan como una sola operación',()=>{
  const b=demo()
  b.templates=templates(b)
  b.bundles=[{id:'dia',title:'Clase',pin:true,lines:b.templates.map(t=>({ref:t.id,include:true}))}]
  const next=post(b,b.templates.map(t=>draft(b,t)),'Clase')
  const saved=native(JSON.parse(JSON.stringify(next)))
  expect(new Set(saved.entries.map(e=>e.batch)).size).toBe(1)
  expect(saved.entries[0]?.batchName).toBe('Clase')
  expect(balances(saved).available).toBe(20500)
  expect(reverse(saved,changes(b,saved,1)).entries).toHaveLength(0)
  expect(()=>validate({...b,templates:[]})).toThrow()
})
test('un fallo en un apartado no aplica el resto ni permite un grupo vacío',()=>{
  const b=demo(),rows=templates(b).map(t=>draft(b,t))
  rows[1]!.account='cashbag'
  expect(()=>post(b,rows,'Clase')).toThrow()
  expect(b.entries).toHaveLength(0)
  expect(balances(b).available).toBe(16500)
  expect(()=>post(b,[],'Clase')).toThrow()
})
test('automático con historial, sin certeza y sin mezclar tipos',()=>{
  const b=demo(),[inc,exp]=templates(b),memory={excluded:[],muted:[]}
  const t={...exp!,rules:{amount:'auto' as const},complete:true}
  expect(resolve(b,t,memory).ask.has('amount')).toBe(true)
  b.entries=[inc!,inc!,inc!,exp!,exp!,exp!].map(x=>draft(b,x))
  expect(resolve(b,t,memory).e.cents).toBe(1000)
  expect(()=>validate({...b,templates:[{...t,instant:true}]})).toThrow()
})
