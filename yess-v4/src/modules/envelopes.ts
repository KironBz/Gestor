import {amount,demo,find,path,update,type Book} from '../core/ledger'
import {envelopeView} from '../core/budgets'
import {$,input,pesos,safe} from '../components/ui'

export function locations(v:ReturnType<typeof envelopeView>){
  return '<div class="bagPlaces"><div><small>Efectivo</small><strong>'+pesos(v.physical)+'</strong></div>'+
    '<div><small>Digital</small><strong>'+pesos(v.digital)+'</strong></div></div>'
}
export function heading(bag:ReturnType<typeof envelopeView>['bags'][number]){
  const {name,held,target,difference}=bag
  const header='<div class="loanLine bagHeader"><strong>'+safe(name)+'</strong><strong>'+pesos(held)+'</strong></div>'
  if(!target||difference===undefined)return header+'<em>Sin objetivo</em>'
  const label=difference<0?'Faltan '+pesos(-difference):difference>0?'Sobran '+pesos(difference):'✓ Completo'
  return header+'<div class="bagMeter" data-full="'+(difference>=0)+'"><progress aria-label="Avance de '+safe(name)+'" max="'+target+'" value="'+held+'"></progress>'+
    '<div class="loanLine"><small>Objetivo '+pesos(target)+'</small><span>'+label+'</span></div></div>'
}
type Form=(title:string,html:string,save:()=>void)=>void
export function moveDialog(b:Book,from:string,destinations:string[],form:Form,move:(to:string,cents:number)=>void,example=false){
  const v=envelopeView(b),source=find(b,from)
  const location=(id:string)=>{const a=find(b,id);return (a.envelope&&a.envelope!==a.name?a.envelope+' · ':'')+path(b,a)}
  const n=v.balance[from]!
  form(example?'Simular movimiento':'Mover entre apartados',
    '<small>Origen</small><strong>'+safe(location(from))+'</strong><p>Saldo · '+pesos(n)+'</p>'+
    '<label>Destino<select id="bagTo"></select></label>'+
    '<label>Importe · MXN<input id="bagAmount" inputmode="decimal" placeholder="0.00"></label>'+
    '<div id="bagPreview" class="help" aria-live="polite"></div>'+
    (example?'<em>Este cambio solo se verá en el ejemplo.</em>':''),()=>{
      const cents=amount(input('bagAmount').value)
      if(cents>n)throw Error('El importe supera el saldo del origen.')
      move(input('bagTo').value,cents)
    })
  $('saveBudget').textContent=example?'Simular':'Revisar transferencia'
  const select=$<HTMLSelectElement>('bagTo')
  destinations.forEach(id=>select.add(new Option(location(id),id)))
  function preview(){
    const to=find(b,select.value),info=$('bagPreview')
    const same=to.envelope===source.envelope
    info.textContent=same?'El saldo del sobre se conserva. Solo cambia la ubicación.':'El total propio se conserva.'
    try{
      const amountIn=amount(input('bagAmount').value)
      if(amountIn>n){info.textContent='El importe supera el saldo del origen.';return}
      info.textContent+=' Origen → '+pesos(n-amountIn)+' · Destino → '+pesos(v.balance[to.id]!+amountIn)
    }catch{}
  }
  select.onchange=input('bagAmount').oninput=preview
  preview()
}

// Libro de ejemplo aislado. No recibe el libro activo, commit, Gist ni almacenamiento.
function january(){
  const b=demo()
  b.items=b.items.filter(x=>x.type!=='account'||['Efectivo','cashbag','mp','debt','subs','spare'].includes(x.id))
  Object.assign(find(b,'Efectivo'),{initial:4000})
  Object.assign(find(b,'mp'),{initial:0})
  Object.assign(find(b,'cashbag'),{initial:7000})
  Object.assign(find(b,'debt'),{initial:5000,name:'Apartado 120'})
  Object.assign(find(b,'subs'),{initial:5000,envelope:'Suscripciones'})
  Object.assign(find(b,'spare'),{initial:4000,envelope:'Ahorro'})
  b.envelopeTargets=[{name:'Sobre 120',cents:12000},{name:'Suscripciones',cents:6050},{name:'Ahorro',cents:3500}]
  return b
}
export function mountJanuary(form:Form){
  const host=$('januaryExample')
  let sample=january()
  function show(on:boolean){
    host.hidden=!on
    $('realPockets').hidden=on
    sample=january()
    if(on)draw()
    host.parentElement!.parentElement!.scrollTop=0
  }
  function draw(){
    const v=envelopeView(sample)
    host.innerHTML='<div class="loanLine"><strong>Demo · Enero 2027</strong><button id="leaveExample">Salir de la demo</button></div>'+
      '<p class="help">Ronda ficticia de $250. Los cambios se descartan al salir y no se sincronizan.</p>'+
      '<div class="loanLine"><strong>'+pesos(v.held)+' en sobres</strong><strong>'+pesos(v.balance.Efectivo!)+' libres</strong></div>'+locations(v)+
      '<p class="help">Suscripciones · $242 ÷ 4 rondas = $60.50. Mueve $10.50 de efectivo libre a Suscripciones o toca un apartado para mover su saldo.</p>'+
      '<div class="budgetOps"><button class="primary" id="tryMove">Mover dinero</button><button id="resetExample">Reiniciar</button></div>'
    $('leaveExample').onclick=()=>show(false)
    $('resetExample').onclick=()=>show(true)
    $('tryMove').onclick=()=>move('Efectivo')
    for(const bag of v.bags){
      const box=document.createElement('section')
      box.className='loanBox'
      box.innerHTML=heading(bag)
      for(const a of bag.members){
        const button=document.createElement('button')
        button.className='sampleLocation'
        button.innerHTML='<span>'+safe(path(sample,a))+'</span><strong>'+pesos(v.balance[a.id]!)+' ›</strong>'
        button.onclick=()=>move(a.id)
        box.append(button)
      }
      host.append(box)
    }
  }
  function move(from:string){
    const targets=['subs','cashbag','debt','spare','Efectivo'].filter(id=>id!==from)
    moveDialog(sample,from,targets,form,(to,cents)=>{
      const id=crypto.randomUUID()
      sample=update(sample,id,{id,kind:'Transferencia',date:'2027-01-04',account:from,to,cents,title:'Demo',note:'',category:'Transferencia'})
      draw()
    },true)
  }
  $('tryJanuary').onclick=()=>show(true)
  $('showRounds').addEventListener('click',()=>show(false))
  return ()=>show(false)
}
