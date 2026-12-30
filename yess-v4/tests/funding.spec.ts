import {test,expect} from '@playwright/test'
import {demo} from '../src/core/ledger'
import {key} from '../src/services/local'
for(const width of [320,1366])test('asignar dinero y proteger el ahorro '+width,async({page:p})=>{
 p.setDefaultTimeout(6000)
 const b=demo()
 b.goals=[{id:'a',name:'Laptop',target:20000,priority:1,active:true,archived:false,completed:false}]
 await p.addInitScript(({b,key})=>{if(!sessionStorage.seeded){localStorage.setItem(key,JSON.stringify(b));sessionStorage.seeded='yes'}},{b,key})
 await p.setViewportSize({width,height:720})
 await p.goto('/')
 await p.click('#savingHome')
 await p.click('#fundSavings')
 await p.selectOption('#fundFrom','Efectivo')
 await expect(p.locator('#fundPreview')).toContainText('$100.00')
 await p.click('#saveSaving')
 await expect(p.locator('#savingList')).toContainText('Faltan $100.00')
 await p.reload()
 await p.click('#expense')
 let msg=''
 p.once('dialog',d=>{msg=d.message();return d.dismiss()})
 await p.click('#save')
 expect(msg).toContain('Laptop')
 await expect(p.locator('#activity button')).toHaveCount(0)
 p.once('dialog',d=>d.accept())
 await p.click('#save')
 await p.click('#savingHome')
 await expect(p.locator('#savingList')).toContainText('Faltan $110.00')
})
test('un sobre aporta varios apartados y permite elegir el destino de transferencia',async({page:p})=>{
 p.setDefaultTimeout(6000)
 await p.setViewportSize({width:360,height:740})
 await p.goto('/')
 await p.click('#savingHome')
 await p.click('#newWish')
 await p.fill('#wishName','Escuela')
 await p.fill('#wishPrice','500')
 await p.selectOption('#sourceBag','Sobre 120')
 await expect(p.locator('.sourceLine')).toHaveCount(2)
 for(const row of await p.locator('.sourceLine').all()){
  await row.locator('div select').selectOption('percent')
  await row.locator('input').fill('50')
 }
 await p.check('#startWish')
 await p.click('#saveSaving')
 await p.locator('#savingList').getByText('Transferir',{exact:true}).click()
 await p.selectOption('#goalTransfer','cashbag')
 await p.click('#saveSaving')
 await expect(p.locator('#to')).toHaveValue('cashbag')
})
