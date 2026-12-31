import {safe,pesos} from '../components/ui'
import {amountOf,group,nameOf,place,type Datum,type Point} from '../core/chartData'
import {type Book} from '../core/ledger'
import {month} from '../core/subscriptions'
export const colors=['#27b993','#ef6876','#649df8','#b082da','#e7a343','#29aac7','#ba8460','#899d4f']
const ink='currentColor'
const label=(x:number,y:number,text:string,anchor='middle',size=12)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+ink+'" font-size="'+size+'">'+safe(text)+'</text>'
const compact=(s:string,n=16)=>s.length>n?s.slice(0,n-1)+'…':s
const short=(n:number)=>Math.abs(n)>=100000?(n/100000).toFixed(1)+'k':String(+(n/100).toFixed(2))
const click=(i:number,body:string,name:string)=>'<g data-point="'+i+'" tabindex="0" role="button"><title>'+safe(name)+'</title>'+body+'</g>'
const rect=(x:number,y:number,w:number,h:number,fill:string,r=2)=>'<rect x="'+x+'" y="'+y+'" width="'+Math.max(w,0)+'" height="'+Math.max(h,0)+'" rx="'+r+'" fill="'+fill+'"/>'
const svg=(w:number,h:number,s:string)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" style="font-family:system-ui,sans-serif">'+s+'</svg>'
export function graphic(data:Point[],style:string,labels:string[],off:number[],show:boolean){
 if(!data.length)return ''
 const col=(i:number)=>colors[i%colors.length]!
 const indices=labels.map((_,i)=>i).filter(i=>!off.includes(i))
 if(style==='Pastel'){
  const sum=data.reduce((s,x)=>s+x.values[0]!,0)
  if(!sum)return ''
  let angle=-Math.PI/2,s=''
  data.forEach((x,i)=>{
   const n=x.values[0]!,end=angle+2*Math.PI*n/sum
   const piece=n===sum?'<circle cx="115" cy="118" r="94" fill="'+col(i)+'"/>':'<path fill="'+col(i)+'" stroke="currentColor" stroke-width=".5" d="M115 118L'+(115+94*Math.cos(angle))+' '+(118+94*Math.sin(angle))+' A94 94 0 '+(n*2>sum?1:0)+' 1 '+(115+94*Math.cos(end))+' '+(118+94*Math.sin(end))+'Z"/>'
   angle=end
   s+=click(i,piece+rect(225,22+24*i,10,10,col(i))+label(242,32+24*i,compact(x.label,17),'start')+(show?label(448,32+24*i,(n*100/sum).toFixed(1)+' %','end'):''),x.label)
  })
  return svg(460,Math.max(235,44+24*data.length),s)
 }
 if(style==='Radar'){
  const rows=data.slice(0,10),count=Math.max(3,rows.length),max=Math.max(1,...rows.map(x=>x.values[0]!))
  const xy=(i:number,r:number)=>[220+Math.sin(i*2*Math.PI/count)*r,152-Math.cos(i*2*Math.PI/count)*r] as const
  const ring=(points:string[],fill:string)=>'<polygon points="'+points.join(' ')+'" stroke="currentColor" stroke-opacity=".28" fill="'+fill+'"/>'
  let s=[25,50,75,100].map(n=>ring(Array.from({length:count},(_,i)=>xy(i,n).join(',')),'none')).join('')
  const pts=Array.from({length:count},(_,i)=>xy(i,(rows[i]?.values[0]??0)*100/max))
  s+=ring(pts.map(x=>x.join(',')),colors[2]+'66')
  rows.forEach((x,i)=>{const [a,b]=xy(i,126),[u,v]=pts[i]!
   s+=click(i,'<circle cx="'+u+'" cy="'+v+'" r="6" fill="'+col(i)+'"/>'+label(a,b,compact(x.label,13))+(show?label(a,b+14,short(x.values[0]!)):''),x.label)})
  return svg(440,308,s)
 }
 if(style==='Horizontales'||style==='Cascada'){
  let level=0
  const pairs=data.map((x,i)=>{
   const start=style==='Cascada'&&i!==data.length-1?level:0
   level=start+x.values[0]!
   return [start,level] as const
  })
  const lo=Math.min(0,...pairs.flat()),hi=Math.max(1,...pairs.flat())
  const pos=(x:number)=>148+207*(x-lo)/(hi-lo)
  let s=''
  data.forEach((x,i)=>{
   const [a,z]=pairs[i]!,y=12+i*32
   const color=style==='Cascada'?i===0||i===data.length-1?col(2):z<a?col(1):col(0):col(i)
   s+=click(i,rect(0,y,464,30,'transparent')+label(3,y+18,compact(x.label,19),'start')+rect(pos(Math.min(a,z)),y+3,Math.max(1,Math.abs(pos(z)-pos(a))),19,color)+(show?label(460,y+18,pesos(x.values[0]!),'end'):''),x.label)
  })
  return svg(468,data.length*32+22,s)
 }
 const w=Math.max(460,Math.min(4400,55+data.length*(style==='Futuro'?2:style==='Barras'?16:11))),h=250
 const values=data.flatMap(x=>indices.map(i=>x.values[i]!)).filter(Number.isFinite)
 const lo=Math.min(...values,0),hi=Math.max(...values,100)
 const step=(w-70)/data.length,y=(n:number)=>208-178*(n-lo)/(hi-lo),px=(i:number)=>58+(i+.5)*step
 let s=''
 for(let j=0;j<=4;j++){
  const n=lo+(hi-lo)*j/4
  s+='<path stroke="currentColor" opacity=".15" d="M54 '+y(n)+'H'+w+'"/>'+(show?label(49,y(n)+4,short(n),'end',11):'')
 }
 s+='<path stroke="currentColor" opacity=".45" d="M54 '+y(0)+'H'+w+'"/>'
 for(const k of indices){
  const pts=data.map((x,i)=>({n:x.values[k]!,i})).filter(p=>Number.isFinite(p.n))
  if(!pts.length)continue
  if(style==='Barras'&&k<2){
   for(const {n,i} of pts)s+=rect(px(i)+(k?1:-step*.34),Math.min(y(n),y(0)),step*.32,Math.abs(y(n)-y(0)),col(k))
  }else{
   const line=pts.map(({i,n})=>px(i)+','+y(n)).join(' ')
   if(style==='Área')s+='<polygon fill="'+col(k)+'" opacity=".15" points="'+px(pts[0]!.i)+','+y(0)+' '+line+' '+px(pts.at(-1)!.i)+','+y(0)+'"/>'
   s+='<polyline points="'+line+'" fill="none" stroke="'+col(k)+'" stroke-width="2.4" '+(style==='Futuro'&&k?'stroke-dasharray="6 4"':'')+'/>'
   if(pts.length<=45)for(const {i,n} of pts)s+='<circle cx="'+px(i)+'" cy="'+y(n)+'" r="3" fill="'+col(k)+'"/>'
  }
 }
 data.forEach((x,i)=>{
  const l=x.label.length===10?x.label.slice(5):compact(x.label,24)
  s+=click(i,rect(px(i)-step/2,16,step,210,'transparent')+(i%Math.ceil(65/step)===0?label(px(i),232,l,'middle',11):''),x.label+(show?' · '+indices.map(k=>Number.isFinite(x.values[k])?labels[k]+' '+pesos(x.values[k]!):'').join(' '):''))
 })
 return svg(w,h,s)
}
export function thermal(points:Point[],layout:number,metric:number,monday:boolean,accent:string){
 const groups=layout===3?group(points,p=>month(p.date!)):[['',points] as [string,Point[]]]
 const grid=layout===0||layout===3,cell=grid?28:17,max=Math.max(1,...points.map(p=>Math.abs(p.values[0]!)))
 let s='',index=0
 groups.forEach(([m,days],g)=>{
  if(!days.length)return
  const start=(new Date(days[0]!.date+'T12:00Z').getUTCDay()+(monday?6:0))%7
  const left=layout===3?g%2*236:0,top=layout===3?Math.floor(g/2)*227:0
  if(m)s+=label(left+110,top+14,m)
  Array.from(monday?'LMMJVSD':'DLMMJVS').forEach((v,i)=>{s+=label(left+(grid?30+i*cell:9),top+(grid?32:34+i*cell),v)})
  days.forEach((p,i)=>{
   const n=p.values[0]!,k=i+start,x=left+17+(grid?k%7:Math.floor(k/7))*cell,y=top+(grid?40:23)+(grid?Math.floor(k/7):k%7)*cell
   const color=!n?'currentColor':metric===0||n<0?colors[1]!:metric===4?accent:colors[0]!
   let body='<g opacity="'+(n ? .27+.73*Math.sqrt(Math.abs(n)/max):.095)+'">'+rect(x,y,cell-2,cell-2,color,4)+'</g>'
   if(grid)body+=label(x+13,y+17,String(+p.date!.slice(-2)))
   else if(p.date!.endsWith('-01'))body+=label(x+5,14,p.date!.slice(5,7))
   s+=click(index++,body,p.label)
  })
 })
 return svg(layout===3?468:grid?230:Math.max(320,32+cell*Math.ceil((points.length+6)/7)),layout===3?Math.max(1,Math.ceil(groups.length/2))*227:grid?215:152,s)
}
export function sankey(b:Book,rows:Datum[],mode:number,show:boolean){
 const incoming=rows.filter(x=>x.income),outgoing=rows.filter(x=>!x.income)
 const inc=amountOf(incoming),exp=amountOf(outgoing),size=Math.max(inc,exp)
 const nodes:Point[]=[]
 if(!size)return {nodes,svg:''}
 const partition=(data:Datum[],key:(x:Datum)=>string)=>group(data,key).map(([label,rows])=>({label,rows,values:[amountOf(rows)]})).sort((a,z)=>z.values[0]!-a.values[0]!)
 const source=partition(incoming,x=>nameOf(b,x.parent)),dest=partition(outgoing,x=>mode===2?(x.e.loan||x.e.renewal||x.e.to?'Compromisos':'Otras salidas'):nameOf(b,x.parent))
 if(inc<exp)source.push({label:'Saldo previo necesario',rows:[],values:[exp-inc]})
 if(inc>exp)dest.push({label:'Remanente',rows:[],values:[inc-exp]})
 const middle=mode===1?partition(outgoing,x=>place(b,x.account)):[]
 if(mode===1&&inc>exp)middle.push({label:'Sin gastar',rows:[],values:[inc-exp]})
 const cols=mode===1?[source,middle,dest]:[source,dest],h=Math.max(280,...cols.map(c=>c.length*46+42)),space=h*.52
 const blocks=cols.map((list,i)=>{
  let y=15
  return list.map(p=>{
   const height=p.values[0]!*space/size
   const block={p,x:10+i*500/(cols.length-1),y,height}
   y+=height+(h-space-20)/list.length
   return block
  })
 })
 let s=''
 for(let j=1;j<blocks.length;j++){
  const used=new Map<number,number>()
  for(const a of blocks[j-1]!){
   let sy=a.y
   blocks[j]!.forEach((z,i)=>{
    const n=j===2?a.p.rows.length?amountOf(a.p.rows.filter(x=>z.p.rows.includes(x))):z.p.rows.length?0:a.p.values[0]!:a.p.values[0]!*z.p.values[0]!/size
    if(!n)return
    const width=space*n/size,dy=z.y+(used.get(i)??0),mid=(a.x+z.x)/2
    s+='<path fill="none" opacity=".29" stroke="'+colors[i%colors.length]+'" stroke-width="'+width+'" d="M'+a.x+' '+(sy+width/2)+' C'+mid+' '+(sy+width/2)+' '+mid+' '+(dy+width/2)+' '+z.x+' '+(dy+width/2)+'"/>'
    sy+=width;used.set(i,(used.get(i)??0)+width)
   })
  }
 }
 blocks.forEach((list,j)=>list.forEach(({p,x,y,height},i)=>{
  const a=j===0?'start':j===blocks.length-1?'end':'middle',xx=x+(j===0?9:j===blocks.length-1?-9:0)
  s+=click(nodes.length,rect(x-4,y,8,Math.max(height,2),colors[i%colors.length]!)+label(xx,y+height/2,compact(p.label,20),a,13)+(show?label(xx,y+height/2+15,pesos(p.values[0]!),a):''),p.label)
  nodes.push(p)
 }))
 return {nodes,svg:svg(520,h+10,s)}
}
