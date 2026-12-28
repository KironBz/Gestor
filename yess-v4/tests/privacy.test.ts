import {expect,test} from 'vitest'
import {reportCodes,analysis,movements,sheets,csv} from '../src/core/exports'
import {workbook} from '../src/services/workbook'
import {demo,update,today,type Entry} from '../src/core/ledger'

test('Una descarga sustituye identificadores y omite texto libre sin alterar el libro',()=>{
  let b=demo()
  b.tags=[{id:'tag0',name:'Privado',emoji:'✏️',color:'#aa4433'}]
  const e:Entry={id:'secreto',date:today(),kind:'Gasto',account:'Efectivo',cents:7250,title:'Medicamentos',category:'mobile1',note:'Mi dirección',person:'mom',tagIds:['tag0']}
  b=update(b,e.id,e)
  b=update(b,'transfer',{...e,id:'transfer',kind:'Transferencia',category:'Transferencia',person:undefined,to:'mp'})
  const original=JSON.stringify(b),codes=reportCodes(),p={from:'',to:''}
  const a=analysis(b,p,codes),t=movements(b,p,true,codes)
  expect(t.headers).not.toContain('Notas')
  expect(a.categorias[0]?.categoria).toBe('Categoría 1')
  const cost=t.rows.find(row=>row[1]==='Gasto')!,transfer=t.rows.find(row=>row[1]==='Transferencia')!
  expect(cost[5]).toBe(a.categorias[0]?.categoria)
  expect(cost[3]).toBe(transfer[3])
  expect(transfer[3]).not.toBe(transfer[4])
  expect(a.gastos).toBe(72.5)
  const excel=new TextDecoder().decode(workbook(sheets(t,a)))
  for(const text of [excel,csv(t),JSON.stringify(a),JSON.stringify(t)]){
    expect(text).not.toMatch(/secreto|tag0|mobile1|Privado|Medicamentos|dirección|Mamá|Papá|Teléfono|Mercado Pago|Efectivo/)
  }
  expect(JSON.stringify(b)).toBe(original)
  expect(csv(movements(b,p,true))).toContain('Medicamentos')
})
