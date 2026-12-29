import {test,expect} from '@playwright/test'
import {demo,type Item,type Entry} from '../src/core/ledger'
import {key} from '../src/services/local'
for(const width of [320,1366])test('Pago con anticipo y confirmación de corte '+width,async({page:p})=>{
 const b=demo()
 const a:Item={id:'cc',type:'account',nature:'Crédito',name:'Plata',initial:0,emoji:'💳',color:'#406090',card:{limit:300000,cut:20,pay:5,since:'2025-01-01',issuer:'',digits:'',network:'',status:'Activa',minimums:{},advances:true}}
 b.items.push(a)
 const e:Entry={id:'x',account:'cc',kind:'Gasto',date:'2025-02-10',title:'Curso',note:'',cents:20000,category:'Otro'}
 b.entries=[{...e,id:'y',title:'Celular',cents:140000,date:'2025-03-10',terms:{count:7,fee:0,from:'2025-03-10'}},e]
 await p.setViewportSize({width,height:720})
 await p.addInitScript(([k,v])=>{if(!sessionStorage.seeded){localStorage.setItem(k!,v!);sessionStorage.seeded='1'}},[key,JSON.stringify(b)])
 await p.goto('/')
 await p.click('#cardHome')
 await p.click('#payCard')
 await p.fill('#date','2025-03-15')
 async function enter(value:string){
   if(width!==320)return p.fill('#amount',value)
   await p.click('#clear')
   for(const digit of value)await p.locator('#pad').getByText(digit,{exact:true}).click()
 }
 await enter('300')
 await expect(p.locator('#cardPreview')).toContainText('Curso · $200.00')
 await expect(p.locator('#cardPreview')).toContainText('Celular · 1/7 · $100.00')
 await enter('450')
 await expect(p.locator('#cardPreview')).toContainText('Saldo a favor')
 await p.selectOption('#cardAction','advance')
 await expect(p.locator('#cardPreview')).toContainText('Adelanto')
 await p.click('#save')
 await p.getByText('Confirmar y comparar cortes').click()
 const old=p.locator('[data-cut="2025-02-20"]')
 await old.locator('summary').click()
 await old.locator('input').fill('210')
 await old.locator('button').first().click()
 await expect(old).toContainText('Diferencia · +$10.00')
 await p.reload()
 await p.click('#cardHome')
 await expect(old).toContainText('Confirmado')
 await expect(p.locator('#cardPayments')).toContainText('Adelanto')
 await p.locator('#cardEvents button').first().click()
 await expect(p.locator('#cardAction')).toHaveValue('advance')
 await p.reload()
 await p.click('#movesNav')
 await p.locator('#activity button').filter({hasText:'Adelantar mensualidades'}).first().click()
 await p.click('#sheetCopy')
 await expect(p.locator('#cardAction')).toHaveValue('advance')
})
