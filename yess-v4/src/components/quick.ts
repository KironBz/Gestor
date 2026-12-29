import {$,input} from './ui'
import {find,enabled,own,type Book,type Item,type Entity} from '../core/ledger'

export function mountQuick(get:()=>Book,commit:(b:Book)=>void){
  const modal=$<HTMLDialogElement>('quickModal'),parent=$<HTMLSelectElement>('quickParent')
  return (type:Entity,field:string,group:Item|undefined,query:string,done:(a:Item)=>void)=>{
    const b=get(),account=type==='account',person=type==='person'
    const owner=field==='to'?find(b,input('account').value).owner:undefined
    const roots=b.items.filter(a=>a.type===type&&!a.parent&&enabled(b,a)&&(!account||own(a)))
    parent.replaceChildren(new Option(account?'Cuenta independiente':'Categoría principal',''),...roots.map(a=>new Option(a.emoji+' '+a.name,a.id)))
    parent.value=group?.id??''
    $('quickGroup').hidden=person
    $('quickNatureRow').hidden=!account
    $('quickScopeRow').hidden=type!=='category'
    $('quickHeading').textContent=person?'Nueva persona':account?'Nueva cuenta':'Nueva categoría'
    $('quickNote').textContent=account?'Saldo inicial de $0 · '+(owner?'Resguardo de '+find(b,owner).name:'Dinero propio')+'. Quedará en Cuentas aunque canceles la operación.':'Se guardará en el catálogo aunque canceles la operación.'
    input('quickName').value=query.trim().slice(0,45)
    $('quickError').textContent=''
    function defaults(){
      const p=parent.value?find(b,parent.value):undefined
      input('quickNature').value=p?.nature==='Monedero'?'Transporte':p?.nature??'Débito'
      input('quickEmoji').value=p?.emoji??(person?'🙂':account?'💳':'🏷️')
      input('quickColor').value=p?.color??'#699bf6'
    }
    parent.onchange=defaults
    defaults()
    const scope=$<HTMLSelectElement>('quickScope')
    const kind=field==='serviceCategory'&&input('svcType')?.value==='Ingreso recurrente'?'Ingreso':$<HTMLDialogElement>('editor').open===false?'Gasto':$('types').querySelector('[aria-pressed=true]')?.textContent||'Gasto'
    scope.replaceChildren(new Option('Ambos','Ambos'),new Option(kind,kind))
    $('quickForm').onsubmit=ev=>{
      ev.preventDefault()
      try{
        const item:Item={id:crypto.randomUUID(),type,name:input('quickName').value.trim(),color:input('quickColor').value,emoji:input('quickEmoji').value.trim()}
        if(!item.emoji)throw Error('Escribe un emoji.')
        if(!person&&parent.value)item.parent=parent.value
        if(account){item.nature=input('quickNature').value;item.initial=0;item.owner=owner}
        if(person)item.role='Ambos'
        if(type==='category')item.scope=scope.value
        const book=get()
        commit({...book,items:[...book.items,item],revision:book.revision+1})
        modal.close()
        done(item)
      }catch(err){$('quickError').textContent=(err as Error).message}
    }
    modal.showModal()
    input('quickName').focus()
  }
}
