import {find,enabled,own,update,validate,type Book,type Entry} from './ledger'
import {installments} from './cards'
import {feeFor,owed,progress,schedule,type Loan} from './loans'

export type Agreement={weight?:number,mode:'inherit'|'free'|'deadline'|'monthly',date?:string,count?:number}
export const percent=(n:number)=>Number.isInteger(n)&&n>=0&&n<=100
export function weightFor(b:Book,person?:string){
  return (person?find(b,person).weight:undefined)??b.policy?.weight??75
}

// El cargo y la cuenta por cobrar se confirman en una sola revisión del libro.
export function purchaseFor(b:Book,row:Entry,agreement:Agreement){
  const person=row.person,card=find(b,row.account).card
  if(!person||find(b,person).type!=='person'||!enabled(b,find(b,person))||(!card&&!(row.renewal&&own(find(b,row.account))))||row.kind!=='Gasto')
    throw Error('Selecciona la persona y la tarjeta de la compra.')
  if(b.entries.some(x=>x.id===row.id))throw Error('Crea una compra nueva para vincularla a otra persona.')
  const base=update(b,row.id,row)
  const final=row.cents+(row.terms?.fee||0)
  const loan:Loan={type:'Pagué por alguien',final,plan:[],purchase:row.id}
  if(agreement.mode==='inherit'&&card){
    loan.plan=installments(card,row.id,row.terms?.from||row.date,final,row.terms?.count||1)
      .map(x=>({date:x.due,cents:x.amount}))
  }else if(agreement.mode==='monthly'){
    loan.plan=schedule(final,agreement.count||0,row.date,'Mensual',agreement.date)
  }else if(agreement.mode==='deadline'){
    if(!agreement.date)throw Error('Indica cuándo te devolverá el dinero.')
    loan.deadline=agreement.date
  }
  const id=crypto.randomUUID()
  const receivable:Entry={id,person,date:row.date,account:'',kind:'Gasto',cents:final,category:'Financiamiento',
    title:row.title||find(b,row.category).name,note:'',loan:{id,opening:loan,fee:0}}
  const claim={id,weight:card?(agreement.weight??weightFor(b,person)):100}
  return validate({...base,entries:[receivable,...base.entries.map(e=>e.id===row.id?{...e,claim}:e)]})
}

export function forgive(b:Book,start:Entry,date:string,cents:number){
  const s=progress(b,start)
  if(owed(s.loan)||!Number.isSafeInteger(cents)||cents<=0||cents>s.remaining)throw Error('Condona solo el importe pendiente de cobro.')
  if(s.payments.some(e=>e.date>date))throw Error('La fecha precede al último movimiento.')
  const event:Entry={id:crypto.randomUUID(),date,person:start.person,cents,kind:'Ingreso',account:'',category:'Financiamiento',
    title:start.title,note:'',loan:{id:start.id,waived:true,fee:feeFor(s,cents)}}
  return validate({...b,revision:b.revision+1,entries:[event,...b.entries]})
}

export function validateClaims(b:Book){
  if(!percent(weightFor(b))||b.items.some(a=>a.weight!==undefined&&(a.type!=='person'||!percent(a.weight))))
    throw Error('La ponderación debe ser un porcentaje entero de 0 a 100.')
  const entries=new Map(b.entries.map(e=>[e.id,e]))
  for(const e of b.entries){
    if(e.claim){
      const origin=entries.get(e.claim.id)
      if(!percent(e.claim.weight)||(!find(b,e.account).card&&!(e.renewal&&own(find(b,e.account))))||e.kind!=='Gasto'||e.loan||
        origin?.loan?.opening?.purchase!==e.id||origin.person!==e.person||origin.date!==e.date||
        origin.cents!==e.cents+(e.terms?.fee||0))throw Error('Revisa la compra vinculada y su ponderación.')
    }
    const l=e.loan?.opening
    if(l?.purchase&&(l.type!=='Pagué por alguien'||l.final!==e.cents||(entries.get(l.purchase)?.claim?.id!==e.id&&!entries.get(l.purchase)?.parts?.some(p=>p.claim?.id===e.id))))
      throw Error('La cuenta por cobrar necesita su compra de origen.')
  }
}
