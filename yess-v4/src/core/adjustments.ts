import {adjustable,balances,enabled,find,own,today,update,type Book,type Entry,type Item} from './ledger'

export interface Adjustment {
  before:number
  after:number
  mode:'real'|'add'|'subtract'
  reason:'Desconocido'|'Apertura'|'Corrección'
}

export function adjustment(b:Book,id:string,value:number,mode:Adjustment['mode'],reason:Adjustment['reason'],note:string){
  const a=find(b,id)
  if(!adjustable(a)||!enabled(b,a))throw Error('Elige una cuenta activa sin crédito.')
  const before=balances(b).balance[id]!
  if(!Number.isSafeInteger(value)||mode!=='real'&&value<=0)throw Error('Revisa el importe.')
  const after=mode==='real'?value:before+(mode==='add'?value:-value)
  const delta=after-before
  if(!delta)throw Error('El saldo coincide. No hace falta registrar un ajuste.')
  if(!Number.isSafeInteger(after)||Math.abs(delta)>999999999999)throw Error('Diferencia fuera de rango.')
  if(!a.owner&&a.reserved&&after<0)throw Error('El apartado no tiene saldo suficiente.')
  return {account:id,cents:Math.abs(delta),kind:delta>0?'Ingreso' as const:'Gasto' as const,
    adjustment:{before,after,mode,reason},note:note.trim(),title:(mode==='real'?'Conciliación':'Ajuste')+' · '+(delta>0?'Sobrante':'Faltante')}
}

export function applyAdjustment(b:Book,row:ReturnType<typeof adjustment>){
  if(balances(b).balance[row.account]!==row.adjustment.before)throw Error('El saldo cambió. Revisa la diferencia.')
  let category=b.items.find(i=>i.type==='category'&&!i.parent&&i.scope==='Ambos'&&/^Ajustes de saldo( \d+)?$/.test(i.name)&&enabled(b,i))
  if(!category){
    let name='Ajustes de saldo',i=1
    const names=new Set(b.items.filter(x=>x.type==='category'&&!x.parent).map(x=>x.name.trim().toLowerCase()))
    while(names.has(name.toLowerCase()))name='Ajustes de saldo '+(++i)
    const item:Item={type:'category',id:crypto.randomUUID(),name,emoji:'⚖️',scope:'Ambos',color:'#658ed1'}
    b={...b,items:[...b.items,item]}
    category=item
  }
  const e:Entry={...row,id:crypto.randomUUID(),date:today(),category:category.id}
  return update(b,e.id,e)
}

export function differences(b:Book,month:string,unknownOnly:boolean){
  const groups=new Map<string,{id:string,loss:number,gain:number,rows:Entry[]}>()
  for(const e of b.entries){
    if(!e.adjustment||!own(find(b,e.account))||!e.date.startsWith(month)||unknownOnly&&e.adjustment.reason!=='Desconocido')continue
    const group=groups.get(e.account)??{id:e.account,loss:0,gain:0,rows:[] as Entry[]}
    group.rows.push(e)
    if(e.kind==='Gasto')group.loss+=e.cents
    else group.gain+=e.cents
    groups.set(e.account,group)
  }
  return [...groups.values()].sort((a,b)=>b.loss-a.loss||b.gain-a.gain)
}
