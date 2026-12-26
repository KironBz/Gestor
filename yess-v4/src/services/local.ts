import {demo, validate, type Book} from '../core/ledger'
export const key = 'yess.v4.alpha1.demo'
export function read(storage:Storage):Book {
  const raw = storage.getItem(key)
  return raw===null ? demo() : validate(JSON.parse(raw))
}
export function write(storage:Storage, previous:Book, next:Book) {
  if (JSON.stringify(read(storage))!==JSON.stringify(previous))
    throw Error('Hay cambios en otra pestaña. Recarga antes de continuar.')
  storage.setItem(key,JSON.stringify(validate(next)))
}
