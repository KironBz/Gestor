import {enabled,own,type Book,type Kind,type Entry} from './ledger'

export const normalizeTitle=(s:string)=>s.trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export const fields=['account','category','person','amount'] as const
export type Field=typeof fields[number]
export type Advice={field:Field,value:string,count:number,auto:boolean}
export type Memory={excluded:string[],muted:string[]}
export type Pattern={key:string,title:string,entry:Entry,ids:string[],days:number[]}
export const patternKey=(e:Entry,title:string)=>JSON.stringify([e.kind,normalizeTitle(title),e.account,e.category,e.person||'',e.cents,[...e.tagIds??[]].sort()])
export function patterns(b:Book,memory:Memory,day?:string){
  const items=new Map(b.items.map(a=>[a.id,a])),validTags=new Set(b.tags?.filter(t=>!t.archived).map(t=>t.id))
  const skip=new Set(memory.excluded),groups=new Map<string,Pattern>()
  for(const e of b.entries){
    if(skip.has(e.id)||e.kind==='Transferencia'||e.to||e.loan||e.adjustment||e.review||e.renewal||e.claim||e.parts||e.terms)continue
    const a=items.get(e.account),cat=items.get(e.category)
    if(!a||!cat||!['Ambos',e.kind].includes(cat.scope??'')||!own(a)||!enabled(b,a)||!enabled(b,cat)||e.person&&items.get(e.person)?.archived)continue
    const title=e.title.trim()||cat.name
    if(!title)continue
    const entry={...e,tagIds:e.tagIds?.filter(id=>validTags.has(id))},key=patternKey(entry,title)
    let p=groups.get(key)
    if(!p){p={entry,key,title,ids:[],days:Array(7).fill(0)};groups.set(key,p)}
    if(entry.date>p.entry.date)p.entry=entry
    p.ids.push(e.id)
    const i=new Date(e.date+'T12:00Z').getUTCDay()
    p.days[i]=p.days[i]!+1
  }
  const d=day?new Date(day+'T12:00Z').getUTCDay():-1
  return [...groups.values()].sort((x,y)=>y.ids.length-x.ids.length||
    (y.days[d]??0)-(x.days[d]??0)||y.entry.date.localeCompare(x.entry.date))
}
export function habits(b:Book,kind:Kind,raw:string,memory:Memory={excluded:[],muted:[]},date?:string){
  const query=normalizeTitle(raw),advice:Advice[]=[],titles:string[]=[],choices:Pattern[]=[]
  if(query.length<2||kind==='Transferencia')return {titles,advice,count:0,choices}
  const seen=new Set<string>(),ids=new Set<string>(),muted=new Set(memory.muted)
  for(const p of patterns(b,memory,date)){
    if(p.entry.kind!==kind||muted.has(p.key))continue
    const key=normalizeTitle(p.title)
    if(key===query){
      choices.push(p)
      for(const id of p.ids)ids.add(id)
    }else if(key.startsWith(query)&&titles.length<3&&!seen.has(key)){
      titles.push(p.title);seen.add(key)
    }
  }
  const exact=b.entries.filter(e=>ids.has(e.id)).sort((a,c)=>c.date.localeCompare(a.date)).slice(0,10)
  const count=exact.length
  for(const field of fields){
    // Las tarifas pueden cambiar. Una racha reciente prevalece sobre la tarifa anterior.
    if(field==='amount'){
      const recent=exact.slice(0,3)
      const common=choices[0]?.entry.cents
      const top=new Set(choices[0]?.ids)
      const stable=common&&count>=3&&exact.filter(e=>top.has(e.id)).length/count>=.8
      if(stable&&query!=='transporte'&&choices[0]!.ids.length>=3){
        advice.push({field,value:(common/100).toFixed(2),count:exact.filter(e=>e.cents===common).length,auto:true})
        continue
      }
      if(recent.length===3&&recent.every(e=>e.cents===recent[0]!.cents)){
        advice.push({field,value:(recent[0]!.cents/100).toFixed(2),count:3,auto:true})
      }else{
        const amounts=[...new Set(recent.map(e=>e.cents))]
        for(const cents of amounts.slice(0,2)){
          advice.push({field,value:(cents/100).toFixed(2),count:recent.filter(e=>e.cents===cents).length,auto:false})
        }
      }
      continue
    }
    const counts=new Map<string,number>()
    for(const e of exact){
      const value=e[field]
      if(value)counts.set(value,(counts.get(value)??0)+1)
    }
    const ranked=[...counts].sort((a,c)=>c[1]-a[1])
    for(const [value,n] of ranked.slice(0,2)){
      const auto=count>=3&&(field==='account'||field==='category'?n/count>=.8:n===count)
      advice.push({field,value,count:n,auto})
      if(auto)break
    }
  }
  // No combinar automáticamente datos que nunca coexistieron.
  const compatible=choices.some(({entry})=>advice.every(a=>!a.auto||
    (a.field==='amount'?(entry.cents/100).toFixed(2):entry[a.field])===a.value))
  if(!compatible)for(const a of advice)a.auto=false
  return {titles,advice,count,choices}
}
