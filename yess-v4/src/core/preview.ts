import {amount} from './ledger'

// Lee únicamente el documento elegido. La proyección nunca copia las credenciales.
export function preview(json:string) {
  const d = JSON.parse(json)
  if (d?.__metadata?.schemaVersion!==2 || d.__metadata.appName!=='yess' ||
      !['cuentas','personas','categorias','metas','movimientos'].every(k=>Array.isArray(d[k])))
    throw Error('Se requiere un respaldo YESS de esquema 2.')
  const rows = (k:string):Record<string,unknown>[]=>d[k]
  function check(value:unknown):asserts value {
    if (!value) throw Error('Hay campos incompatibles. No se modificó el libro.')
  }
  function money(v:unknown) {
    check(typeof v==='number')
    return amount(String(v),true)
  }
  function sum(a:number,b:number) {
    check(Number.isSafeInteger(a+b))
    return a+b
  }
  const sets = new Map<string,Set<string>>()
  for(const k of ['cuentas','personas','categorias','metas','movimientos']){
    const ids = new Set<string>()
    for(const r of rows(k)){
      check(typeof r.id==='string' && r.id && !ids.has(r.id))
      ids.add(r.id)
    }
    sets.set(k,ids)
  }
  const accounts = new Map<string,{name:string,cents:number}>()
  for(const a of rows('cuentas')){
    check(typeof a.nombre==='string')
    accounts.set(String(a.id),{name:a.nombre,cents:money(a.saldoInicial)})
  }
  const months = new Map<string,number>()
  const pairs = new Map<string,{in:string[],out:string[]}>()
  const debts = new Map<string,{origins:number[],paid:number}>()
  let missing = 0
  for(const m of rows('movimientos')){
    const a = accounts.get(String(m.cuentaId))
    const cents = money(m.monto)
    check(a && cents>0 && typeof m.fechaOcurrido==='string' && /^\d{4}-\d\d-\d\d/.test(m.fechaOcurrido)
      && (m.tipo==='Ingreso'||m.tipo==='Egreso') && typeof m.categoria==='string')
    const signed = m.tipo==='Ingreso' ? cents : -cents
    a.cents=sum(a.cents,signed)
    for(const [field,k] of [['metaId','metas'],['personaId','personas'],['categoriaId','categorias']] as const)
      if (m[field] && !sets.get(k)?.has(String(m[field]))) missing++
    if(m.categoria==='Transferencia'){
      const key=m.fechaOcurrido.slice(0,10)+'/'+cents
      const p=pairs.get(key)??{in:[] as string[],out:[] as string[]}
      p[signed>0?'in':'out'].push(String(m.cuentaId))
      pairs.set(key,p)
    }else if(['Préstamo','Pago','Cargo','Abono'].includes(m.categoria)){
      const origin = ['Préstamo','Cargo'].includes(m.categoria)
      if((signed>0)!==['Préstamo','Abono'].includes(m.categoria)){missing++;continue}
      if(!m.referenciaAuto || !m.personaId) {missing++;continue}
      const key=(['Préstamo','Pago'].includes(m.categoria)?'PR/':'CR/')+String(m.referenciaAuto)
      const debt=debts.get(key)??{origins:[] as number[],paid:0}
      if(origin) debt.origins.push(money(m.montoFinal??m.monto))
      else debt.paid=sum(debt.paid,cents)
      debts.set(key,debt)
    }else{
      const month=m.fechaOcurrido.slice(0,7)
      months.set(month,sum(months.get(month)??0,signed))
    }
  }
  const ambiguous=[...pairs.values()].filter(p=>p.in.length!==1||p.out.length!==1||p.in[0]===p.out[0]).length
  const issues=[...debts.values()].filter(d=>d.origins.length!==1 || d.paid>d.origins[0]!).length
  return {count:rows('movimientos').length,accounts:[...accounts.values()],months:[...months].sort().reverse(),debts:[...debts],missing,ambiguous,issues}
}
