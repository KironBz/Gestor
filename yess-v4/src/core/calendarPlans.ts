import type {Book} from './ledger'
export type CalendarPlan={id:string,title:string,date:string,end:string,kind:'Ingreso'|'Gasto'|'Evento',cents:number,noSchool:boolean,entry?:string}
export function checkCalendarPlans(b:Book){
  const ids=new Set<string>(),used=new Set<string>()
  const valid=(s:string)=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
  if(b.calendarPlans!==undefined&&!Array.isArray(b.calendarPlans))throw Error('Revisa los eventos del calendario.')
  for(const p of b.calendarPlans??[]){
    if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id)||typeof p.title!=='string'||!p.title.trim()||p.title.length>100||
       !valid(p.date)||!valid(p.end)||p.end<p.date||!['Ingreso','Gasto','Evento'].includes(p.kind)||typeof p.noSchool!=='boolean'||
       !Number.isSafeInteger(p.cents)||p.cents<0||p.cents>999999999999||(!p.cents&&!p.noSchool)||p.kind!=='Evento'&&(!p.cents||p.noSchool||p.end!==p.date))
      throw Error('Revisa el nombre, las fechas y el efecto económico del evento.')
    ids.add(p.id)
    if(p.entry!==undefined){
      const e=b.entries.find(x=>x.id===p.entry)
      if(!e||used.has(e.id)||e.kind!==(p.kind==='Ingreso'?'Ingreso':'Gasto')||e.adjustment||e.review||e.loan||e.renewal||b.items.some(x=>x.id===e.account&&x.owner))
        throw Error('Revisa o desvincula el movimiento en Calendario antes de modificarlo.')
      used.add(e.id)
    }
  }
}
