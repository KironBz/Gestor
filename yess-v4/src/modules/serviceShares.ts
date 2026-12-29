import {$,input,pesos} from '../components/ui'
import {amount,enabled,find,type Book} from '../core/ledger'
import {contribution,portions,type Sharing} from '../core/serviceShares'
import type {Service} from '../core/subscriptions'

export function configureShares(b:Book,s:Service|undefined,pay:boolean){
  const box=document.createElement('details')
  box.id='svcShare'
  const who=input('svcWho'),regular=who.closest('label')!
  const previous=s?.sharing
  box.innerHTML='<summary>Compartir suscripción</summary>'+
    '<label>Modalidad<select id="shareMode"><option value="">Sin división</option><option value="fixed">Yo pago · importes fijos</option><option value="percent">Yo pago · porcentajes</option><option value="owed">Pagan por mí · crear deuda</option><option value="direct">Pagan por mí · gasto directo</option></select></label>'+
    '<div id="sharePeople"></div><button type="button" id="shareAdd">+ Participante</button>'+
    '<label id="sharePolicy">Cantidad para el reparto<select id="shareBasis"><option value="total">Pago completo</option><option value="mine">Solo mi parte</option><option value="weighted">Mi parte + proporción ajena</option></select></label><p class="help" id="shareHelp"></p>'
  regular.before(box)
  const mode=input('shareMode'),people=$('sharePeople'),basis=input('shareBasis')
  mode.value=previous?.mode||''
  basis.value=previous?.basis||'total'
  box.open=!!previous
  function add(person?:string,value?:number){
    const row=document.createElement('div')
    row.className='shareRow'
    row.innerHTML='<select aria-label="Participante"></select><input aria-label="Parte ajena" inputmode="decimal"><button type="button" aria-label="Quitar participante">×</button>'
    const select=row.querySelector('select')!,n=row.querySelector('input')!
    select.add(new Option('Persona',''))
    for(const a of b.items)if(a.type==='person'&&enabled(b,a))select.add(new Option(a.name,a.id))
    select.value=person||''
    n.value=value?(value/100).toFixed(2):''
    row.querySelector('button')!.onclick=()=>{row.remove();refresh()}
    people.append(row)
  }
  function read():Sharing|undefined{
    if(!mode.value||box.hidden)return
    const divided=mode.value==='fixed'||mode.value==='percent'
    const rows=Array.from(people.querySelectorAll('.shareRow')).slice(0,divided?undefined:1)
    if(!rows.length||rows.some(r=>!r.querySelector('select')!.value))throw Error('Elige a cada participante.')
    return {mode:mode.value as Sharing['mode'],basis:basis.value as Sharing['basis'],
      people:rows.map(r=>({person:r.querySelector('select')!.value,value:divided?amount(r.querySelector('input')!.value):1}))}
  }
  function refresh(){
    box.hidden=pay?!previous:input('svcType').value==='Ingreso recurrente'
    const active=!box.hidden&&!!mode.value,divided=mode.value==='fixed'||mode.value==='percent'
    regular.hidden=active
    $('serviceSource').hidden=active&&mode.value==='owed'
    $('shareAdd').hidden=$('sharePolicy').hidden=!active||!divided
    people.hidden=!active
    if(active&&!people.children.length)add()
    Array.from(people.children).forEach((el,i)=>{
      const n=el.querySelector('input')!
      ;(el as HTMLElement).hidden=!divided&&i>0
      n.hidden=el.querySelector('button')!.hidden=!divided
      n.placeholder=mode.value==='fixed'?'MXN':'%'
      el.className=divided?'shareRow':'shareRow singlePayer'
    })
    const help=$('shareHelp')
    help.textContent=!active?'':divided?'Introduce solo la parte de cada persona. El resto es tuyo.':mode.value==='owed'?'Se crea una deuda sin retirar dinero de tus cuentas.':'Se registra un gasto cuando entregas tu parte.'
    try{
      const cfg=read()
      if(!cfg||!divided)return
      const n=amount(input('svcAmount').value),draft={name:'',category:'',sharing:cfg} as Service
      help.textContent='Mi parte '+pesos(portions(b,draft,n).mine)+' · Para reunir '+pesos(contribution(b,draft,n))
    }catch{}
  }
  previous?.people.forEach(x=>add(x.person,x.value))
  $('shareAdd').onclick=()=>{add();refresh()}
  box.oninput=refresh
  input('svcAmount').addEventListener('input',refresh)
  if(!pay)input('svcType').addEventListener('change',refresh)
  if(pay)box.querySelectorAll('select,input,button').forEach(node=>(node as HTMLInputElement).disabled=true)
  refresh()
  return read
}
export function shareLabel(b:Book,s:Service,n:number){
  const cfg=s.sharing
  if(!cfg)return ''
  if(cfg.mode==='direct'||cfg.mode==='owed')return find(b,cfg.people[0]!.person).name+(cfg.mode==='owed'?' · Deuda':' · Gasto directo')
  return 'Mi parte '+pesos(portions(b,s,n).mine)+' · Compartida con '+cfg.people.map(p=>find(b,p.person).name).join(', ')
}
