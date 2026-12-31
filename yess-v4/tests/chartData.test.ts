import {expect,test} from 'vitest'
import {demo,type Entry} from '../src/core/ledger'
import {dataset,selected,buckets,scale,heat,waterfall,clearFilters,categories,projected,sums} from '../src/core/chartData'
import {sankey} from '../src/modules/chartSvg'
const span={start:'2026-01-01',end:'2026-03-31'}
const e:Entry={id:'1',account:'Efectivo',kind:'Gasto',date:span.start,cents:9600,title:'Comida',note:'',category:'Comida'}
function setup(){
 const b=demo()
 b.entries=[e,{...e,id:'2',category:'coffee',title:'Café',cents:400,date:'2026-01-02'},{...e,id:'3',kind:'Ingreso',cents:12000,date:'2026-02-01'},{...e,id:'4',account:'held'}]
 return b
}
test('trimestre y semestre se agrupan por meses',()=>{
 const b=setup(),list=dataset(b,false)
 expect(scale(4)).toBe(4);expect(scale(5)).toBe(4)
 expect(buckets(list,span,4,false).map(p=>p.values)).toEqual([[0,10000,-10000],[12000,0,12000],[0,0,0]])
 expect(buckets(list,span,1,false).at(-1)?.label).toBe('Sin hora')
})
test('días vacíos sí, días futuros no',()=>{
 const points=heat(dataset(setup(),false),span,3,'2026-01-03')
 expect(points.map(x=>x.values[0])).toEqual([0,0,1])
})
test('umbral estricto y rama sin subcategoría',()=>{
 const b=setup(),rows=dataset(b,false).filter(x=>!x.income)
 expect(categories(b,rows,'',false,5)).toHaveLength(1)
 expect(categories(b,rows,'cat:Comida',false,5)[1]!.other).toBe(true)
 expect(categories(b,rows,'cat:Comida',false,4)[1]!.key).toBe('cat:coffee')
 expect(categories(b,rows,'cat:Comida',false,4)[0]!.label).toContain('Directo')
})
test('filtros combinan dimensiones y separan la porción personal de una compra',()=>{
 const b=setup()
 b.entries=[{...e,parts:[{title:'Mi parte',category:'Comida',cents:4000},{title:'Mamá',person:'mom',category:'coffee',cents:5600}]}]
 const f={...clearFilters(),categories:['cat:Comida'],people:['mom']}
 expect(sums(selected(b,dataset(b,false),f))[1]).toBe(5600)
 expect(sums(selected(b,dataset(b,true),f))[1]).toBe(0)
})
test('cascada reconcilia el cierre y el recorrido conserva el total',()=>{
 const b=setup(),list=dataset(b,false)
 expect(waterfall(b,list,span.start,1,true).at(-1)?.values[0]).toBe(18500)
 expect(sankey(b,list,1,true).nodes.reduce((s,x)=>s+x.values[0]!,0)).toBe(36000)
})
test('curvas reales y previstas se unen hoy sin modificar las cuentas',()=>{
 const b=setup(),copy=JSON.stringify(b)
 b.entries=b.entries.filter(x=>x.date===span.start)
 const data=projected(b,span,span.start)
 expect(data[0]!.values).toEqual([6900,6900,6900])
 expect(data.at(-1)!.values[0]).toBeNaN()
 expect(data.at(-1)!.values[1]).toBe(6900)
 expect(JSON.parse(copy).entries[0]).toEqual(b.entries[0])
})
