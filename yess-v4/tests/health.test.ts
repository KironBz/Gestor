import {test,expect} from 'vitest'
import {demo,update,type Entry} from '../src/core/ledger'
import {health,commitment,baseSettings,level,personal,portfolio,projection,options,simulate,scheduleView} from '../src/core/health'
import {settle} from '../src/core/loans'
import {purchaseFor} from '../src/core/thirdParty'
import {native} from '../src/core/importer'
const now='2025-01-05'
const row:Entry={id:'ticket',title:'Pedido',note:'',category:'Otro',account:'cc',kind:'Gasto',date:now,cents:120000,person:'mom',terms:{from:now,count:12,fee:0}}
function setup(){
 const b=demo()
 b.items.push({id:'cc',name:'Plata',nature:'Crédito',initial:0,emoji:'💳',color:'#006699',type:'account',
  card:{cut:22,pay:22,limit:1000000,since:now,network:'',digits:'',issuer:'',minimums:{},status:'Activa'}})
 return purchaseFor(b,row,{mode:'inherit'})
}
test('Una deuda bancaria, cobro de terceros y ponderación cambiante',()=>{
 const b=setup()
 expect(commitment(b,'2025-02')).toMatchObject({weighted:7500,full:10000,paid:0,pending:10000})
 expect(personal(b,'2025-02')).toBe(0)
 const n=settle(b,b.entries[0]!,now,120000,'Efectivo',0)
 expect(commitment(n,'2025-02').weighted).toBe(10000)
 expect(personal(n,'2025-02')).toBe(10000)
 expect(portfolio(n,now)[0]).toMatchObject({outstanding:0,recovered:120000})
})
test('Anticipo primero a lo próximo, sin tocar el libro',()=>{
 const b=setup(),initial=JSON.stringify(b)
 expect(scheduleView(b,now,20000).grouped[0]).toEqual(['2025-04',10000])
 expect(scheduleView(b,now,120000).remaining).toEqual([])
 expect(JSON.stringify(b)).toBe(initial)
})
test('Simulación mensual exacta y búsqueda de plazo incluso si cambia el límite libre',()=>{
 const list=projection(demo(),now,14)
 list[1]!.weighted=49000
 const x=options(list,90000,2,0)
 expect(x.fits).toBe(false)
 expect(x.start).toBe('2025-03')
 expect(x.max).toBe(1000)
 expect(options(list,90000,2,2).minimum).toBe(2)
 expect(simulate(list,10000,3,2).rows.map(x=>x.amount)).toEqual([3334,3333,3333])
 expect(()=>simulate(list,10000,0)).toThrow()
})
test('Ingreso extraordinario, cobertura parcial y exclusión de ajenos',()=>{
 const e:Entry={id:'beca',title:'Beca',category:'Otro',date:now,cents:300000,account:'Efectivo',kind:'Ingreso',extraordinary:true,note:''}
 const b=native(JSON.parse(JSON.stringify(update(demo(),e.id,e))))
 const h=health(b,now,baseSettings(),20000,['mp','held'])
 expect(h.base).toBe(0);expect(h.extra).toBe(300000);expect(h.adjusted).toBe(13500)
 expect(h.free).toBe(310000)
})
test('El 100 % exacto no se excede',()=>{
 expect([0,50,75,90,100,101].map(n=>level(n,100,baseSettings().levels))).toEqual([0,1,2,3,3,4])
})
test('La anualidad se proyecta al vencimiento y el cargo la reemplaza',()=>{
 const b=setup()
 const cc=b.items.find(x=>x.id==='cc')!.card!
 cc.annualDate=now;cc.annual=8000
 expect(commitment(b,'2025-02')).toMatchObject({full:18000,annual:8000})
 const n=update(b,'annual',{id:'annual',date:now,account:'cc',cents:8000,category:'Otro',kind:'Gasto',title:'Anualidad Plata',note:''})
 expect(commitment(native(JSON.parse(JSON.stringify(n))),'2025-02')).toMatchObject({full:18000,annual:0})
 expect(commitment(n,'2026-02').annual).toBe(8000)
})
test('No se resta dos veces el dinero reservado en un sobre',()=>{
 const b=demo()
 b.items.find(x=>x.id==='debt')!.initial=12500
 b.subscriptions=[{id:'a',start:now,name:'Servicio',every:1,account:'Efectivo',category:'Ocio',cents:20000,benefits:[],skips:[]}]
 const h=health(b,now,{...baseSettings(),bags:['Sobre 120']},0,[])
 expect(h.covered).toBe(12500)
 expect(h.after).toBe(9000)
})
