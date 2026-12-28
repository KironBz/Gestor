export const $ = <T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export const input=(id:string)=> $<HTMLInputElement>(id)
const currency=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'})
export const pesos=(n:number)=>typeof document!=='undefined'&&document.documentElement.dataset.amounts==='hidden'?'••••':currency.format(n/100)
export const safe=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
