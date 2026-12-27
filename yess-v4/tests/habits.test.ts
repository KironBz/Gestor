import {test,expect} from 'vitest'
import {demo,find,type Entry} from '../src/core/ledger'
import {habits} from '../src/core/habits'
const item:Entry={id:'x',date:'2026-01-10',kind:'Gasto',category:'mobile1',account:'mp',person:'mom',title:'Recarga papá',cents:2000,note:''}
function sample(n:number){
  const b=demo()
  b.entries=Array.from({length:n},(_,i)=>({...item,id:'e'+i}))
  return b
}
test('la escritura parcial solo propone títulos y los datos escasos solo se sugieren',()=>{
  expect(habits(sample(4),'Gasto','rec').titles).toEqual(['Recarga papá'])
  expect(habits(sample(4),'Gasto','rec').advice).toHaveLength(0)
  expect(habits(sample(2),'Gasto','Recarga papá').advice.every(a=>!a.auto)).toBe(true)
  expect(habits(sample(3),'Gasto',' RECARGA   papa ').advice.filter(x=>x.auto)).toHaveLength(4)
})
test('importe variable, persona cambiante y categorías ambiguas',()=>{
  const b=sample(5)
  b.entries[0]={...item,person:undefined,account:'Efectivo',category:'Otro',cents:1000}
  b.entries[1]!.category='Otro'
  const {advice}=habits(b,'Gasto',item.title)
  expect(advice.filter(x=>x.auto).map(x=>x.field)).toEqual(['account'])
  expect(advice.filter(x=>x.field==='amount').map(x=>[x.value,x.auto])).toEqual([['10.00',false],['20.00',false]])
  expect(advice.filter(x=>x.field==='category')).toHaveLength(2)
})
test('sin mezclar ingreso y gasto, resguardos, financiación ni elementos archivados',()=>{
  const b=sample(5)
  expect(habits(b,'Ingreso',item.title).count).toBe(0)
  expect(habits(b,'Transferencia',item.title).count).toBe(0)
  b.entries[0]!.account='held'
  b.entries[1]!.review='revisar'
  b.entries[2]!.terms={from:item.date,fee:0,count:3}
  b.entries[3]!.parts=[]
  b.entries[4]!.renewal={service:'s',period:'2026-01'}
  expect(habits(b,'Gasto',item.title).count).toBe(0)
  const archived=sample(5)
  find(archived,'mobile1').archived=true
  expect(habits(archived,'Gasto',item.title).count).toBe(0)
})
test('solo toma las diez coincidencias más recientes',()=>{
  const b=sample(11)
  b.entries[0]={...item,date:'2025-01-01',cents:5}
  expect(habits(b,'Gasto',item.title).advice.find(x=>x.field==='amount')).toMatchObject({value:'20.00',auto:true})
})
test('transporte sin título distingue ingreso diario y pasaje',()=>{
  const b=sample(6)
  b.entries.forEach((e,i)=>{e.category='Transporte';e.title='';e.kind=i<3?'Ingreso':'Gasto';e.cents=i<3?5000:1000})
  expect(habits(b,'Ingreso','transporte').advice.find(x=>x.field==='amount')?.value).toBe('50.00')
  expect(habits(b,'Gasto','transporte').advice.find(x=>x.field==='amount')?.value).toBe('10.00')
})
test('una tarifa antigua mayoritaria no bloquea tres pasajes recientes iguales',()=>{
  const b=sample(10)
  for(const [i,e] of b.entries.entries()){
    e.title=''
    e.category='Transporte'
    e.date=i<7?'2026-01-02':'2026-01-03'
    e.cents=i<7?1500:1000
  }
  const amounts=()=>habits(b,'Gasto','Transporte').advice.filter(x=>x.field==='amount')
  expect(amounts()).toEqual([{field:'amount',value:'10.00',count:3,auto:true}])
  b.entries[9]!.cents=1250
  expect(amounts().every(a=>!a.auto)).toBe(true)
})
