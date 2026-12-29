import {test,expect,type Page} from '@playwright/test'
const token='ghp_'+'x'.repeat(36),phrase='frase de prueba local',id='1234567890abcdef01234567890abcde'
type Files=Record<string,{content:string}>
function mock(){
  const server={files:{} as Files,writes:0,reads:0,status:200,description:'',public:false}
  async function install(p:Page){
    await p.route('https://api.github.com/**',async route=>{
      const req=route.request()
      const path=new URL(req.url()).pathname
      if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PATCH'}})
      expect(req.headers()['authorization']).toBe('Bearer '+token)
      if(server.status!==200)return route.fulfill({status:server.status,json:{}})
      if(path==='/user')return route.fulfill({json:{login:'prueba'}})
      if(req.method()==='POST'||req.method()==='PATCH'){
        const payload=req.postDataJSON()
        if(req.method()==='POST')server.description=payload.description
        if(req.method()==='POST')expect(payload.public).toBe(false)
        expect(req.postData()).not.toMatch(/ghp_|frase de prueba|Transporte|Efectivo|Mercado Pago/)
        for(const name of Object.keys(payload.files)){
          if(!payload.files[name])delete server.files[name]
          else server.files[name]=payload.files[name]
        }
        server.writes++
      }else server.reads++
      await route.fulfill({json:{id,description:server.description,public:server.public,files:server.files}})
    })
    await p.goto('/')
    await p.click('#gear')
    await p.click('#syncHub')
  }
  return {server,install}
}
async function create(p:Page,remember=false){
  await p.fill('#cloudToken',token)
  await p.fill('#cloudPhrase',phrase)
  await p.fill('#cloudRepeat',phrase)
  if(remember)await p.check('#cloudRemember')
  await p.click('#cloudLink')
  await expect(p.locator('#cloudState')).toHaveText('Sincronizado')
  await expect(p.locator('#cloudId')).toHaveValue(id)
}
async function change(p:Page,button='#income'){
  await p.click('#closeCloud');await p.click('#balanceNav')
  await p.click(button);await p.click('#save')
  await expect(p.locator('#saveStatus')).toContainText('Guardado')
}
test('Dos dispositivos, conflicto, revisión y descarga local previa',async({page:p,browser})=>{
  const {install,server}=mock()
  await p.setViewportSize({width:320,height:740})
  await install(p)
  expect(server.reads+server.writes).toBe(0)
  await create(p)
  expect(await p.evaluate(()=>JSON.stringify(localStorage))).not.toContain(token)
  expect(await p.locator('#cloud .fields').evaluate(x=>x.scrollWidth<=x.clientWidth)).toBe(true)
  const other=await browser.newPage({storageState:{cookies:[],origins:[]}})
  await install(other)
  await other.selectOption('#cloudAction','link')
  await other.fill('#gistId',id)
  await other.fill('#cloudToken',token)
  await other.fill('#cloudPhrase','una frase distinta')
  await other.click('#cloudLink')
  await expect(other.locator('#cloudFeedback')).toContainText('Frase incorrecta')
  await other.fill('#cloudPhrase',phrase)
  await other.click('#cloudLink')
  await expect(other.locator('#cloudCompare')).toBeVisible()
  await change(p)
  await p.click('#syncStatus');await p.click('#cloudNow')
  await expect(p.locator('#cloudState')).toHaveText('Sincronizado')
  expect(server.writes).toBe(2)
  expect(Object.keys(server.files)).toHaveLength(1)
  other.on('dialog',d=>d.accept())
  await other.click('#cloudPush')
  await expect(other.locator('#cloudFeedback')).toContainText('cambió')
  expect(server.writes).toBe(2)
  await other.click('#cloudNow')
  await expect(other.locator('#cloudVersions')).toContainText('$215.00')
  const backup=other.waitForEvent('download')
  await other.getByText('Usar esta versión en el dispositivo').click()
  expect((await backup).suggestedFilename()).toContain('antes-de-restaurar')
  await expect(other.locator('#total')).toHaveText('$215.00')
  await other.close()
})
test('El último cambio reinicia el minuto y la conexión se recupera',async({page:p,context})=>{
  const {install,server}=mock()
  await p.clock.install()
  await install(p);await create(p)
  await change(p)
  await expect(p.locator('#syncStatus')).toContainText('pendientes')
  await p.clock.fastForward(40000)
  await p.click('#expense');await p.click('#save')
  await expect(p.locator('#saveStatus')).toContainText('Guardado')
  await p.clock.fastForward(35000)
  expect(server.writes).toBe(1)
  await p.clock.fastForward(26000)
  await expect(p.locator('#syncStatus')).toHaveText('Sincronizado')
  expect(server.writes).toBe(2)
  await context.setOffline(true)
  await p.click('#income');await p.click('#save')
  await expect(p.locator('#syncStatus')).toContainText('Sin conexión')
  await p.clock.fastForward(65000)
  expect(server.writes).toBe(2)
  await context.setOffline(false)
  await expect(p.locator('#syncStatus')).toHaveText('Sincronizado')
  expect(server.writes).toBe(3)
})
test('Bloquea Gist público, datos alterados y elimina el token ante 401',async({page:p})=>{
  const {install,server}=mock()
  await install(p);await create(p,true)
  await change(p)
  await p.click('#syncStatus')
  server.public=true
  await p.click('#cloudNow')
  await expect(p.locator('#cloudFeedback')).toContainText('secretos')
  server.public=false
  server.files[Object.keys(server.files)[0]!]!.content='{}'
  await p.click('#cloudNow')
  await expect(p.locator('#cloudFeedback')).toContainText('dañada')
  server.status=401
  await p.click('#cloudNow')
  await expect(p.locator('#cloudFeedback')).toContainText('Token rechazado')
  expect(await p.evaluate(()=>JSON.stringify(localStorage))).not.toContain(token)
  expect(server.writes).toBe(1)
})
test('Reintento de red, bloqueo sin frase persistida y desvinculación',async({page:p})=>{
  const {install,server}=mock()
  await p.clock.install()
  await install(p);await create(p,true)
  await change(p)
  await p.click('#syncStatus')
  server.status=503
  await p.click('#cloudNow')
  await expect(p.locator('#cloudState')).toContainText('1/3 en 7 s')
  server.status=200
  await p.clock.fastForward(7100)
  await expect(p.locator('#cloudState')).toHaveText('Sincronizado')
  expect(server.writes).toBe(2)
  await p.reload()
  await expect(p.locator('#syncStatus')).toHaveText('Gist bloqueado')
  expect(await p.evaluate(()=>JSON.stringify(localStorage))).not.toContain(phrase)
  await p.click('#syncStatus')
  await p.fill('#cloudPhrase',phrase)
  await p.click('#cloudLink')
  await expect(p.locator('#cloudState')).toHaveText('Sincronizado')
  p.once('dialog',d=>d.accept())
  await p.click('#cloudForget')
  await expect(p.locator('#cloudState')).toHaveText('Solo local')
  expect(await p.evaluate(()=>JSON.stringify(localStorage))).not.toContain(token)
  await expect(p.locator('#total')).toHaveText('$215.00')
  expect(server.writes).toBe(2)
})
test('Un segundo libro no hereda la conexión ni reutiliza el Gist del primero',async({page:p})=>{
  const {install,server}=mock()
  await install(p);await create(p,true)
  await p.click('#closeCloud');await p.click('#bookSwitch');await p.click('#newBook')
  await p.fill('#bookName','Prueba de separación');await p.click('#bookSubmit')
  await expect(p.locator('#bookSwitch')).toHaveText('Prueba de separación')
  await p.click('#syncStatus')
  await expect(p.locator('#cloudState')).toHaveText('Solo local')
  await p.selectOption('#cloudAction','link')
  await p.fill('#gistId',id)
  await p.fill('#cloudToken',token)
  await p.fill('#cloudPhrase',phrase)
  await p.click('#cloudLink')
  await expect(p.locator('#cloudFeedback')).toContainText('otro libro')
  expect(server.writes).toBe(1)
})
test('17.1 · ida y vuelta aislada, integridad y protección del libro personal',async({page:p,browser})=>{
  const {server,install}=mock()
  const phone=await browser.newPage({viewport:{width:320,height:680},storageState:{cookies:[],origins:[]}})
  for(const device of [p,phone]){
    await install(device)
    await device.click('#syncTrial summary')
    await device.fill('#trialToken',token)
  }
  const send=async(device:Page,message:string)=>{
    await device.click('#trialRun')
    await expect(device.locator('#trialResult')).toContainText(message)
  }
  await send(p,'Ingreso de $50')
  const code=await p.inputValue('#trialCode')
  await send(p,'Pendiente')
  await p.selectOption('#trialMode','reply')
  await send(p,'otro dispositivo')
  await p.selectOption('#trialMode','verify')
  await phone.selectOption('#trialMode','reply')
  await phone.fill('#trialCode',code.slice(0,-1)+(code.endsWith('a')?'b':'a'))
  await send(phone,'Frase incorrecta')
  await phone.fill('#trialCode',code)
  const marker=server.description
  server.description='YESS 4'
  await send(phone,'separados')
  expect(server.writes).toBe(1)
  server.description=marker
  await send(phone,'Gasto de $10')
  await send(phone,'Gasto de $10')
  expect(server.writes).toBe(2)
  expect(await phone.locator('#cloud .fields').evaluate(x=>x.scrollWidth<=x.clientWidth)).toBe(true)
  await send(p,'Ida y vuelta confirmada')
  for(const device of [p,phone]){
    await device.click('#closeCloud')
    await expect(device.locator('#trialToken')).toHaveValue('')
    expect(await device.evaluate(()=>JSON.stringify(localStorage))).not.toContain(token)
    await device.click('#balanceNav')
  }
  await expect(p.locator('#total')).toHaveText('$165.00')
  await expect(phone.locator('#total')).toHaveText('$0.00')
  await phone.close()
})
