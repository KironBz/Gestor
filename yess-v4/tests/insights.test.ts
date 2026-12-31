import {test,expect} from 'vitest'
import {demo,balances,today,update,type Entry} from '../src/core/ledger'
import {native} from '../src/core/importer'
import {adjustment,applyAdjustment} from '../src/core/adjustments'
import {defaults,inspect,resolve,patterns,clues} from '../src/core/insights'
import {changes,reverse} from '../src/core/journal'
import {reconcile} from '../src/core/netWorth'
import {shift} from '../src/core/budgets'
const r={start:shift(today(),-29),end:today()}
const entry=(id:string,cents:number,category='Comida'):Entry=>({id,cents,date:today(),kind:'Gasto',account:'Efectivo',title:'Café',category,note:''})
test('Umbral inclusivo, excepciones y parte propia',()=>{
 const b=demo()
 b.entries=[entry('a',3000),entry('b',3001),entry('c',1000,'Transporte'),{...entry('d',500),account:'held'}]
 expect(inspect(b,r,defaults()).small).toBe(3000)
 b.antRules=[{mode:'category',key:'cat:Transporte',include:true}]
 expect(inspect(native(JSON.parse(JSON.stringify(b))),r,defaults()).small).toBe(4000)
})
test('Comparación y ajuste no se suman dos veces, hipótesis y conversión reversibles',()=>{
 const b=reconcile(demo(),'Efectivo',false,0)
 expect(inspect(b,r,defaults()).pending).toHaveLength(1)
 const next=applyAdjustment(b,adjustment(b,'Efectivo',0,'real','Desconocido',''))
 const e=next.entries[0]!
 const n=resolve(next,e,'Abierto','Comida','','')
 expect(inspect(n,r,defaults())).toMatchObject({missing:10000,pending:[],spent:0})
 const done=native(JSON.parse(JSON.stringify(resolve(n,e,'Convertido','Comida','Comida','Almuerzo'))))
 expect(inspect(done,r,defaults())).toMatchObject({missing:0,spent:10000})
 expect(balances(done).available).toBe(balances(n).available)
 expect(reverse(done,changes(n,done,1)).entries).toEqual(n.entries)
})
test('Vincular retira solamente el ajuste repetido',()=>{
 const b=update(demo(),'a',entry('a',1000))
 const n=applyAdjustment(b,adjustment(b,'Efectivo',1000,'subtract','Desconocido',''))
 const done=resolve(n,n.entries.find(x=>x.adjustment)!,'Vinculado','','a','')
 expect(done.entries).toEqual(b.entries)
 expect(balances(done).available).toBe(balances(b).available)
})
test('Repeticiones, semana, combinaciones y límites del historial',()=>{
 const b=demo()
 b.entries=[0,7,14].map((i)=>({...entry(String(i),1000),date:shift(today(),-i)}))
 expect(clues(b,'Efectivo',today(),3000).matches).toHaveLength(1)
 expect(clues(b,'Efectivo',today(),1000).weekly).toHaveLength(2)
 const s=inspect(b,r,defaults())
 expect(s.spikes).toEqual([])
 expect(patterns(b,r,s).repeats[0]?.regular).toBe(true)
})
