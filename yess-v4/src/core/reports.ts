import {type Book,type Entry,find,path,own} from './ledger'
import {overview,asOf,compareRanges,period,total,type Span} from './overviewStats'
import {onDay,statement,cards} from './cards'
import {month,moveMonth} from './subscriptions'
import {shift,envelopeView} from './budgets'
import {commitment,health,baseSettings,portfolio,type Settings} from './health'
import {days,defaults,inspect,group,type Config} from './insights'
import {categoryName} from './statistics'
import {active,report} from './goals'
import {recap} from './rounds'
import {progress,owed} from './loans'
import {schedule} from './periods'
import {calendar} from './calendar'

export const modes=['Mes','Trimestre','Semestre','Año','Semana','Periodo escolar','Vacaciones','Personalizado','Historial']
export const chapters=['Resumen','Ingresos y gastos','Patrimonio','Cuentas','Préstamos','Gastos hormiga','Tarjetas','Endeudamiento','Salud','Comparación','Próximos compromisos','Conclusiones','Escuela','Vacaciones','Sobres y reparto']
export const signals=['Gasto superior al ingreso','Ahorro','Endeudamiento','Margen','Categoría en aumento','Concentración de préstamos','Dependencia de cobros','Suscripciones','Faltantes','Reparto incompleto','Meta sin avance','Transporte','Gastos hormiga','Récord histórico','Mejora patrimonial','Mes próximo complicado','Vacaciones','Curiosidad']
export const checklist=['Saldos reales','Diferencias de conciliación','Posibles duplicados','Movimientos por revisar','Préstamos y abonos','Tarjetas','Suscripciones','Cuatro rondas del reparto','Sobres','Dinero ajeno','Transporte esperado','Gastos hormiga','Compromisos próximos','Respaldo del libro','Sincronización opcional','Observación de cierre opcional']
export const mx=(n:number)=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(n/100)
const pct=(n:number,d:number)=>d>0?(100*n/d).toFixed(1)+' %':'Sin base'
const sum=(ns:number[])=>ns.reduce((s,n)=>s+n,0)
const inside=(r:Span,d:string)=>r.start<=d&&d<=r.end
export const validDay=(d:string)=>/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1900-01-01'&&d<='2199-12-31'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
export type Point={m:string,income:number,spent:number,out:number,saving:number}
export type Detail={chapter:number,label:string,value:string}
export type Finding={rule:number,tone:number,text:string,ids:string[],current:number,previous:number}
export type Report=Span&{mode:number,title:string,created:string,opening:number,ending:number,net:number,spent:number,out:number,earned:number,points:Point[],lines:Detail[],findings:Finding[],stamp:string}
export type Saved=Report&{id:string,closed:boolean,checks:number[],remark:string,star:boolean,stars:number[]}
export type Setup={ant?:Config,health?:Settings,travel?:string[],ride?:number,disabled?:number[],vacationEnd?:string}
export function range(b:Book,mode:number,d:string,now:string){
 const r=period(b,[2,4,5,6,1,7,8,8,9][mode]!,d)
 return {start:r.start,end:r.end>now?now:r.end}
}
// Local change detector only. Never persist a second ledger in a report.
export function stamp(b:Book,r:Span){
 let n=0,h=0
 const sorted=<T extends {id:string}>(xs:T[])=>xs.slice().sort((a,z)=>a.id<z.id?-1:a.id>z.id?1:0)
 const entries=sorted(b.entries.filter(x=>x.date<=r.end))
 const used=new Set(entries.flatMap(x=>[x.account,x.to,x.person,x.category,...x.parts?.map(p=>p.category)??[]]))
 const items=sorted(b.items.filter(x=>used.has(x.id)||x.initial||x.envelope||x.card&&x.card.since<=r.end))
 const s=JSON.stringify([entries,items.map(x=>[x.id,x.name,x.initial,x.parent,x.nature,x.owner,x.reserved,x.envelope,x.card]),b.cycles?.filter(x=>x.month>=month(r.start)&&x.month<=month(r.end))??[]])
 for(const ch of s){n=(31*n+ch.charCodeAt(0))|0;h=(131*h+ch.charCodeAt(0))|0}
 return n+'.'+h
}
export function affected(b:Book,next:Book){
 if(b.entries===next.entries&&b.items===next.items&&b.cycles===next.cycles)return []
 return (b.reports??[]).filter(x=>x.closed&&stamp(b,x)!==stamp(next,x)).map(x=>month(x.end))
}
export function buildReport(b:Book,r:Span,mode:number,now:string,c:Setup={}):Report{
 if(!validDay(r.start)||!validDay(r.end)||r.end<r.start||r.end>now)throw Error('Revisa el intervalo. El último día debe ser hoy o anterior.')
 const m=month(r.end),next=moveMonth(m,1),cut=asOf(b,r.end)
 const travel=c.travel??b.items.filter(x=>x.type==='account'&&own(x)&&(x.nature==='Transporte'||/^(metro( \d+)?|monedero|transporte)$/i.test(x.name))).map(x=>x.id)
 const a=overview(b,r,travel,75),{w,opening:o,values:v,entries}=a
 const previous=(mode===5?compareRanges(b,r,5,now,r)[0]:undefined)??compareRanges(b,r,0,now,r)[0]!
 const old=overview(b,previous,travel,75),hasPast=old.entries.length>0
 const h=health(cut,r.end,c.health??baseSettings(),c.ride,travel,c.ant??defaults())
 const ants=inspect(b,r,c.ant??defaults()),past=inspect(b,previous,c.ant??defaults())
 const p=commitment(cut,m),later=commitment(cut,next),prior=commitment(old.cut,month(previous.end))
 const points:Point[]=[],lines:Detail[]=[],findings:Finding[]=[]
 const row=(chapter:number,label:string,value:string|number)=>lines.push({chapter,label,value:typeof value==='number'?mx(value):value})
 for(let k=month(r.start);k<=m;k=moveMonth(k,1)){
  const use=a.use.filter(x=>month(x.date)===k),cash=a.cash.filter(x=>month(x.date)===k)
  const income=total(use,true),spent=total(use,false)
  points.push({m:k,income,spent,out:total(cash,false),saving:income-spent})
 }
 row(0,'En cuentas al inicio',o.total);row(0,'En cuentas al final',w.total)
 row(0,'Consumo propio',v.consumed);row(0,'Salidas de dinero',v.expense)
 row(1,'Ingresos',v.gained);row(1,'Entradas de dinero',v.income);row(1,'Ingresos menos consumo',v.gained-v.consumed)
 for(const [key,n] of group(ants.expenses,x=>x.parent,x=>x.amount))row(1,categoryName(b,key),n)
 row(2,'Patrimonio neto inicial',o.net);row(2,'Patrimonio neto final',w.net);row(2,'Cambio patrimonial',v.change)
 row(2,'Disponible al final',w.available);row(2,'Reservado',w.saved)
 for(const x of a.ownAccounts)row(3,path(b,x),mx(o.balance[x.id]??0)+' → '+mx(w.balance[x.id]??0))
 const openings=entries.filter(x=>x.loan?.opening)
 row(4,'Préstamos otorgados',sum(openings.filter(e=>!owed(e.loan!.opening!)).map(e=>e.cents)))
 row(4,'Nuevas deudas',sum(openings.filter(e=>owed(e.loan!.opening!)).map(e=>e.loan!.opening!.final)))
 row(4,'Por cobrar al final',w.receivable);row(4,'Préstamos por pagar',w.loans)
 for(const {entry:e,remaining} of [...w.due,...w.claims])row(4,(owed(e.loan!.opening!)?'Debo · ':'Me deben · ')+find(b,e.person!).name+' · '+e.title,remaining)
 row(5,'Compras pequeñas',String(ants.ants.length));row(5,'Total hormiga',ants.small);row(5,'Faltantes sin explicar',ants.missing)
 row(6,'Saldo por pagar',w.cardDebt)
 for(const x of cards(cut)){
  const s=statement(cut,x,r.end)
  row(6,x.name+' · pendiente',s.net);row(6,x.name+' · vencido',s.overdue)
 }
 const generated=entries.filter(e=>(e.kind==='Gasto'||e.kind==='Transferencia')&&e.account&&find(b,e.account).card)
 row(6,'Nuevos cargos con tarjeta',sum(generated.map(x=>x.cents+(x.terms?.fee??0))))
 for(const e of generated)row(6,e.date+' · '+(e.title||find(b,e.account).name),e.cents+(e.terms?.fee??0))
 for(const e of openings.filter(e=>owed(e.loan!.opening!)))row(4,e.date+' · '+(e.title||find(b,e.person!).name),e.loan!.opening!.final)
 row(7,'Compromiso del mes final',p.full);row(7,'Pagado',p.paid);row(7,'Pendiente del mes',p.pending)
 row(7,'Vencido de meses previos',h.late);row(7,'Ponderado',p.weighted);row(7,'Margen',p.limit-p.weighted)
 row(7,'Normal',pct(p.full,h.base));row(7,'Real',pct(p.full,h.base-h.fixed))
 row(8,'Salud experimental al corte',h.actualScore.label+(h.actualScore.points===undefined?'':' · '+h.actualScore.points+'/100'))
 for(const x of h.actualScore.parts)row(8,x.name,x.value+'/100')
 row(9,'Referencia',previous.start+' — '+previous.end)
 if(hasPast){row(9,'Cambio de ingresos',v.gained-old.values.gained);row(9,'Cambio de consumo',v.consumed-old.values.consumed);row(9,'Cambio de salidas',v.expense-old.values.expense)}
 else row(9,'Cobertura','Sin movimientos en la referencia')
 row(10,'Deuda total pendiente',w.debts);row(10,next+' · compromiso íntegro',later.full);row(10,next+' · margen',later.limit-later.weighted)
 for(const x of calendar(cut,next+'-01',onDay(next,31),r.end).filter(x=>x.kind==='pay'||x.kind==='renew'))row(10,x.date+' · '+x.title,x.cents)
 const bag=envelopeView(cut),cycles=b.cycles?.filter(x=>month(r.start)<=x.month&&x.month<=m)??[]
 for(const x of bag.bags)row(14,x.name,x.held)
 for(const x of cycles){const y=recap(x);row(14,x.month+' · '+y.complete+'/4 rondas',mx(y.saved)+' de '+mx(y.target))}
 const schoolDays=(b.periods??[]).filter(t=>t.school&&t.start<=r.end&&t.end>=r.start).flatMap(t=>schedule(b,t).filter(x=>inside(r,x.d)))
 const map=new Map(cut.entries.map(x=>[x.id,x]))
 const expected=sum(schoolDays.map(x=>x.attended===false?0:x.income)),received=sum(schoolDays.map(x=>map.get(x.received??'')?.cents??0))
 const transport=sum(schoolDays.map(x=>map.get(x.spent??'')?.cents??0))
 const education=ants.expenses.filter(x=>/educación|educacion|escolar|escuela|universidad/i.test(categoryName(b,x.category)))
 const grant=entries.filter(x=>x.kind==='Ingreso'&&x.account&&own(find(b,x.account))&&!x.loan&&!x.adjustment&&/beca/i.test(x.title))
 if(mode===5||mode===2||schoolDays.length){
  row(12,'Asistencias confirmadas',String(schoolDays.filter(x=>x.attended).length))
  row(12,'Transporte esperado',expected);row(12,'Recibido vinculado',received);row(12,'Pasajes vinculados',transport)
  row(12,'Neto de transporte',received-transport);row(12,'Becas identificadas por título',sum(grant.map(x=>x.cents)))
  row(12,'Reserva de transporte',mx(sum(travel.map(id=>o.balance[id]??0)))+' → '+mx(v.travel))
  row(12,'Gastos escolares identificados',sum(education.map(x=>x.amount)));row(12,'Suscripciones educativas',sum(education.filter(x=>x.e.renewal).map(x=>x.amount)))
  for(const x of education.filter(x=>!x.e.renewal))row(12,x.label,x.amount)
  row(12,'Deudas que siguen al cierre',w.debts)
  const futureTerm=b.periods?.filter(x=>x.school&&x.start>r.end).sort((a,z)=>a.start.localeCompare(z.start))[0]
  if(futureTerm){
   const paidDuringBreak=calendar(cut,shift(r.end,1),shift(futureTerm.start,-1),r.end).filter(x=>x.kind==='pay')
   row(12,'Saldo programado después de vacaciones',Math.max(0,w.debts-sum(paidDuringBreak.map(x=>x.cents))))
  }
  row(12,'Aumento del ahorro reservado',w.saved-o.saved)
 }
 const n=days(r.start,r.end)+1,avg=v.expense/n
 const recovered=entries.filter(x=>x.loan&&x.kind==='Ingreso'&&!x.loan.opening&&!x.loan.increase&&!x.loan.waived&&x.account)
 const collected=sum(recovered.filter(x=>own(find(b,x.account))&&!find(b,x.account).reserved).map(x=>x.cents))
 const holiday=mode===6||b.calendarPlans?.some(x=>x.noSchool&&x.date<=r.start&&x.end>=r.end)
 const settings=c.health??baseSettings(),leftDays=c.vacationEnd&&c.vacationEnd>r.end?days(r.end,c.vacationEnd):0
 const remainingDue=leftDays&&month(c.vacationEnd!)>m?calendar(cut,moveMonth(m,1)+'-01',c.vacationEnd!,r.end).filter(x=>x.date<=c.vacationEnd!&&(x.kind==='pay'||x.kind==='renew')&&month(x.date)>m):[]
 const nextDue=sum(remainingDue.map(x=>x.cents))
 const available=h.after-settings.reserve-nextDue,planned=settings.small+settings.flex
 if(holiday){
  row(13,'Disponible al entrar',o.available);row(13,'Disponible al corte',w.available);row(13,'Días transcurridos',String(n));row(13,'Salida media diaria',Math.round(avg))
  row(13,'Cobros recibidos',collected);row(13,'Obligaciones aún pendientes',p.pending+h.late+nextDue)
  row(13,'Gastos pequeños · usado / previsto',mx(ants.small)+' / '+mx(settings.small))
  row(13,'Reserva · libre / prevista',mx(Math.max(0,Math.min(h.after,settings.reserve)))+' / '+mx(settings.reserve))
  row(13,'Otras salidas / flexible',mx(Math.max(0,v.expense-ants.small))+' / '+mx(settings.flex))
  row(13,'Salidas frente al plan',v.expense-planned);row(13,'Mínimo para volver · reserva y pagos',settings.reserve+p.pending+h.late+nextDue)
  if(leftDays){
   row(13,'Margen diario hasta el regreso',Math.floor(Math.max(0,available)/leftDays))
   row(13,'Agotamiento al ritmo observado',avg>0&&available/avg<=leftDays?shift(r.end,Math.floor(Math.max(0,available)/avg)):'Sin fecha dentro del periodo')
  }
 }
 function add(rule:number,tone:number,text:string,current:number,prev=0,ids:string[]=entries.map(x=>x.id)){
  if(!c.disabled?.includes(rule))findings.push({rule,tone,text,current,previous:prev,ids:[...new Set(ids)].slice(0,100)})
 }
 const expenses=ants.expenses.map(x=>x.id),loans=entries.filter(x=>x.loan).map(x=>x.id)
 if(ants.missing)add(8,-1,'Faltan '+mx(ants.missing)+' sin explicar.',ants.missing,past.missing,ants.loss.map(x=>x.id))
 if(v.consumed>v.gained)add(0,-1,'El consumo superó los ingresos por '+mx(v.consumed-v.gained)+'.'+(v.gained&&v.consumed>=2*v.gained?' Revisa las compras más grandes antes de comprometer otro pago.':''),v.consumed,old.values.consumed,expenses)
 if(later.weighted>later.limit)add(15,-1,next+' supera el límite por '+mx(later.weighted-later.limit)+'. Revisa qué pagos puedes aplazar.',later.weighted,p.weighted)
 if(holiday&&leftDays&&avg*leftDays>available)add(16,-1,'Al ritmo observado no se cubrirían los días restantes y la reserva. Revisa tu margen diario.',Math.round(avg*leftDays),available)
 if(collected&&w.available<collected)add(6,-1,'Sin los cobros recibidos, el disponible habría cerrado en '+mx(w.available-collected)+'.',collected,0,recovered.map(x=>x.id))
 if(w.debts>o.debts)add(2,-1,'La deuda creció '+mx(w.debts-o.debts)+'.',w.debts,o.debts,[...loans,...generated.map(x=>x.id)])
 if(hasPast&&p.weighted>prior.weighted)add(3,-1,'El margen mensual bajó '+mx(p.weighted-prior.weighted)+'.',p.limit-p.weighted,p.limit-prior.weighted)
 const spike=ants.spikes.find(x=>x.before>0&&x.total>x.before)
 if(spike)add(4,-1,categoryName(b,spike.key)+' pasó de '+mx(spike.before)+' a '+mx(spike.total)+'.',spike.total,spike.before,ants.expenses.filter(x=>x.category===spike.key).map(x=>x.id))
 const top=portfolio(cut,r.end)[0]
 if(top?.share&&top.share>=.5)add(5,0,top.name+' concentra '+pct(top.outstanding,w.receivable)+' de lo pendiente por cobrar.',top.outstanding,w.receivable,loans)
 if(v.gained&&v.services>=v.gained*.2)add(7,-1,'Las suscripciones absorbieron '+pct(v.services,v.gained)+' del ingreso.',v.services,old.values.services,entries.filter(x=>x.renewal).map(x=>x.id))
 const missing=sum(cycles.filter(x=>x.closedOn||x.month<month(now)||r.end===onDay(m,31)).map(x=>recap(x).missing))
 if(missing)add(9,-1,'Quedaron '+mx(missing)+' por completar en el reparto.',missing,0,[])
 for(const g of cut.goals??[])if(active(g)&&g.createdOn&&g.createdOn<=shift(r.end,-60)){
  const q=report(cut,g,r.end)
  if(q.missing>0&&!q.events.some(x=>x.date>shift(r.end,-60)&&x.date<=r.end)){add(10,0,g.name+' lleva al menos 60 días sin aportaciones identificadas.',q.saved,g.target,[]);break}
 }
 if(received<expected)add(11,-1,'Quedan '+mx(expected-received)+' de transporte esperado sin vincular.',received,expected,schoolDays.flatMap(x=>x.received?[x.received]:[]))
 if(hasPast&&ants.small>past.small)add(12,-1,'Los gastos hormiga aumentaron '+mx(ants.small-past.small)+'.',ants.small,past.small,ants.ants.map(x=>x.id))
 if(hasPast&&v.gained-v.consumed!==old.values.gained-old.values.consumed){
  const delta=v.gained-v.consumed-old.values.gained+old.values.consumed
  add(1,Math.sign(delta),'El excedente de ingresos '+(delta>0?'subió ':'bajó ')+mx(Math.abs(delta))+'.',v.gained-v.consumed,old.values.gained-old.values.consumed)
 }
 if(v.change>0)add(14,1,'Tu patrimonio creció '+mx(v.change)+'.',w.net,o.net)
 const historic=group(ants.all.filter(x=>!x.income&&month(x.date)<m),x=>month(x.date),x=>x.amount)
 const last=points.at(-1)!
 if(historic.length>=3&&r.end===onDay(m,31)&&r.start<=m+'-01'&&(last.spent>historic[0]![1]||last.spent<historic.at(-1)![1]))add(13,2,'Nuevo '+(last.spent>historic[0]![1]?'máximo':'mínimo')+' mensual entre meses con compras. '+mx(last.spent)+'.',last.spent,historic[0]![1],expenses)
 const peak=group(ants.expenses,x=>x.date,x=>x.amount)[0]
 if(peak)add(17,2,'Tu día de mayor consumo fue '+peak[0]+' con '+mx(peak[1])+'.',peak[1],Math.round(v.consumed/n),ants.expenses.filter(x=>x.date===peak[0]).map(x=>x.id))
 return {...r,mode,title:modes[mode]!,created:now,opening:o.total,ending:w.total,net:w.net,spent:v.consumed,out:v.expense,earned:v.gained,points,lines,findings,stamp:stamp(b,r)}
}
