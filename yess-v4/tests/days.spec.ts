import {test,expect} from '@playwright/test'
import {demo,today,type Entry} from '../src/core/ledger'
import {shift} from '../src/core/budgets'
import {key} from '../src/services/local'

for(const width of [320,1366])test('Movimientos agrupados, editar y filtrar sin afectar Balance '+width,async({page:p})=>{
  const b=demo(),d=today(),y=shift(d,-1)
  b.entries=[d,d,y,'2025-12-31','2025-11-20'].map((date,i):Entry=>({date,id:String(i),title:'Registro '+i,category:'Transporte',kind:i===1?'Ingreso':'Gasto',account:'Efectivo',cents:1000,note:'',time:i===1?'09:15':undefined}))
  await p.addInitScript(({key,b})=>localStorage.setItem(key,JSON.stringify(b)),{key,b})
  await p.setViewportSize({width,height:700})
  await p.goto('/')
  await p.click('#movesNav')
  const days=p.locator('#activity .dayGroup')
  await expect(days).toHaveCount(4)
  await expect(days.first().locator('h4')).toContainText('Hoy')
  await expect(days.nth(1).locator('h4')).toContainText('Ayer')
  await expect(days.first().locator('button')).toHaveCount(2)
  await expect(days.first()).toContainText('09:15')
  await expect(days.nth(2).locator('time')).toContainText('31 de diciembre de 2025')
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  await p.selectOption('#activityMonth','2025-12')
  await expect(days).toHaveCount(1)
  await days.locator('button').click()
  await p.click('#sheetEdit')
  await expect(p.locator('#title')).toHaveValue('Registro 3')
  await p.keyboard.press('Escape')
  await p.click('#balanceNav')
  await expect(p.locator('#activityMonth')).toBeHidden()
  await expect(p.locator('#activity button:visible')).toHaveCount(4)
  await p.click('#movesNav')
  await p.selectOption('#filter','Ingreso')
  await expect(days).toHaveCount(1)
  await expect(days).toContainText('Registro 1')
})
