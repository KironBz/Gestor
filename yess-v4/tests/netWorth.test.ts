import {test,expect} from 'vitest'
import {balances,demo,find,update,type Entry} from '../src/core/ledger'
import {createLoan,monthly,settle} from '../src/core/loans'
import {native} from '../src/core/importer'
import {comparison,reconcile,worth} from '../src/core/netWorth'
import {purchaseFor,forgive} from '../src/core/thirdParty'
const date='2025-01-05'
const move:Entry={id:'x',date,kind:'Transferencia',account:'Efectivo',to:'cashbag',cents:5000,category:'Transferencia',note:'',title:''}
function setup(){
  const b=demo()
  b.items.push({id:'cc',name:'Plata',nature:'Crédito',initial:0,emoji:'💳',color:'#006699',type:'account',
    card:{cut:22,pay:22,limit:1000000,since:date,network:'',digits:'',issuer:'',minimums:{},status:'Activa'}})
  return b
}
test('reservar redistribuye el dinero propio y el resguardo sigue excluido',()=>{
  const b=update(demo(),'x',move)
  expect(worth(b)).toMatchObject({available:11500,total:16500,saved:5000,custody:3500,net:16500})
  expect(comparison(b,find(b,'Efectivo'),true).expected).toBe(10000)
  expect(comparison(b,find(b,'mp'),false).expected).toBe(6500)
  expect(comparison(b,find(b,'mp'),true).expected).toBe(10000)
})
test('comparación histórica, JSON y saldo intacto',()=>{
  const b=reconcile(demo(),'mp',true,9500)
  const next=native(JSON.parse(JSON.stringify(update(b,'x',{...move,account:'mp'}))))
  expect(next.checks?.[0]).toMatchObject({expected:10000,observed:9500})
  expect(b.entries).toHaveLength(0)
  expect(balances(b).total).toBe(16500)
  expect(()=>reconcile(b,'held',true,0)).toThrow()
  expect(()=>reconcile(b,'mp',false,1.5)).toThrow()
})
test('préstamo recibido y pago parcial conservan patrimonio sin intereses',()=>{
  const b=createLoan(demo(),{type:'Me prestaron',final:100000,plan:[]},'mom',date,100000,'Efectivo','')
  expect(worth(b)).toMatchObject({loans:100000,total:116500,net:16500})
  const a=settle(b,b.entries[0]!,date,50000,'Efectivo',0)
  expect(worth(a)).toMatchObject({loans:50000,total:66500,net:16500})
})
test('cobro pendiente incluye el monto final pactado',()=>{
  const b=createLoan(demo(),{type:'Yo presté',final:5500,plan:[]},'mom',date,5000,'Efectivo','')
  expect(worth(b)).toMatchObject({receivable:5500,total:11500,net:17000})
})
test('Plata y Mamá son independientes, el 75% solo afecta al límite',()=>{
  const b=purchaseFor(setup(),{...move,kind:'Gasto',category:'Otro',account:'cc',person:'mom',to:undefined,cents:10000},{mode:'inherit'})
  expect(monthly(b,'2025-02').total).toBe(7500)
  expect(worth(b)).toMatchObject({receivable:10000,cardDebt:10000,net:16500})
  const loan=b.entries.find(x=>x.loan?.opening)!
  expect(worth(forgive(b,loan,date,10000)).net).toBe(6500)
  const a=settle(b,loan,date,10000,'Efectivo',0)
  expect(worth(a)).toMatchObject({receivable:0,debts:10000,net:16500})
  expect(worth(update(a,'pay',{...move,id:'pay',to:'cc',cents:10000}))).toMatchObject({debts:0,net:16500})
})
test('saldo a favor separado de la línea disponible y de la deuda',()=>{
  const b=update(setup(),'x',{...move,to:'cc'})
  expect(worth(b)).toMatchObject({surplus:5000,debts:0,available:11500,net:16500})
})
