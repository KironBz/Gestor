// Solo la interfaz versionada. Los libros, exportaciones y solicitudes de Gist quedan fuera.
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(version).then(cache=>cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))))
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys())if(name.startsWith('yess-v4-')&&name!==version)await caches.delete(name)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url)
  if(req.method!=='GET'||url.origin!==self.location.origin)return
  const path=url.pathname==='/'||['/movimientos','/movimientos/'].includes(url.pathname)?'/index.html':url.pathname
  if(!files.includes(path))return
  event.respondWith(caches.open(version).then(async cache=>(await cache.match(path))||fetch(req)))
})
