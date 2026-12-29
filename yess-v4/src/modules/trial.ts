import {$,input} from '../components/ui'
import {update,balances} from '../core/ledger'
import {blank} from '../services/books'
import {api,checked,seal,unseal,SyncError,validId} from '../services/gist'

function fixture(secret:string,reply:boolean){
  const b=blank()
  const row={account:b.primary,category:'Transporte',date:'2026-01-01',note:''}
  const first=update(b,secret,{...row,id:secret,kind:'Ingreso',title:'Prueba PC',cents:5000})
  return checked(reply?update(first,'reply',{...row,id:'reply',kind:'Gasto',title:'Prueba celular',cents:1000}):first)
}

export function mountTrial(credentials:()=>string){
  const mode=input('trialMode'),code=input('trialCode'),token=input('trialToken'),reuse=input('trialReuse')
  const fields=$<HTMLFieldSetElement>('trialFields'),result=$('trialResult'),run=$('trialRun')
  const link=$<HTMLAnchorElement>('trialLink')
  function render(){
    $('trialPair').hidden=mode.value==='create'
    $('trialCopy').hidden=mode.value!=='verify'
    $('trialAccess').hidden=reuse.checked
    run.textContent=mode.value==='create'?'Crear prueba':mode.value==='reply'?'Responder':'Comprobar respuesta'
  }
  mode.onchange=()=>{result.textContent='';link.hidden=true;render()}
  code.oninput=()=>{result.textContent='';link.hidden=true}
  reuse.onchange=()=>{token.value='';render()}
  $('cloud').addEventListener('close',()=>{token.value='';reuse.checked=false;render()})
  $('trialCopy').onclick=async()=>{
    try{await navigator.clipboard.writeText(code.value);result.textContent='Código copiado. Pégalo en el paso 2 del celular.'}
    catch{code.select();result.textContent='Copia el código seleccionado y pégalo en el celular.'}
  }
  run.onclick=async()=>{
    fields.disabled=true
    link.hidden=true
    result.textContent='Verificando con GitHub…'
    try{
      const client=api(reuse.checked?credentials():token.value.trim(),true)
      const creating=mode.value==='create'
      if(creating){
        const key=crypto.randomUUID()
        const id=await client.create(await seal(fixture(key,false),key))
        code.value=id+'.'+key
        mode.value='verify'
        render()
        localStorage.setItem('yess.trial.origin.'+id,'1')
      }
      const [id,key,...rest]=code.value.trim().split('.')
      if(!id||!validId(id)||!key||!/^[a-f0-9-]{36}$/.test(key)||rest.length)throw new SyncError('Pega el código completo de la PC.')
      const origin=localStorage.getItem('yess.trial.origin.'+id)
      const reply=mode.value==='reply'
      if(reply&&origin)throw new SyncError('Responde desde el otro dispositivo.')
      if(!reply&&!origin)throw new SyncError('Comprueba la respuesta en el navegador donde creaste la prueba.')
      async function inspect(){
        const remote=await client.read(id!)
        if(remote.files.length!==1)throw new SyncError('Existen varias versiones. Inicia otra prueba.')
        const book=await unseal(remote.files[0]!.content,key!)
        const done=book.entries.length===2
        if(JSON.stringify(book)!==JSON.stringify(fixture(key!,done))||balances(book).balance[book.primary]!== (done?4000:5000))
          throw new SyncError('Los movimientos de prueba no coinciden.')
        return {remote,done}
      }
      const state=await inspect()
      link.href='https://gist.github.com/'+id
      link.hidden=false
      if(reply&&!state.done){
        const data=await seal(fixture(key,true),key)
        if((await client.read(id)).version!==state.remote.version)throw new SyncError('El Gist cambió. Vuelve a comprobarlo.')
        await client.replace(state.remote,data)
        if(!(await inspect()).done)throw new SyncError('Falta confirmar la respuesta. Vuelve a intentarlo.')
      }
      result.textContent=reply?'Gasto de $10 verificado en GitHub. Vuelve a la PC y pulsa Comprobar respuesta.':
        state.done?'Ida y vuelta confirmada · +$50 − $10 = $40. Ambos movimientos coinciden.':
        creating?'Ingreso de $50 verificado. Copia el código y abre el paso 2 en el celular.':'Pendiente del celular. El saldo sigue en $50.'
    }catch(e){result.textContent=e instanceof SyncError?e.message:'No se pudo verificar la prueba. Revisa la conexión y el almacenamiento local.'}
    finally{fields.disabled=false}
  }
}
