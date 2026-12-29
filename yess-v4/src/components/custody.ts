import {custodyWarnings} from '../core/custody'
import type {Book,Entry} from '../core/ledger'
import {pesos} from './ui'
export function confirmCustody(b:Book,next:Book,e?:Entry){
  const warnings=custodyWarnings(b,next,pesos,e)
  return !warnings.length||confirm(warnings.join('\n\n')+'\n\n¿Continuar?')
}
