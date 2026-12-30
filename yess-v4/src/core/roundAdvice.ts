import {budget} from './budgets'
import {calendar} from './calendar'
import {installments,onDay} from './cards'
import {active,report} from './goals'
import {find,today,type Book} from './ledger'
import {monthly,owed,policy,progress} from './loans'
import {cycle,saveCycle,total,type Goal} from './rounds'
import {contribution} from './serviceShares'
import {includes,planFor,proposal} from './servicePlan'
import {chain,income,month,moveMonth,periods,receipt,suggested} from './subscriptions'

type Line={name:string,cents:number,details:string[],kind:'debt'|'service'|'goal'|'custom',unit:number}
const key=(s:string)=>s.trim().toLowerCase()
const cash=(n:number)=>'$'+(n/100).toFixed(2)
const months=(m:string)=>Number(m.slice(0,4))*12+Number(m.slice(5,7))
export function advice(b:Book,m:string,day=today()){
  const lines:Line[]=[],notes:string[]=[]
  const config=policy(b),end=onDay(m,31),asOf=end<day?end:day
  const add=(name:string,cents:number,kind:Line['kind'],detail:string,unit=1)=>{
    const existing=lines.find(x=>key(x.name)===key(name)&&x.kind===kind)
    if(existing){existing.cents+=cents;existing.details.push(detail)}
    else lines.push({name,cents,kind,details:[detail],unit})
  }
  // Solo obligaciones por pagar. Los cobros esperados nunca financian una ronda.
  const events=calendar(b,m+'-01',end,asOf,m===month(day))
  for(const e of events)if(e.kind==='pay'&&e.cents>0){
    add(e.source==='card'?'Tarjetas':'Préstamos',e.cents,'debt',
      e.date+' · '+e.title+' · '+e.info+' · '+cash(e.cents))
  }
  for(const e of b.entries)if(e.loan?.opening&&owed(e.loan.opening)&&e.date<=asOf&&!e.loan.opening.deadline&&!e.loan.opening.plan.length){
    const s=progress(b,e,asOf)
    if(s.remaining)add('Préstamos',0,'debt',(e.title||find(b,e.person!).name)+' · sin plazo · saldo '+cash(s.remaining)+' · indica el abono que quieras incluir.')
  }
  for(const r of config.rules)if(r.start<=m&&(!r.end||r.end>=m))add('Compromisos fijos',r.cents,'debt',r.name+' · '+cash(r.cents))
  const links=planFor(b,m)
  // Respetar las reservas de anualidades. Para cobros ordinarios de tarjeta
  // sustituir el mes de renovación por el vencimiento, incluso al cruzar año.
  const assigned=new Set<string>()
  for(const link of links){
    const p=proposal(b,m,link,links.filter(l=>l!==link))
    for(const x of p.lines)if(x.annual){
      assigned.add(x.id)
      add(link.destination,x.monthly,'service',x.name+' · anual · '+cash(x.monthly)+' al mes · reservado '+cash(x.reserved),link.unit)
    }
  }
  for(const s of b.subscriptions??[]){
    if(income(s))continue
    const id=chain(s),link=links.find(l=>includes(l,id))
    const destination=link?.destination??'Suscripciones'
    if(s.every===12&&!s.days)continue
    const card=s.sharing?.mode==='owed'?undefined:find(b,s.account).card
    for(const offset of card?[-2,-1,0]:[0]){
      for(const {date,period} of periods(s,moveMonth(m,offset))){
        if(s.skips.includes(period)||receipt(b,s,period))continue
        const due=card?installments(card,s.id,date,s.cents,1)[0]!.due:date
        if(month(due)!==m)continue
        const value=suggested(b,s,date),n=card?value:contribution(b,s,value)
        add(destination,n,'service',due+' · '+s.name+(card?' · tarjeta':'')+' · '+cash(n),link?.unit)
      }
    }
  }
  if(!links.some(l=>l.all)){
    const unlinked=proposal(b,m,{all:true,ids:[],destination:'Suscripciones',reserves:[],unit:1})
    for(const x of unlinked.lines)if(x.annual&&!assigned.has(x.id)){
      add('Suscripciones',x.monthly,'service',x.name+' · anual · '+cash(x.monthly)+' al mes')
    }
  }
  for(const g of [...b.goals??[]].filter(active).sort((a,z)=>a.priority-z.priority)){
    const {missing}=report(b,g,asOf)
    if(!missing||g.since&&g.since>m)continue
    const n=g.due?Math.ceil(missing/Math.max(1,months(month(g.due))-months(m)+1)):0
    let name=g.destination||g.name.slice(0,60)
    if(!g.destination&&(key(name)==='gasto libre'||lines.some(x=>key(x.name)===key(name)))){
      let suffix=1
      do{name=('Meta '+(suffix++)+' · '+g.name).slice(0,60)}while(lines.some(x=>key(x.name)===key(name)))
    }
    add(name,n,'goal',g.name+' · faltan '+cash(missing)+(g.due?' · fecha deseada '+g.due:' · sin fecha, elige una aportación')+
      (!g.destination?' · sin vínculo de reparto':g.account?' · avance por saldo':''))
  }
  const firstDue=events.find(e=>e.kind==='pay'&&month(e.date)===m&&e.date.slice(8,10)<='21')
  if(firstDue)notes.push('Pago antes de la cuarta ronda · '+firstDue.date+' · '+firstDue.title+'. Revisa si ya tienes fondos apartados.')
  const c=cycle(b,m),existing=b.cycles?.some(x=>x.month===m)
  const prior=new Map<string,number>()
  for(const g of c?.rounds.flat()??[])prior.set(g.name,(prior.get(g.name)??0)+g.target)
  for(const [name,n] of prior)if(key(name)!=='gasto libre'&&!lines.some(x=>key(x.name)===key(name)))
    add(name,0,'custom','Plantilla anterior · '+cash(n)+' al mes. Escribe el importe que quieres conservar.')
  if(events.some(e=>e.kind==='pay'&&e.date<m+'-01'))notes.push('Se incluyen atrasos pendientes de meses anteriores.')
  const locked=m<month(day)?'Mes anterior · solo consulta.':c?.rounds.some(r=>total(r,'saved'))?'Ya hay avances. Consulta la propuesta sin sustituir tus rondas.':''
  return {lines,notes,weekly:budget(b).weekly||25000,limit:config.limit,weighted:monthly(b,m).total,prior,existing,locked}
}

