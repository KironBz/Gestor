import {test,expect} from 'vitest'
import {demo,find,balances,update,validate} from '../src/core/ledger'
import {envelopeView,groupAccounts} from '../src/core/budgets'
import {native} from '../src/core/importer'

test('el efectivo se clasifica por su cuenta, un pase interno conserva el objetivo',()=>{
 const b=demo()
 find(b,'cashbag').initial=7000
 find(b,'debt').initial=5000
 const first=groupAccounts(b,'Sobre 120','Viaje',[],['cashbag','debt'],12000)
 const next=update(first,'m',{id:'m',account:'cashbag',to:'debt',date:'2026-12-29',cents:1500,kind:'Transferencia',category:'Transferencia',title:'',note:''})
 const v=envelopeView(native(JSON.parse(JSON.stringify(next))))
 expect(v).toMatchObject({physical:5500,digital:6500,held:12000})
 expect(v.bags[0]).toMatchObject({target:12000,difference:0})
 expect(balances(next).available).toBe(balances(b).available)
 expect(next.cycles).toBeUndefined()
 const last=groupAccounts(next,'Viaje','',[],[])
 expect(last.envelopeTargets).toBeUndefined()
 expect(balances(last).balance).toEqual(balances(next).balance)
})
test('mover entre sobres conserva fondos y no compensa faltantes con otros excedentes',()=>{
 const b=demo()
 find(b,'cashbag').initial=7000
 const a=groupAccounts(b,'Sobre 120','Deudas',[],['cashbag','debt'],6000)
 const c=groupAccounts(a,undefined,'Servicios',[],['subs'],3000)
 const d=update(c,'x',{id:'x',account:'cashbag',to:'subs',date:'2026-12-29',cents:500,kind:'Transferencia',category:'Transferencia',title:'',note:''})
 expect(envelopeView(d).bags.map(x=>x.difference)).toEqual([500,-2500])
 expect(envelopeView(d).held).toBe(7000)
 expect(()=>validate({...d,envelopeTargets:[{name:'Servicios',cents:-1}]})).toThrow()
 expect(()=>groupAccounts(d,'Servicios','Servicios',[],['held'],100)).toThrow()
 expect(()=>update(d,'x',{...d.entries[0]!,cents:8000})).toThrow()
})
