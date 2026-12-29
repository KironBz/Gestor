import {find,type Book,type Entry} from './ledger'
import {owed,progress} from './loans'

const fold=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const compare=new Intl.Collator('es',{sensitivity:'base',numeric:true})
export function loanView(b:Book,status:string,order:string,search:string,showMoney:boolean){
  const rows=b.entries.filter(e=>e.loan?.opening).map(e=>{
    const s=progress(b,e),out=owed(s.loan),person=find(b,e.person!)
    const due=s.remaining?(s.dues.find(d=>d.remaining)?.date||s.loan.deadline):undefined
    return {e,s,out,person,due}
  })
  let debit=0,credit=0
  const totals=new Map<string,{pay:number,collect:number}>()
  for(const {s,out,person} of rows){
    const t=totals.get(person.id)??{pay:0,collect:0}
    if(out){debit+=s.remaining;t.pay+=s.remaining}
    else{credit+=s.remaining;t.collect+=s.remaining}
    totals.set(person.id,t)
  }
  const terms=fold(search.trim()).replace(/[$,]/g,'').split(/\s+/).filter(Boolean)
  const list=rows.filter(({e,s,out,person})=>{
    if(status==='Liquidados'?s.remaining!==0:!s.remaining||status!=='Activos'&&status!==(out?'Por pagar':'Por cobrar'))return false
    const fields=fold([person.name,e.loan?.bundle?.label,e.title,s.loan.type,out?'por pagar':'por cobrar'].join(' ')).replace(/[$,]/g,'')
    const amounts=showMoney?[s.remaining,e.cents,s.loan.final].map(n=>(n/100).toFixed(2)):[]
    return terms.every(q=>fields.includes(q)||amounts.some(n=>n.startsWith(q)))
  })
  const date=(a:string|undefined,c:string|undefined)=>a&&c?a.localeCompare(c):a?-1:c?1:0
  function sort(a:typeof rows[number],c:typeof rows[number]){
    switch(order){
      case 'old':return date(a.e.date,c.e.date)
      case 'high':return c.s.remaining-a.s.remaining
      case 'low':return a.s.remaining-c.s.remaining
      case 'due':return date(a.due,c.due)
      case 'name':return compare.compare(a.person.name,c.person.name)
      default:return 0
    }
  }
  list.sort((a,c)=>sort(a,c)||date(c.e.date,a.e.date))
  const map=new Map<string,{person:typeof rows[number]['person'],pay:number,collect:number,indices:number[]}>()
  list.forEach(({person,s,out},i)=>{
    const group=map.get(person.id)??{person,pay:0,collect:0,indices:[] as number[]}
    group.indices.push(i)
    if(out)group.pay+=s.remaining
    else group.collect+=s.remaining
    map.set(person.id,group)
  })
  const groups=[...map.values()]
  if(order==='high'||order==='low')groups.sort((a,c)=>(order==='high'?-1:1)*(a.pay+a.collect-c.pay-c.collect))
  return {list,groups,totals,debit,credit}
}
export function loanEvent(x:Entry){
  if(x.loan!.increase)return {label:'Ampliación',color:x.kind==='Ingreso'?'in':'out',sign:x.kind==='Ingreso'?'+':'−'}
  if(x.loan!.pair)return {label:'Compensación',color:'offset',sign:''}
  if(x.loan!.waived)return {label:'Condonación',color:'neutral',sign:''}
  if(!x.account)return {label:'Origen sin efectivo',color:'neutral',sign:''}
  const incoming=x.kind==='Ingreso'
  return {label:x.loan!.opening?(incoming?'Recibí':'Presté'):(incoming?'Cobro':'Pago'),
    color:incoming?'in':'out',sign:incoming?'+':'−'}
}
