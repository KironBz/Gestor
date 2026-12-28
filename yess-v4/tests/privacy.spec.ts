import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {native} from '../src/core/importer'

for(const width of [320,390,961,1366])test('Privacidad en Balance, préstamos y captura '+width,async({page:p})=>{
  await p.setViewportSize({width,height:800})
  await p.goto('/')
  await p.click('#income');await p.click('#save')
  await expect(p.locator('#total')).toHaveText('$215.00')
  await p.click('#eye')
  await expect(p.locator('#eye svg:visible')).toHaveCount(1)
  await expect(p.locator('#total')).toHaveText('••••')
  expect(await p.locator('#home').innerText()).not.toMatch(/\$[\d,.]+/)
  expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  await p.click('#loansNav')
  expect(await p.locator('#loans').innerText()).not.toContain('$500')
  await p.reload()
  await expect(p.locator('#total')).toHaveText('••••')
  await p.click('#expense')
  await expect(p.locator('#amount')).toHaveValue('10')
  await expect(p.locator('#amount')).toHaveCSS('color','rgba(0, 0, 0, 0)')
  await p.click('#amount')
  await expect(p.locator('#amount')).toHaveAttribute('data-reveal','yes')
  if(width<640){
    await p.locator('#pad').getByText('1',{exact:true}).click()
    await p.locator('#pad').getByText('0',{exact:true}).click()
    await expect(p.locator('#amount')).toHaveValue('10')
    await expect(p.locator('#amount')).toHaveAttribute('data-reveal','yes')
  }
  await p.click('#save')
  await expect(p.locator('#total')).toHaveText('••••')
  await p.click('#gear')
  await expect(p.locator('#hideAmounts')).toBeChecked()
  await p.uncheck('#hideAmounts')
  await p.click('#balanceNav')
  await expect(p.locator('#total')).toHaveText('$205.00')
})
test('Informes con códigos, importes reales y respaldo íntegro',async({page:p})=>{
  await p.goto('/')
  await p.click('#income');await p.click('#save')
  await p.click('#eye');await p.click('#gear');await p.check('#codeReports')
  await p.reload();await p.click('#gear');await p.click('#exportHub')
  async function download(format:string){
    await p.selectOption('#exportFormat',format)
    const file=p.waitForEvent('download')
    await p.click('#exportNow')
    const d=await file
    return {text:(await readFile(await d.path())).toString(),name:d.suggestedFilename()}
  }
  for(const type of ['ai','simple','xlsx','csv']){
    const {name,text}=await download(type)
    await expect(p.locator('#exportCoded')).toBeChecked()
    await expect(p.locator('#exportDetail')).toBeHidden()
    expect(name).not.toContain('Libro-anterior')
    expect(text).not.toMatch(/Transporte|Efectivo|Libro anterior/)
    expect(text).toContain('Categoría 1')
    expect(text).toContain('50')
    expect(await p.locator('#exportPreview').innerText()).not.toContain('$50')
  }
  await p.uncheck('#exportCoded')
  await p.check('#exportDetail')
  await p.check('#exportCoded')
  await expect(p.locator('#exportDetail')).not.toBeChecked()
  const b=native(JSON.parse((await download('full')).text))
  expect(b.entries[0]?.cents).toBe(5000)
  expect(b.entries[0]?.account).toBe('Efectivo')
})
