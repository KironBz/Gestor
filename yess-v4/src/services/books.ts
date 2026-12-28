import {capacity,changes,type Journal} from '../core/journal'
import {demo,validate,today,type Book} from '../core/ledger'
import {key as legacyKey} from './local'

export type RecordBook={seq?:number,id:string,name:string,data:Book,stamp:string,updated:number,created?:string}
export function blank():Book{
  const b=demo()
  b.items=b.items.filter(a=>a.id===b.primary||a.type==='category'&&!a.parent)
  b.items.find(a=>a.id===b.primary)!.initial=0
  return validate(b)
}
function record(name:string,data:Book,id=crypto.randomUUID() as string,created=today()):RecordBook{
  return {id,name,created,data:validate(data),updated:Date.now(),stamp:crypto.randomUUID()}
}
const conflict='Otra pestaña modificó el libro. Recarga para ver la última versión.'
function check(current:RecordBook|undefined,expected:RecordBook){
  if(!current||current.stamp!==expected.stamp)throw Error(conflict)
}
function open(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('yess.v4.library',1)
    req.onupgradeneeded=()=>{
      const store=req.result.createObjectStore('books',{keyPath:'stamp'})
      store.createIndex('identity','id',{unique:true})
      store.createIndex('named','name')
      req.result.createObjectStore('preferences')
    }
    req.onblocked=()=>reject(Error('Cierra las otras pestañas de YESS y vuelve a intentarlo.'))
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      const db=req.result
      db.onversionchange=()=>db.close()
      resolve(db)
    }
  })
}
// All reads, comparisons and writes in an operation share one transaction.
function run<T>(db:IDBDatabase,mode:IDBTransactionMode,work:(store:IDBObjectStore,prefs:IDBObjectStore,done:(v:T)=>void,fail:(e:unknown)=>void)=>void){
  return new Promise<T>((resolve,reject)=>{
    const tx=db.transaction(['books','preferences'],mode)
    let result:T,problem:unknown
    tx.oncomplete=()=>resolve(result)
    tx.onabort=()=>reject(problem??tx.error??Error('No se completó el guardado.'))
    function fail(error:unknown){problem=error;tx.abort()}
    try{work(tx.objectStore('books'),tx.objectStore('preferences'),v=>result=v,fail)}catch(error){fail(error)}
  })
}
export async function library(){
  const db=await open()
  function catalog<T>(change:(rows:RecordBook[],s:IDBObjectStore,p:IDBObjectStore,active:string)=>T,mode:IDBTransactionMode='readwrite'){
    return run<T>(db,mode,(s,p,done,fail)=>{
      const selected=p.get('active'),all=s.index('named').getAll()
      all.onsuccess=()=>{
        try{done(change(all.result,s,p,selected.result))}catch(error){fail(error)}
      }
    })
  }
  let current=await catalog((rows,s,p,active)=>{
    if(rows.length){
      const r=rows.find(x=>x.id===active)??rows[0]!
      validate(r.data)
      if(!r.created){
        const date=new Date(r.updated)
        r.created=new Date(date.valueOf()-date.getTimezoneOffset()*60000).toISOString().slice(0,10)
        s.put(r)
      }
      return r
    }
    const raw=localStorage.getItem(legacyKey)
    const initial=raw===null?record('Personal',blank()):record('Libro anterior',JSON.parse(raw),'legacy')
    s.add(initial)
    p.put(initial.id,'active')
    return initial
  })
  function unique(name:string,rows:RecordBook[]){
    name=name.trim()
    if(!name||name.length>35)throw Error('Escribe un nombre de 1 a 35 caracteres.')
    if(rows.some(x=>x.name.localeCompare(name,'es',{sensitivity:'base'})===0))throw Error('Ya existe un libro con ese nombre.')
    return name
  }
  const historyRange=(id:string)=>IDBKeyRange.bound(['journal',id,0],['journal',id,Number.MAX_SAFE_INTEGER])
  return {
    history:()=>run<Journal[]>(db,'readonly',(s,p,done,fail)=>{
      const expected=current
      const version=s.index('identity').getKey(expected.id)
      const req=p.getAll(historyRange(expected.id))
      req.onsuccess=()=>{
        if(version.result!==expected.stamp||current.stamp!==expected.stamp)fail(Error(conflict))
        else done(req.result.reverse())
      }
    }),
    clearHistory:()=>catalog((rows,_,p)=>{
      check(rows.find(x=>x.id===current.id),current)
      p.delete(historyRange(current.id))
    }),
    get current(){return current},
    list:()=>catalog(rows=>rows,'readonly'),
    async save(data:Book,source:Journal['source']='local',reverses?:number){
      const before=current,next=record(before.name,data,before.id,before.created)
      // Delete by the expected version, then add under the unique identity.
      // If another tab saved first the previous stamp is absent, so add aborts.
      // Both requests can be committed before returning control to the browser.
      const seq=next.seq=(before.seq??0)+1
      const journal=changes(before.data,data,seq,source,reverses)
      const tx=db.transaction(['books','preferences'],'readwrite')
      const store=tx.objectStore('books')
      const saved=new Promise<void>((resolve,reject)=>{
        tx.oncomplete=()=>resolve()
        tx.onabort=()=>reject(tx.error?.name==='ConstraintError'?Error(conflict):tx.error??Error('No se completó el guardado.'))
      })
      try{
        store.delete(before.stamp)
        store.add(next)
        const log=tx.objectStore('preferences')
        log.put(journal,['journal',before.id,seq])
        if(seq>capacity)log.delete(['journal',before.id,seq-capacity])
        tx.commit?.()
        current=next
      }catch{tx.abort()}
      await saved
    },
    async create(name:string,data:Book){
      await catalog((rows,s,p)=>{
        if(rows.length>=3)throw Error('Has alcanzado el límite de tres libros.')
        const r=record(unique(name,rows),data)
        s.add(r);p.put(r.id,'active')
      })
    },
    async rename(name:string){
      current=await catalog((rows,s)=>{
        check(rows.find(x=>x.id===current.id),current)
        const r=record(unique(name,rows.filter(x=>x.id!==current.id)),current.data,current.id,current.created)
        r.seq=current.seq
        s.delete(current.stamp);s.add(r)
        return r
      })
    },
    select:(r:RecordBook)=>catalog((rows,_,p)=>{
      const target=rows.find(x=>x.id===r.id)
      check(target,r);validate(target!.data);p.put(r.id,'active')
    }),
    remove:(r:RecordBook)=>catalog((rows,s,p,active)=>{
      if(rows.length===1||current.id===r.id||active===r.id)throw Error('Abre otro libro antes de eliminar este.')
      check(rows.find(x=>x.id===r.id),r)
      // Reserve the ID without retaining content, preventing resurrection by a stale tab.
      p.delete(historyRange(r.id))
      s.delete(r.stamp)
      s.add({id:r.id,stamp:crypto.randomUUID()})
    })
  }
}
export type Library=Awaited<ReturnType<typeof library>>
