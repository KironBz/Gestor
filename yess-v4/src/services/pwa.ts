export function setupPwa(){
  if(!import.meta.env.PROD||location.protocol==='file:'||!('serviceWorker' in navigator))return
  const label=document.getElementById('offlineState')!
  label.hidden=false
  label.textContent='Preparando uso sin conexión…'
  navigator.serviceWorker.register('/service-worker.js',{updateViaCache:'none'}).then(reg=>{
    const report=()=>{
      label.textContent=reg.waiting?'Actualización lista. Cierra todas las ventanas de YESS y vuelve a abrir.':
        reg.active?'Disponible sin conexión':'Preparando uso sin conexión…'
    }
    const watch=()=>reg.installing?.addEventListener('statechange',report)
    watch()
    reg.addEventListener('updatefound',watch)
    navigator.serviceWorker.ready.then(report)
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden)reg.update().catch(()=>{})
    })
    report()
  }).catch(()=>{label.textContent='Sin conexión no disponible en este navegador'})
}
