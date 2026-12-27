import {enabled,own,type Book,type Kind,type Entry} from './ledger'

export const normalizeTitle=(s:string)=>s.trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export const fields=['account','category','person','amount'] as const
export type Field=typeof fields[number]
export type Advice={field:Field,value:string,count:number,auto:boolean}
export function habits(b:Book,kind:Kind,raw:string){
  const query=normalizeTitle(raw),titles=new Map<string,string>(),advice:Advice[]=[]
  const empty={titles:[] as string[],advice,count:0}
  if(query.length<2||kind==='Transferencia')return empty
  const items=new Map(b.items.map(a=>[a.id,a]))
  // El registro rápido de Transporte guarda la categoría aunque el título esté vacío.
  const title=(e:Entry)=>e.title.trim()||(items.get(e.category)?.name==='Transporte'?'Transporte':'')
  const matches=b.entries.filter(e=>{
    if(e.kind!==kind||e.to||e.loan||e.review||e.renewal||e.claim||e.parts||e.terms||!normalizeTitle(title(e)).startsWith(query))return false
    const a=items.get(e.account),cat=items.get(e.category)
    return a&&cat&&own(a)&&enabled(b,a)&&enabled(b,cat)&&(!e.person||!items.get(e.person)?.archived)
  }).sort((a,c)=>c.date.localeCompare(a.date))
  const exact=matches.filter(e=>{
    const key=normalizeTitle(title(e))
    if(key===query)return true
    if(titles.size<3&&!titles.has(key))titles.set(key,title(e))
    return false
  }).slice(0,10)
  const count=exact.length
  for(const field of fields){
    const counts=new Map<string,number>()
    for(const e of exact){
      const value=field==='amount'?(e.cents/100).toFixed(2):e[field]
      if(value)counts.set(value,(counts.get(value)??0)+1)
    }
    const ranked=[...counts].sort((a,c)=>c[1]-a[1])
    if(field==='amount'&&ranked.length!==1)continue
    for(const [value,n] of ranked.slice(0,2)){
      const auto=count>=3&&(field==='account'||field==='category'?n/count>=.8:n===count)
      advice.push({field,value,count:n,auto})
      if(auto)break
    }
  }
  return {titles:[...titles.values()],advice,count}
}
