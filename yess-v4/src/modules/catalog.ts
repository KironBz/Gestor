import {merge,profile} from '../core/catalog'
import {balances,path,type Book,type Item} from '../core/ledger'
import {$,input,pesos,safe} from '../components/ui'

export function personSheet(b:Book,a:Item){
  const p=profile(b,a)
  const rows:[string,number][]=[['Me debe',p.receivable],['Le debo',p.debt],['En resguardo',p.held],['Prestado histórico',p.lent],['Recuperado',p.recovered],['Condonado',p.forgiven]]
  return '<section class="personSheet"><div class="personHead"><span class="badge" style="--tint:'+a.color+'">'+safe(a.emoji)+'</span><span>'+safe(a.relation||'Ficha financiera')+'<em>Ponderación bancaria · '+p.weight+' %</em></span></div><div class="sheetGrid">'+
    rows.map(([k,v])=>'<div><em>'+k+'</em><strong>'+pesos(v)+'</strong></div>').join('')+'</div>'+
    (p.loans.length?'<details class="loanBox"><summary>Préstamos y deudas · '+p.loans.length+'</summary>'+
      p.loans.map(l=>'<div class="loanLine"><span>'+safe(l.title)+'<em>'+safe(l.date)+' · '+(l.owed?'Le debo':'Me debe')+'</em></span><strong>'+(l.left?pesos(l.left):'Liquidado')+'</strong></div>').join('')+'</details>':'')+
    '<h4>Historial completo</h4></section>'
}
export function showMerge(b:Book,a:Item,commit:(b:Book)=>void,notify:(s:string)=>void){
  const modal=$<HTMLDialogElement>('mergeDialog')
  const choices=b.items.filter(x=>x.type===a.type&&x.parent===a.parent&&!x.archived&&x!==a&&!x.card)
  const sel=$<HTMLSelectElement>('mergeOther'),ok=$<HTMLButtonElement>('mergeConfirm')
  $('mergeFrom').textContent=a.emoji+' '+path(b,a)
  sel.replaceChildren(...choices.map(x=>new Option(x.emoji+' '+path(b,x),x.id)))
  input('mergeMode').value='keep'
  input('mergeName').value=''
  const id=crypto.randomUUID()
  function preview(){
    const fresh=input('mergeMode').value==='new',box=$('mergePreview')
    $('mergeNameLabel').hidden=!fresh
    ok.disabled=true
    ok.onclick=null
    try{
      if(!sel.value)throw Error('Falta otro elemento activo del mismo grupo.')
      if(fresh&&!input('mergeName').value.trim())throw Error('Escribe el nombre del nuevo elemento.')
      const {result,next,movements,services,children,owners}=fresh?
        merge(b,[a.id,sel.value],id,input('mergeName').value):merge(b,[a.id],sel.value)
      box.innerHTML='<em>Vista previa</em><h3>'+safe(result.emoji+' '+path(next,result))+'</h3>'+
        '<p>'+movements+' movimientos reasignados · '+services+' suscripciones · '+children+' subcuentas o subcategorías · '+owners+' resguardos</p>'+
        (result.type==='account'?'<p>Saldo directo resultante · '+pesos(balances(next).balance[result.id]!)+'</p>':'')+
        (result.scope?'<p>Uso · '+safe(result.scope)+'</p>':'')+
        '<p>Se conserva la configuración de '+safe(fresh?a.name:result.name)+'. Los favoritos se mantienen. Se unifican las referencias sin borrar movimientos.</p><strong>La fusión es permanente.</strong>'
      ok.disabled=false
      ok.onclick=()=>{
        try{commit(next);modal.close();notify('Fusión completada')}
        catch(err){box.textContent=(err as Error).message;ok.disabled=true}
      }
    }catch(err){box.textContent=(err as Error).message}
  }
  sel.onchange=$('mergeMode').onchange=$('mergeName').oninput=preview
  preview()
  modal.showModal()
}
