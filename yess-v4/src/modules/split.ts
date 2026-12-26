import {$,input,pesos,safe} from '../components/ui'
import {amount,enabled,find,path,type Book,type Entry,type Kind} from '../core/ledger'
import {weightFor} from '../core/thirdParty'
import {splitPurchase,removeSplit} from '../core/split'
import {options} from './directory'
import {progress} from '../core/loans'

export function mountSplit(get:()=>Book,commit:(b:Book)=>void,showLoan:(id:string)=>void){
  const toggle=input('divide'),body=$('divisions'),panel=$<HTMLDialogElement>('splitDetail')
  let count=0,card=false
  const rows=()=>Array.from(body.querySelectorAll<HTMLDivElement>('.portion'))
  const active=()=>!$('splitToggle').hidden&&toggle.checked
  function difference(){
    try{
      let diff=amount(input('amount').value)
      for(const row of rows()){
        const n=row.querySelector<HTMLInputElement>('.partCash')!.value
        if(n)diff-=amount(n)
      }
      $('difference').textContent=diff===0?'✓ Total distribuido':(diff>0?'Falta distribuir ':'Exceso de ')+pesos(Math.abs(diff))
    }catch{$('difference').textContent='Revisa el total y los importes.'}
  }
  function add(){
    const b=get(),row=document.createElement('div'),id='party-'+count++
    row.className='portion'
    row.innerHTML='<div class="loanLine"><strong>Parte</strong><button type="button" aria-label="Quitar parte">Quitar</button></div>'+
      '<input class="partTitle" maxlength="70" placeholder="Producto o concepto" aria-label="Producto"><div class="cardPair"><input class="partCash" inputmode="decimal" aria-label="Importe de la parte" placeholder="$ 0.00"><select aria-label="Responsable" id="'+id+'"></select></div>'+
      '<button class="partCat" type="button">Categoría</button><label hidden>Porcentaje para mi límite<input class="partWeight" type="number" min="0" max="100"></label>'
    body.append(row)
    options(b,b.items.filter(a=>a.type==='person'&&enabled(b,a)),id)
    const person=$<HTMLSelectElement>(id)
    person.add(new Option('Yo',''),0)
    person.value=''
    const weight=row.querySelector<HTMLInputElement>('.partWeight')!
    person.onchange=()=>{
      weight.value=String(weightFor(b,person.value))
      weight.parentElement!.hidden=!card||!person.value
    }
    const button=row.querySelector<HTMLButtonElement>('.partCat')!
    function category(key:string){
      button.value=key
      if(key){const a=find(b,key);button.textContent=a.emoji+' '+path(b,a)+' ›'}
    }
    category(input('category').value)
    button.onclick=()=>{
      const old=input('category').value
      input('category').value=button.value
      $('pick-category').click()
      $('picker').addEventListener('close',()=>{
        category(input('category').value)
        input('category').value=old
        input('category').dispatchEvent(new Event('change'))
        input('account').dispatchEvent(new Event('change'))
      },{once:true})
    }
    function refreshRows(){
      const list=rows()
      list.forEach((r,i)=>{
        r.querySelector('button')!.hidden=list.length<=2
        r.querySelector('strong')!.textContent='Parte '+(i+1)
      })
    }
    refreshRows()
    row.querySelector('button')!.onclick=()=>{if(rows().length>2){row.remove();refreshRows();difference()}}
    difference()
  }
  function sync(k:Kind,editing?:string){
    const a=find(get(),input('account').value)
    card=!!a.card
    $('splitToggle').hidden=k!=='Gasto'||!!editing||!!a.owner
    const on=active()
    $('splitArea').hidden=!on
    $('cat').hidden=on||k==='Transferencia'
    $('who').hidden=on||k==='Transferencia'||!!a.owner
    if(on){
      $('forArea').hidden=$('agreement').hidden=true
      input('forSomeone').checked=false
      if(!rows().length){add();add()}
      for(const r of rows())r.querySelector('label')!.hidden=!card||!r.querySelector('select')!.value
    }
    difference()
  }
  input('amount').addEventListener('input',difference)
  body.oninput=difference
  $('addPart').onclick=add
  function save(e:Entry){
    return splitPurchase(get(),e,rows().map(r=>{
      const person=r.querySelector('select')!.value||undefined
      const weight=r.querySelector<HTMLInputElement>('.partWeight')!.value
      return {title:r.querySelector<HTMLInputElement>('.partTitle')!.value.trim(),cents:amount(r.querySelector<HTMLInputElement>('.partCash')!.value),
        category:r.querySelector<HTMLButtonElement>('.partCat')!.value,person,weight:weight===''?undefined:Number(weight)}
    }))
  }
  function show(e:Entry){
    const b=get()
    $('splitInfo').textContent=(e.title||'Compra dividida')+' · '+pesos(e.cents)
    $('splitRows').innerHTML=e.parts!.map(p=>{
      const a=find(b,p.category),l=p.claim&&b.entries.find(x=>x.id===p.claim!.id)
      return '<section class="portion"><div class="loanLine"><span>'+safe(p.title||a.name)+'</span><strong>'+pesos(p.cents)+'</strong></div><em>'+safe(a.emoji+' '+path(b,a))+'</em>'+
        (l?'<button type="button">'+safe(find(b,p.person!).name)+' · por cobrar '+pesos(progress(b,l).remaining)+' ›</button>':'<em>Mi gasto</em>')+'</section>'
    }).join('')
    $('splitRows').querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{panel.close();showLoan(e.parts!.filter(p=>p.claim)[i]!.claim!.id)})
    $('splitError').textContent=''
    $('deleteSplit').onclick=()=>{
      if(confirm('¿Eliminar la compra y sus cuentas por cobrar?'))try{commit(removeSplit(b,e));panel.close()}catch(err){$('splitError').textContent=(err as Error).message}
    }
    panel.showModal()
  }
  return {active,save,sync,show,reset(){toggle.checked=false;body.replaceChildren()}}
}
