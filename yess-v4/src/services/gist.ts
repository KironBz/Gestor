import type {Book} from '../core/ledger'
import {native} from '../core/importer'

export const limit=960000
export class SyncError extends Error{
  constructor(message:string,readonly status=0,readonly wait=0){super(message)}
}
export function tokenValid(value:string){
  return /^(gh[pousr]_[A-Za-z0-9]{30,255}|github_pat_[A-Za-z0-9_]{40,255})$/.test(value)
}
export const validId=(s:string)=>/^[a-f0-9]{5,64}$/.test(s)
const encoder=new TextEncoder()
function base64(bytes:Uint8Array){
  let out=''
  for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(out)
}
function bytes(text:string){
  return Uint8Array.from(atob(text),c=>c.charCodeAt(0))
}
async function key(phrase:string,salt:Uint8Array<ArrayBuffer>){
  const secret=await crypto.subtle.importKey('raw',encoder.encode(phrase),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',iterations:600000,hash:'SHA-256',salt},secret,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
const aad=encoder.encode('yess.gist.v1')
export function checked(book:Book){
  const raw=JSON.stringify(book)
  if(/gh[pousr]_|github_pat_|bearer\s|"[^"]*(token|api[_-]?key|secret|__credentials)[^"]*"\s*:/i.test(raw))
    throw new SyncError('Se detectó una posible credencial en el libro. Revisa los datos antes de sincronizar.')
  return native(JSON.parse(raw))
}
export async function seal(book:Book,phrase:string){
  const data=checked(book)
  if(phrase.trim().length<12||tokenValid(phrase))throw new SyncError('Elige una frase de al menos 12 caracteres diferente del token.')
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
  const plain=encoder.encode(JSON.stringify({__metadata:{appName:'yess',version:1,lastSync:new Date().toISOString()},book:data}))
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},await key(phrase,salt),plain)
  const content=JSON.stringify({format:'yess.gist.v1',salt:base64(salt),iv:base64(iv),data:base64(new Uint8Array(encrypted))})
  if(content.length>limit)throw new SyncError('La copia cifrada supera 960 KB. Usa el respaldo JSON local.')
  return content
}
export async function unseal(content:string,phrase:string):Promise<Book>{
  try{
    if(content.length>limit)throw Error()
    const env=JSON.parse(content)
    if(env.format!=='yess.gist.v1'||typeof env.data!=='string')throw Error()
    const salt=bytes(env.salt),iv=bytes(env.iv)
    if(salt.length!==16||iv.length!==12)throw Error()
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},await key(phrase,salt),bytes(env.data))
    const r=JSON.parse(new TextDecoder().decode(plain))
    if(r.__metadata?.version!==1||r.__metadata.appName!=='yess')throw Error()
    return checked(r.book)
  }catch{throw new SyncError('Frase incorrecta o copia dañada. No se aplicaron cambios.')}
}
export type Remote={id:string,version:string,files:{name:string,content:string}[]}
export function api(token:string,trial=false){
  const marker='YESS 4 · Prueba 17.1'
  if(!tokenValid(token))throw new SyncError('Revisa el formato del token de GitHub.')
  async function request(path:string,method='GET',body?:unknown){
    const ctrl=new AbortController()
    const timer=setTimeout(()=>ctrl.abort(),20000)
    try{
      const res=await fetch('https://api.github.com/'+path,{
        method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},
        signal:ctrl.signal,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
        body:body?JSON.stringify(body):undefined
      })
      if(res.status===401)throw new SyncError('Token rechazado. Introduce otro para continuar.',401)
      if(res.status===429||res.status===403&&(res.headers.get('x-ratelimit-remaining')==='0'||res.headers.has('retry-after'))){
        const wait=Number(res.headers.get('retry-after'))*1000||Number(res.headers.get('x-ratelimit-reset'))*1000-Date.now()
        throw new SyncError('GitHub limitó las solicitudes.',429,wait>0?wait:60000)
      }
      if(res.status===403)throw new SyncError('Revisa los permisos de lectura y escritura de Gists.',403)
      if(res.status===404)throw new SyncError('Gist no encontrado. Comprueba el ID y los permisos.',404)
      if(!res.ok)throw new SyncError('GitHub respondió '+res.status+'. Vuelve a comprobar el estado.',res.status)
      return await res.json()
    }catch(e){
      if(e instanceof SyncError)throw e
      throw new SyncError('No se pudo conectar con GitHub.',503)
    }finally{clearTimeout(timer)}
  }
  const endpoint=(id:string)=>{
    if(!validId(id))throw new SyncError('Introduce solo el ID hexadecimal del Gist.')
    return 'gists/'+id
  }
  async function read(id:string):Promise<Remote>{
    const g=await request(endpoint(id))
    if((g.description===marker)!==trial)throw new SyncError('El Gist de prueba y el libro personal deben permanecer separados.')
    if(g.id!==id||g.public!==false||g.truncated||!g.files)throw new SyncError('Solo se admiten Gists secretos completos de YESS 14.5.')
    const names=Object.keys(g.files).sort()
    if(!names.length||names.length>8||names.some(n=>!/^yess4-[a-f0-9-]{36}\.json$/.test(n)))
      throw new SyncError('Este Gist no es un respaldo exclusivo de YESS 14.5. Crea uno nuevo para proteger el anterior.')
    const files=names.map(name=>{
      const f=g.files[name]
      if(f.truncated||typeof f.content!=='string'||f.content.length>limit)throw new SyncError('Copia incompleta o demasiado grande. Se conserva el libro local.')
      return {name,content:f.content as string}
    })
    const digest=await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(files)))
    return {id,version:base64(new Uint8Array(digest)),files}
  }
  return {
    read,
    async test(){
      const user=await request('user')
      if(!user.login)throw new SyncError('GitHub no confirmó el usuario.')
      return user.login as string
    },
    async create(content:string){
      const name='yess4-'+crypto.randomUUID()+'.json'
      const g=await request('gists','POST',{public:false,description:trial?marker:'YESS 4',files:{[name]:{content}}})
      if(!validId(g.id)||g.public!==false)throw new SyncError('GitHub no confirmó la creación de un Gist secreto.')
      return g.id as string
    },
    async replace(remote:Remote,content:string){
      // Only retire the exact versions seen. Concurrent uploads use distinct filenames.
      const files:Record<string,{content:string}|null>={}
      for(const f of remote.files)files[f.name]=null
      files['yess4-'+crypto.randomUUID()+'.json']={content}
      await request(endpoint(remote.id),'PATCH',{files})
    }
  }
}
