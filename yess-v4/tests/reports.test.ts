import {test,expect} from 'vitest'
import {affected,buildReport,range,stamp,type Saved} from '../src/core/reports'
import {payload,presets,htmlReport,reportJSON} from '../src/core/reportFiles'
import {demo,update,type Entry} from '../src/core/ledger'
import {native} from '../src/core/importer'
import {changes,reverse} from '../src/core/journal'
const d='2026-06-30'
const e:Entry={id:'a',date:'2026-01-30',title:'Cuaderno <script>',kind:'Gasto',account:'Efectivo',cents:2345,note:'Secreto personal',category:'Educación'}
const b=update(demo(),e.id,e)
const r=buildReport(b,range(b,2,d,d),2,d)
const record:Saved={...r,id:'c',closed:true,checks:[1,2],remark:'Privado',star:false,stars:[]}
test('Semestre completo y saldos iniciales y finales',()=>{
 expect(r.points).toHaveLength(6)
 expect(r.opening-r.ending).toBe(e.cents)
 expect(r.spent).toBe(e.cents);expect(r.out).toBe(e.cents)
 expect(r.start).toBe('2026-01-01')
 expect(r.points[0]!.spent).toBe(2345)
 expect(range(b,1,d,d).start).toBe('2026-04-01')
 expect(range(b,3,d,d).end).toBe(d)
})
test('Un cierre sobrevive a JSON y a cambios de importes sin duplicar el libro',()=>{
 const n=native(JSON.parse(JSON.stringify({...b,reports:[record]})))
 expect(stamp(n,r)).toBe(r.stamp)
 const after=update(n,e.id,{...e,cents:3000})
 expect(affected(n,after)).toEqual(['2026-06'])
 expect(after.reports![0]!.spent).toBe(2345)
 expect(affected(n,update(n,'b',{...e,id:'b',date:'2026-07-10'}))).toEqual([])
 expect(stamp(reverse(after,changes(n,after,1)),r)).toBe(r.stamp)
})
test('El JSON de auditoría y el HTML no incluyen secretos ni elementos ejecutables',()=>{
 const n={...b,reports:[record]}
 n.items[0]!.description='Texto confidencial'
 const audit=payload(n,r,10,presets[10]!)
 expect(audit.movimientos![0]!.titulo).toBe(e.title)
 expect(audit.pruebas?.mensuales).toHaveLength(6)
 expect(JSON.stringify([audit,reportJSON(record)])).not.toMatch(/Secreto personal|Texto confidencial|Privado/)
 const html=htmlReport(record,false,true,'')
 expect(html).not.toMatch(/<script>|Secreto personal|Privado/)
 expect(html).toContain('&lt;script&gt;')
 expect(payload(n,r,11,[0]).movimientos).toBeUndefined()
})
test('Traspasos y dinero ajeno permanecen fuera de los dos totales',()=>{
 const x=update(demo(),'a',{...e,account:'held'})
 const y=update(x,'b',{...e,id:'b',to:'mp',category:'Transferencia',kind:'Transferencia'})
 const z=buildReport(y,r,2,d)
 expect(z.spent).toBe(0);expect(z.out).toBe(0);expect(z.ending).toBe(z.opening)
})
test('Una anualidad prevista no crea una falsa alerta de obligaciones',()=>{
 const x=demo()
 x.items.push({id:'cc',name:'Plata',nature:'Crédito',initial:0,emoji:'💳',color:'#006699',type:'account',card:{cut:22,pay:22,limit:1000000,since:'2025-01-01',network:'',digits:'',issuer:'',minimums:{},status:'Activa',annual:10000,annualDate:'2026-01-10'}})
 expect(payload(x,r,10,[9]).pruebas?.mensuales[1]!.fallos).toEqual([])
})
