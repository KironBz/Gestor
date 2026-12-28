export function readPref(key:string){
  try{return localStorage.getItem('yess.v4.ui.'+key)}catch{return null}
}
export function savePref(key:string,value:string){
  try{localStorage.setItem('yess.v4.ui.'+key,value)}catch{/* Sesión sin persistencia */}
}
const short=new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric'})
export function dateLabel(d:string){
  if(!/^\d{4}-\d\d-\d\d$/.test(d))return d
  const format=readPref('dateStyle')
  return format==='Texto corto'?short.format(new Date(d+'T12:00:00')):format==='DD/MM/YYYY'?d.split('-').reverse().join('/'):d.replaceAll('-','/')
}
