import {test,expect} from 'vitest'
import {overview,compareRanges,period,difference} from '../src/core/overviewStats'
import {demo,find,update,type Entry} from '../src/core/ledger'
import {createLoan,settle,schedule} from '../src/core/loans'
const jan={start:'2026-01-01',end:'2026-01-31'},feb={start:'2026-02-01',end:'2026-02-28'}
test('reserva, pago futuro y dinero ajeno',()=>{
 const b=demo()
 find(b,'Efectivo').initial=35000;find(b,'mp').initial=0;find(b,'debt').initial=15000
 const a=createLoan(b,{type:'Compra financiada',plan:schedule(10000,1,jan.start,'Mensual','2026-01-16'),final:10000},'mom',jan.start,10000,'','Ejemplo')
 const r=overview(a,{...jan,end:'2026-01-15'},[],75)
 expect(r.values).toMatchObject({money:50000,available:35000,pending:10000,free:25000,reserved:15000,custody:3500})
})
test('financiamiento, pago y patrimonio histórico',()=>{
 const a=createLoan(demo(),{type:'Compra financiada',plan:schedule(600000,12,jan.start,'Mensual'),final:600000},'mom',jan.start,600000,'','Teléfono')
 const b=settle(a,a.entries[0]!,feb.start,50000,'Efectivo',0)
 const before=JSON.stringify(b)
 expect(overview(b,jan,[],75).values).toMatchObject({consumed:600000,expense:0,owe:600000})
 expect(overview(b,feb,[],75).values).toMatchObject({consumed:0,expense:50000,owe:550000,change:0})
 expect(JSON.stringify(b)).toBe(before)
})
test('cobros ponderados independientes y movimientos internos',()=>{
 const b=createLoan(demo(),{type:'Yo presté',plan:[],final:10000},'mom',jan.start,10000,'Efectivo','')
 const a=update(b,'x',{id:'x',date:jan.start,kind:'Transferencia',account:'mp',to:'Metro',cents:1000,title:'',category:'',note:''})
 expect(overview(a,jan,['Metro'],75).values).toMatchObject({net:16500,conservative:6500,weighted:14000,travel:1000,expense:10000,consumed:0})
})
test('rendimientos por categoría y sin custodia',()=>{
 const b=demo()
 find(b,'Otro').name='Rendimientos'
 const e:Entry={id:'a',kind:'Ingreso',account:'mp',date:jan.start,title:'',note:'',category:'Otro',cents:125}
 b.entries.push(e,{...e,id:'b',account:'held'})
 expect(overview(b,jan,[],75).values.earned).toBe(125)
})
test('comparaciones por periodo, año bisiesto y media',()=>{
 expect(compareRanges(demo(),feb,0,feb.end,jan)).toEqual([jan])
 expect(period(demo(),2,'2024-02-12').end).toBe('2024-02-29')
 expect(compareRanges(demo(),jan,3,jan.end,feb)).toHaveLength(6)
 expect(difference(100,0).percent).toBeNull()
})
