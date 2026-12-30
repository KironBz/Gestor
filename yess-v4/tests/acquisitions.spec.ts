import {test,expect} from '@playwright/test'
import {demo,find} from '../src/core/ledger'
import {key} from '../src/services/local'
for(const width of [320,1366])test('Plata → Dinn → compra, guardar y desvincular '+width,async({page:p})=>{
 p.setDefaultTimeout(5500)
 const b=demo(),date='2025-12-20'
 find(b,'mp').name='Dinn'
 b.items.push({id:'cc',type:'account',nature:'Crédito',initial:0,color:'#554433',emoji:'💳',name:'Plata',
 card:{limit:100000,issuer:'',network:'',digits:'',cut:22,pay:10,since:'2025-01-01',status:'Activa',minimums:{}}})
 b.goals=[{id:'g',active:true,name:'Regalo navideño',priority:1,target:100000,account:'mp',completed:false,archived:false}]
 b.entries=[{id:'d',date,account:'cc',to:'mp',category:'Transferencia',title:'',note:'',kind:'Transferencia',cents:60000,terms:{count:6,fee:0,from:date}},
 {id:'cash',date,account:'mp',category:'Otro',title:'Regalo',note:'',kind:'Gasto',cents:100000},
 {id:'pay',date:'2026-03-01',account:'mp',to:'cc',category:'Transferencia',title:'',note:'',kind:'Transferencia',cents:20000}]
 await p.setViewportSize({width,height:700})
 await p.addInitScript(({key,b})=>{if(!sessionStorage.seeded){localStorage.setItem(key,JSON.stringify(b));sessionStorage.seeded='yes'}},{key,b})
 await p.goto('/')
 await p.click('#savingHome')
 const list=p.locator('#savingList')
 await list.getByText('Adquirir',{exact:true}).click()
 await p.selectOption('#acqMode','mixed')
 await p.selectOption('#acqDebt','d')
 await p.selectOption('#acqCash','cash')
 await expect(p.locator('#acqPreview')).toContainText('$400.00')
 await p.click('#saveSaving')
 await expect(list).toContainText('Liquidación · 60 % · 2 de 6')
 await expect(p.locator('#savingCount')).toContainText('0 de 5')
 await p.reload()
 await p.click('#savingHome')
 await expect(list).toContainText('En liquidación')
 await list.locator('summary').click()
 await expect(list).toContainText('Abono aplicado')
 expect(await list.evaluate(x=>x.scrollWidth<=x.clientWidth+1)).toBe(true)
 p.once('dialog',d=>d.accept())
 await list.getByText('Desvincular').click()
 await expect(list).toContainText('Activar')
})
for(const loan of [false,true])test('Registrar durante adquisición '+(loan?'financiamiento':'contado'),async({page:p})=>{
 p.setDefaultTimeout(5000)
 await p.goto('/')
 await p.click('#savingHome')
 await p.click('#newWish')
 await p.fill('#wishName','Libro')
 await p.fill('#wishPrice','75')
 await p.click('#saveSaving')
 await p.locator('#savingList').getByText('Adquirir').click()
 if(loan){
   await p.selectOption('#acqMode','loan')
   await p.click('#acqDebtNew')
   await expect(p.locator('#loanType')).toHaveValue('Compra financiada')
   await p.click('#saveLoan')
 }else{
   await p.click('#acqCashNew')
   await expect(p.locator('#title')).toHaveValue('Libro')
   await p.click('#save')
 }
 await expect(p.locator('#acqPreview')).toContainText('$75.00')
 await p.click('#saveSaving')
 await expect(p.locator('#savingList')).toContainText(loan?'En liquidación':'Cumplida')
})
test('Crear cargo de tarjeta desde la meta y revisar el enlace sin volver a cobrar',async({page:p})=>{
 p.setDefaultTimeout(8000)
 const b=demo()
 b.items.push({id:'cc',type:'account',nature:'Crédito',initial:0,color:'#554433',emoji:'💳',name:'Plata',
 card:{limit:100000,issuer:'',network:'',digits:'',cut:22,pay:10,since:'2025-01-01',status:'Activa',minimums:{}}})
 b.goals=[{id:'g',name:'Regalo',priority:1,target:60000,completed:true,archived:false,final:60000}]
 await p.addInitScript(({key,b})=>{if(!sessionStorage.seeded){localStorage.setItem(key,JSON.stringify(b));sessionStorage.seeded='yes'}},{key,b})
 await p.goto('/')
 await p.click('#savingHome')
 await p.click('#savingTabs button:last-child')
 await p.locator('#savingList').getByText('Vincular compra').click()
 await p.selectOption('#acqMode','card')
 await p.click('#acqDebtNew')
 await expect(p.locator('#account')).toHaveValue('cc')
 await p.selectOption('#purchaseMode','Meses sin intereses')
 await p.fill('#termMonths','6')
 await p.click('#save')
 await expect(p.locator('#acqPreview')).toContainText('$600.00')
 await p.click('#saveSaving')
 await expect(p.locator('#savingList')).toContainText('0 de 6 cuotas')
 await p.click('#savingList summary')
 await p.locator('#savingList').getByText('Editar vínculos').click()
 await p.click('#saveSaving')
 await p.click('#savings [data-close]')
 await p.click('#cardHome')
 await expect(p.locator('.creditNumber')).toHaveText('$400.00')
 await expect(p.locator('#cardEvents button')).toHaveCount(1)
})
