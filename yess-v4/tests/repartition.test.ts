import {expect,test} from 'vitest'
import {demo,balances} from '../src/core/ledger'
import {native} from '../src/core/importer'
import {cycle,template,mark,copyMonth,redistribute,total} from '../src/core/rounds'
const month='2027-01'
const base=[{name:'Ahorro',saved:0,target:3500},{name:'Suscripciones',saved:0,target:6050},{name:'Libre',saved:0,target:15450}]
const changed=[{...base[0]!,target:3000},{...base[1]!,target:6550},base[2]!]
const start=()=>template(demo(),month,0,base)
test('redistribuir no mueve dinero real ni cambia de ronda',()=>{
 const a=mark(mark(start(),month,0,0,4000),month,0,1,5000)
 const b=redistribute(a,month,0,0,1,500)
 const rows=cycle(b,month)!.rounds
 expect(rows[0]!.map(x=>x.saved)).toEqual([3500,5500,0])
 expect(total(rows[0]!,'saved')).toBe(9000)
 expect(rows[1]).toEqual(base)
 expect(b.entries).toEqual([])
 expect(balances(b).balance).toEqual(balances(a).balance)
 expect(cycle(a,month)!.rounds[0]![0]!.saved).toBe(4000)
 for(const n of [-5,0,4001,NaN,0.5])expect(()=>redistribute(a,month,0,0,1,n)).toThrow()
 expect(()=>redistribute(a,month,0,0,0,5)).toThrow()
 expect(()=>redistribute(a,month,1,0,1,5)).toThrow()
})
test('solo una ronda, desde la actual y todo el mes conservan los avances',()=>{
 const b=mark(start(),month,2,0,2000)
 for(const [scope,expected] of [['one',[3500,3500,3000,3500]],['remaining',[3500,3500,3000,3000]],['all',[3000,3000,3000,3000]]] as const){
   const c=cycle(template(b,month,2,changed,scope),month)!
   expect(c.rounds.map(r=>r[0]!.target)).toEqual(expected)
   expect(c.rounds[2]![0]!.saved).toBe(2000)
 }
 expect(()=>template(b,month,1,base.slice(1),'all')).toThrow()
})
test('copia las cuatro plantillas sin copiar avances ni sobrescribir un mes iniciado',()=>{
 const source=template(mark(start(),month,0,1,1025),month,2,changed,'one')
 const m='2027-02'
 const b=native(JSON.parse(JSON.stringify(copyMonth(source,month,m))))
 expect(cycle(b,m)!.rounds).toEqual([base,base,changed,base])
 expect(cycle(b,month)).toEqual(cycle(source,month))
 expect(()=>copyMonth(mark(b,m,3,0,1),month,m)).toThrow()
 expect(()=>copyMonth(b,month,month)).toThrow()
})
