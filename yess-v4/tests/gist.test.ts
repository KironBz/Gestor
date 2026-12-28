import {test,expect} from 'vitest'
import {api,checked,seal,unseal,tokenValid,validId} from '../src/services/gist'
import {demo} from '../src/core/ledger'

test('Cifrado de ida y vuelta con claves y datos dañados',async()=>{
  const b=demo(),phrase='yess prueba sin datos'
  const content=await seal(b,phrase)
  expect(content).not.toMatch(/Efectivo|Transporte|Mercado Pago|yess prueba/)
  expect(await unseal(content,phrase)).toEqual(b)
  expect(await seal(b,phrase)).not.toEqual(content)
  await expect(unseal(content,'otro dispositivo')).rejects.toThrow('Frase')
  await expect(unseal(content.slice(1),phrase)).rejects.toThrow('Frase')
})
test('No se suben credenciales ni se aceptan URLs en el campo ID',()=>{
  const b=demo()
  for(const secret of ['ghp_'+'x'.repeat(36),'github_pat_'+'x'.repeat(82),'Bearer ejemplo']){
    b.items[0]!.name=secret
    expect(()=>checked(b)).toThrow('credencial')
  }
  expect(tokenValid('incorrecto')).toBe(false)
  expect(()=>api('')).toThrow('token')
  expect(validId('https://gist.github.com/12345')).toBe(false)
})
