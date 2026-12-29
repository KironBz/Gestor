import {find,today,amount,type Book,type Entry} from '../core/ledger'
import {progress} from '../core/loans'
import {combine,separate,multi,distribute} from '../core/multi'
import {dateLabel} from '../components/format'
import {$,input,pesos,safe} from '../components/ui'

type Form=(title:string,html:string,action:()=>void,account:boolean)=>void
export function mountMulti(get:()=>Book,form:Form,save:(b:Book)=>void,show:(id:string)=>void){
  const val=(id:string)=>input(id).value
  function open(group=false,bundle?:string){
    const b=get(),lists=new Map<string,Entry[]>()
    for(const e of b.entries){
      if(!e.loan?.opening||!progress(b,e).remaining||group&&e.loan.bundle||bundle&&e.loan.bundle?.id!==bundle)continue
      const key=e.person+'-'+e.kind
      if(!lists.has(key))lists.set(key,[])
      lists.get(key)!.push(e)
    }
    const sets=[...lists.values()].filter(a=>a.length>1)
    if(!sets.length)return alert('Necesitas dos préstamos activos de una misma persona en el mismo sentido.'+(group?' Elige préstamos sin consolidar.':''))
    const row=()=>sets[Number(val('multiWho'))]!
    const choices=sets.map(([e],i)=>'<option value="'+i+'">'+safe(find(b,e!.person!).name)+' · '+(e!.kind==='Gasto'?'Cobrar':'Pagar')+'</option>').join('')
    form(group?'Consolidar préstamos':'Cobro o pago múltiple',
      '<label>Persona y operación<select id="multiWho">'+choices+'</select></label>'+
      (group?'<label>Nombre del consolidado<input id="multiName" maxlength="60" placeholder="Compras de diciembre"></label><p class="help">Se suman los pendientes. Cada préstamo conserva sus plazos e historial. Puedes separarlos después.</p>':
      '<label>Importe total<input inputmode="decimal" id="multiAmount" placeholder="0.00"></label><label>Fecha<input type="date" id="multiDate" value="'+today()+'"></label><label>Repartir<select id="multiOrder"><option value="old">Más antiguos primero</option><option value="small">Menor saldo primero</option><option value="manual">A mano</option></select></label>')+
      '<div id="multiRows"></div><p id="multiSummary" role="status"></p>',()=>{
        if(b!==get())throw Error('Vuelve a abrir el formulario. El libro cambió.')
        const selected=read()
        save(group?combine(b,selected.map(x=>x.id),val('multiName')):multi(b,val('loanAccount'),val('multiDate'),amount(val('multiAmount')),selected))
      },!group)
    const area=$('multiRows')
    function read(){
      return Array.from(area.querySelectorAll('input')).filter(x=>!group||x.checked).map(x=>({
        id:x.dataset.id!,cents:group?Number(x.dataset.max):amount(x.value||'0',true)
      }))
    }
    function hint(){
      const summary=$('multiSummary')
      try{
        const a=read(),sum=a.reduce((n,x)=>n+x.cents,0),count=a.filter(x=>x.cents>0).length
        const left=group?0:amount(val('multiAmount')||'0',true)-sum
        const over=a.find(x=>x.cents<0||x.cents>progress(b,row().find(e=>e.id===x.id)!).remaining)
        if(over){summary.textContent='Revisa el saldo de '+row().find(e=>e.id===over.id)!.title;return}
        summary.textContent=count+' préstamos · '+pesos(sum)+(left>0?' · Faltan '+pesos(left):left<0?' · Sobran '+pesos(-left):count<2?' · Reparte entre dos o más':group?'':' · Listo')
      }catch{summary.textContent='Revisa los importes.'}
    }
    function draw(){
      const keep=!group&&val('multiOrder')==='manual'
      const typed=new Map(Array.from(area.querySelectorAll('input'),x=>[x.dataset.id,x.value]))
      const entries=row().filter(e=>group||e.date<=val('multiDate'))
      let total=0
      if(!group&&val('multiOrder')!=='manual')try{total=Math.max(0,amount(val('multiAmount'),true))}catch{}
      const parts=distribute(entries,b,total,!group&&val('multiOrder')==='small')
      area.replaceChildren()
      for(const part of parts){
        const e=entries.find(x=>x.id===part.id)!,max=progress(b,e).remaining
        const label=document.createElement('label'),title=document.createElement('span'),sub=document.createElement('small')
        title.textContent=e.title
        sub.textContent=dateLabel(e.date)+' · '+pesos(max)
        title.append(sub)
        const el=document.createElement('input')
        el.dataset.id=e.id;el.dataset.max=String(max)
        if(group){el.type='checkbox';el.checked=true}
        else{el.inputMode='decimal';el.value=keep?typed.get(e.id)??'0.00':(part.cents/100).toFixed(2)}
        label.append(title,el);area.append(label)
      }
      hint()
    }
    area.oninput=()=>{if(!group)input('multiOrder').value='manual';hint()}
    $('multiWho').onchange=draw
    if(!group){
      $('multiOrder').onchange=$('multiDate').onchange=draw
      $('multiAmount').oninput=()=>val('multiOrder')==='manual'?hint():draw()
    }
    draw()
  }
  $('multiStart').onclick=()=>open()
  $('combineStart').onclick=()=>open(true)
  return ()=>{
    const b=get(),area=$('bundles')
    area.replaceChildren()
    const ids=new Set(b.entries.flatMap(x=>x.loan?.bundle?[x.loan.bundle.id]:[]))
    for(const id of ids){
      const members=b.entries.filter(x=>x.loan?.bundle?.id===id),first=members[0]!
      const block=document.createElement('details'),summary=document.createElement('summary')
      block.className='loanBox'
      const active=members.filter(x=>progress(b,x).remaining)
      summary.textContent=first.loan!.bundle!.label+' · '+find(b,first.person!).name+' · '+(first.kind==='Gasto'?'Por cobrar ':'Por pagar ')+pesos(members.reduce((n,x)=>n+progress(b,x).remaining,0))
      block.append(summary)
      function action(label:string,fn:()=>void){
        const button=document.createElement('button')
        button.textContent=label;button.onclick=fn;block.append(button)
      }
      for(const e of members)action(e.title+' · '+dateLabel(e.date)+' · '+pesos(progress(b,e).remaining)+' ›',()=>show(e.id))
      if(active.length>1)action(first.kind==='Gasto'?'Cobrar al grupo':'Pagar al grupo',()=>open(false,id))
      action('Separar préstamos',()=>{if(get()===b&&confirm('¿Separar los préstamos y conservar todos los pagos?'))save(separate(b,id))})
      area.append(block)
    }
  }
}
