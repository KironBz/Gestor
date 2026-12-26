export const accounts = ['Efectivo', 'Metro', 'Metro 2', 'Mercado Pago'] as const
export type Account = typeof accounts[number]
export const kinds = ['Ingreso','Gasto','Transferencia'] as const
export type Kind = typeof kinds[number]
export interface Entry {
  id: string
  kind: Kind
  date: string
  account: Account
  to?: Account
  cents: number
  category: string
  title: string
  note: string
}
export interface Book {
  version: 4
  revision: number
  primary: Account
  entries: Entry[]
}
export function today() {
  const now = new Date()
  return new Date(now.valueOf()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
export function amount(raw: string, signed = false) {
  const s = raw.trim().replace(',', '.')
  if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(s)) throw Error('Usa un importe con hasta dos decimales.')
  const [whole, fraction = ''] = s.replace('-','').split('.')
  const cents = (Number(whole)*100 + Number(fraction.padEnd(2,'0'))) * (s.startsWith('-') ? -1 : 1)
  if (!signed && cents <= 0) throw Error('El importe debe ser mayor a cero.')
  return cents
}
export function demo(): Book {
  return {version:4,revision:0,primary:'Efectivo',entries:[]}
}
export function balances(book:Book) {
  const balance:Record<Account,number> = {Efectivo:10000,Metro:0,'Metro 2':0,'Mercado Pago':0}
  for (const e of book.entries) {
    balance[e.account] += e.kind === 'Ingreso' ? e.cents : -e.cents
    if (e.kind === 'Transferencia' && e.to) balance[e.to] += e.cents
    if (!Object.values(balance).every(Number.isSafeInteger)) throw Error('Saldo fuera de rango.')
  }
  const total = Object.values(balance).reduce((a,b)=>a+b,0)
  if (!Number.isSafeInteger(total)) throw Error('Total fuera de rango.')
  return {balance,total}
}
export function validate(book:Book) {
  const bad = () => {throw Error('Libro incompatible. Se conservó la copia existente.')}
  if (book.version!==4 || !Number.isSafeInteger(book.revision) || book.revision<0 ||
      !accounts.includes(book.primary) || !Array.isArray(book.entries)) bad()
  const ids = new Set<string>()
  for (const e of book.entries) {
    if (typeof e.id!=='string' || !e.id || ids.has(e.id) || !accounts.includes(e.account)
      || !kinds.includes(e.kind) || !Number.isSafeInteger(e.cents) || e.cents<=0 || e.cents>999999999999
      || ![e.title,e.note,e.category,e.date].every(x=>typeof x==='string')
      || !e.category.trim() || !/^\d{4}-\d\d-\d\d$/.test(e.date)
      || new Date(e.date).toISOString().slice(0,10)!==e.date) bad()
    if (e.kind==='Transferencia' ? !e.to || !accounts.includes(e.to) || e.account===e.to : e.to!==undefined)
      throw Error('Selecciona dos cuentas distintas.')
    ids.add(e.id)
  }
  balances(book)
  return book
}
export function update(book:Book, id:string, entry?:Entry) {
  if (entry && entry.id!==id) throw Error('Identidad incorrecta.')
  const exists = book.entries.some(e=>e.id===id)
  const entries = !entry ? book.entries.filter(e=>e.id!==id) : exists ?
    book.entries.map(e=>e.id===id ? entry : e) : [entry,...book.entries]
  return validate({...book,revision:book.revision+1,entries})
}
