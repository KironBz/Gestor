import {test,expect} from '@playwright/test'
import {demo} from '../src/core/ledger'
import {key} from '../src/services/local'
for(const width of [320,1366])test('regalo sin gastos y compra de segunda mano '+width,async({page:p})=>{
 p.setDefaultTimeout(6000)
 const b=demo()
 b.goals=[{id:'a',name:'Teléfono',target:20000,priority:1,active:true,archived:false,completed:false}]
 b.entries=[{id:'x',account:'Efectivo',kind:'Gasto',date:'2025-01-10',title:'Equipo',category:'Otro',note:'',cents:5000},
 {id:'y',account:'mp',kind:'Gasto',date:'2025-01-10',title:'Resto',category:'Otro',note:'',cents:3000}]
 await p.addInitScript(({b,key})=>{if(!sessionStorage.seeded){localStorage.setItem(key,JSON.stringify(b));sessionStorage.seeded='yes'}},{b,key})
 await p.setViewportSize({width,height:690})
 await p.goto('/')
 await p.click('#savingHome')
 const list=p.locator('#savingList')
 await list.getByText('Adquirir',{exact:true}).click()
 await p.selectOption('#acqMode','gift')
 await expect(p.locator('#acqCash')).toBeHidden()
 await p.click('.productData summary')
 await p.fill('#actualProduct','Infinix')
 await p.check('#usedProduct')
 await p.click('#saveSaving')
 await p.reload()
 await expect(p.locator('#total')).toHaveText('$85.00')
 await p.click('#savingHome')
 await expect(list).toContainText('Regalo recibido')
 await expect(list).toContainText('Infinix · Segunda mano')
 await list.locator('summary').click()
 await list.getByText('Editar regalo').click()
 await p.selectOption('#acqMode','cash')
 await p.selectOption('#acqCash','x')
 await p.click('#addCash')
 await p.selectOption('#extraRows select','y')
 await expect(p.locator('#acqPreview')).toContainText('$80.00')
 await p.click('#saveSaving')
 await expect(list).toContainText('$120.00')
 await expect(list).toContainText('Pagado de contado')
 expect(await list.evaluate(x=>x.scrollWidth<=x.clientWidth+1)).toBe(true)
})
test('una diferencia propone transferir solo lo que queda en el apartado',async({page:p})=>{
 const b=demo()
 b.items.find(x=>x.id==='cashbag')!.initial=6500
 b.goals=[{id:'a',name:'Kit',target:10000,priority:1,account:'cashbag',archived:false,completed:false,acquisition:{expense:'x'}}]
 b.entries=[{id:'x',account:'cashbag',kind:'Gasto',date:'2025-01-10',title:'Equipo',category:'Otro',note:'',cents:5000}]
 await p.addInitScript(({b,key})=>localStorage.setItem(key,JSON.stringify(b)),{b,key})
 await p.goto('/')
 await p.click('#savingHome')
 await p.click('#savingList summary')
 await p.getByText('Preparar transferencia',{exact:true}).click()
 await expect(p.locator('#account')).toHaveValue('cashbag')
 await expect(p.locator('#amount')).toHaveValue('15.00')
})