export function distribute(weekly:number,lines:Pick<Line,'name'|'cents'|'unit'>[],rounding=1){
  const valid=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999
  if(!valid(weekly)||!weekly)throw Error('Indica el importe de cada ronda.')
  const rounds:Goal[][]=[[],[],[],[]],used=[0,0,0,0],names=new Set<string>()
  let extra=0
  for(const l of lines){
    if(!valid(l.cents))throw Error('Revisa el importe de '+l.name+'.')
    if(!l.cents)continue
    if(!key(l.name)||l.name.length>60||key(l.name)==='gasto libre'||names.has(key(l.name)))throw Error('Usa otro nombre para '+l.name+'. Cada destino debe ser único y Gasto libre se calcula al final.')
    names.add(key(l.name))
    const unit=Math.max(rounding,l.unit)
    if(![1,100,500,1000].includes(unit))throw Error('Redondeo incorrecto.')
    const per=unit===1?Math.floor(l.cents/4):Math.ceil(l.cents/(4*unit))*unit
    // Asignar los centavos restantes primero a las rondas menos cargadas.
    const order=[0,1,2,3].sort((a,z)=>used[a]!-used[z]!)
    const remainder=unit===1?l.cents%4:0
    extra+=per*4+remainder-l.cents
    for(const [i,r] of rounds.entries()){
      const target=per+Number(order.indexOf(i)<remainder)
      if(target)r.push({name:l.name.trim(),target,saved:0})
      used[i]=used[i]!+target
    }
  }
  const free=weekly*4-used.reduce((a,z)=>a+z,0)
  for(const [i,r] of rounds.entries())if(weekly>used[i]!)r.push({name:'Gasto libre',target:weekly-used[i]!,saved:0})
  return {rounds,extra,free,used}
}
export function applyAdvice(b:Book,m:string,weekly:number,lines:Pick<Line,'name'|'cents'|'unit'>[],rounding=1){
  const c=cycle(b,m)
  if(m<month(today())||c?.rounds.some(r=>total(r,'saved')))throw Error('Solo puedes aplicar la propuesta a un mes actual o futuro sin avances.')
  const result=distribute(weekly,lines,rounding)
  if(result.free<0)throw Error('La propuesta supera los fondos de las cuatro rondas.')
  return saveCycle(b,{month:m,rounds:result.rounds,links:c?.links})
}
