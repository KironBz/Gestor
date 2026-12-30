import {find,path,type Book} from './ledger'
import {facts,categoryName} from './statistics'

export type Period={from:string,to:string}
export type Table={title:string,headers:string[],rows:(string|number)[][]}
export function inPeriod(date:string,p:Period){
  return (!p.from||date>=p.from)&&(!p.to||date<=p.to)
}
export function daysSince(date:string,now:string){
  return Math.floor((Date.parse(now)-Date.parse(date))/86400000)
}
// Each download shares one set of labels across the sheets, never across books.
export function reportCodes(){
  const labels=new Map<string,Map<string,string>>()
  return (kind:'Cuenta'|'Categoría'|'Etiqueta',id:string)=>{
    let group=labels.get(kind)
    if(!group){group=new Map();labels.set(kind,group)}
    if(!group.has(id))group.set(id,kind+' '+(group.size+1))
    return group.get(id)!
  }
}
type Codes=ReturnType<typeof reportCodes>
export function analysis(b:Book,p:Period,code?:Codes){
  const groups=new Map<string,{mes:string,categoria:string,ingresos:number,gastos:number}>()
  const months=new Map<string,{mes:string,ingresos:number,gastos:number}>()
  let income=0,expense=0
  for(const f of facts(b)){
    if(!inPeriod(f.date,p))continue
    const mes=f.date.slice(0,7),key=mes+':'+f.category
    const group=groups.get(key)??{mes,categoria:code&&f.category.startsWith('cat:')?code('Categoría',f.category.slice(4)):categoryName(b,f.category),ingresos:0,gastos:0}
    const month=months.get(mes)??{mes,ingresos:0,gastos:0}
    const field=f.income?'ingresos':'gastos'
    group[field]+=f.amount
    month[field]+=f.amount
    if(f.income)income+=f.amount
    else expense+=f.amount
    groups.set(key,group);months.set(mes,month)
  }
  const toMoney=<T extends {ingresos:number,gastos:number}>(r:T)=>({...r,ingresos:r.ingresos/100,gastos:r.gastos/100})
  return {
    formato:'YESS · Resumen para análisis',moneda:'MXN',unidad:'pesos',
    periodo:{desde:p.from||null,hasta:p.to||null},
    criterio:'Ingresos y gastos propios según Balance. Sin transferencias, capital de préstamos, dinero ajeno ni apuntes pendientes de revisión. Incluye categorías ocultas.',
    ingresos:income/100,gastos:expense/100,diferencia:(income-expense)/100,
    meses:[...months.values()].sort((a,b)=>a.mes.localeCompare(b.mes)).map(r=>({...toMoney(r),diferencia:(r.ingresos-r.gastos)/100})),
    categorias:[...groups.values()].sort((a,b)=>a.mes.localeCompare(b.mes)||a.categoria.localeCompare(b.categoria)).map(toMoney)
  }
}
export function movements(b:Book,p:Period,details:boolean,code?:Codes):Table{
  if(code)details=false
  const headers=['Fecha','Tipo','Importe MXN','Cuenta','Destino','Categoría','Clasificación','Etiquetas']
  if(details)headers.push('Concepto','Persona','Notas')
  const label=(id?:string)=>{
    if(!id)return ''
    const item=find(b,id)
    if(code)return code(item.type==='category'?'Categoría':'Cuenta',id)
    return path(b,details?item:{...item,owner:undefined})
  }
  const rows=b.entries.filter(e=>inPeriod(e.date,p)).sort((a,b)=>a.date.localeCompare(b.date)).map(e=>{
    const category=e.loan?'Financiamiento':e.to?'Transferencia':e.parts?'Compra dividida':label(e.category)
    const kind=e.adjustment?'Ajuste · '+e.adjustment.reason:e.review?'En revisión':(e.account&&find(b,e.account).owner||e.to&&find(b,e.to).owner)?'Dinero ajeno':e.loan?'Préstamo':e.claim?'Por cobrar':e.renewal?'Suscripción':e.to&&find(b,e.account).card?'Disposición de crédito':e.terms?'A plazos':'Ordinario'
    const tags=(e.tagIds??[]).map(id=>code?code('Etiqueta',id):b.tags?.find(t=>t.id===id)?.name).join(' · ')
    const row=[e.date,e.kind,e.cents/100,label(e.account),label(e.to),category,kind,tags]
    if(details){
      const parts=e.loan?.shares?.map(x=>(b.entries.find(r=>r.id===x.id)?.title||'Préstamo')+' · $'+(x.cents/100).toFixed(2))
      row.push(e.title,label(e.person),[e.note,parts?.join(' / ')].filter(Boolean).join(' · '))
    }
    return row
  })
  return {title:'Movimientos',headers,rows}
}
export function sheets(t:Table,a:ReturnType<typeof analysis>):Table[]{
  return [
    {title:'Balance mensual',headers:['Mes','Ingresos MXN','Gastos MXN','Diferencia MXN'],rows:a.meses.map(m=>[m.mes,m.ingresos,m.gastos,m.diferencia])},
    {title:'Categorías',headers:['Mes','Categoría','Ingresos MXN','Gastos MXN'],rows:a.categorias.map(c=>[c.mes,c.categoria,c.ingresos,c.gastos])},t
  ]
}
export function csv(t:Table){
  function escape(value:string|number){
    if(typeof value==='number')return String(value)
    const text=/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(value)?"'"+value:value
    return '"'+text.replaceAll('"','""')+'"'
  }
  return '\uFEFF'+[t.headers,...t.rows].map(row=>row.map(escape).join(',')).join('\r\n')+'\r\n'
}
