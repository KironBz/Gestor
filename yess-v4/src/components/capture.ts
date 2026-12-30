import {calculate} from '../core/calculator'
import {today,type Kind,kinds} from '../core/ledger'
import {shift} from '../core/budgets'
import {dateLabel,readPref,savePref} from './format'
import {$,input,pesos} from './ui'
import './capture.css'

const fields=['title','amount','account','to','category','date','entryTime','cardAction','person','note','purchaseMode','termMonths','termTotal','forSomeone','repayMode','repayCount','repayDate','opWeight','divide','repeatEntry']
const value=(id:string)=>input(id).value
const selected=(id:string)=>$<HTMLSelectElement>(id).selectedOptions[0]?.textContent||'Elegir'
const signal=(id:string,event='input')=>$(id).dispatchEvent(new Event(event,{bubbles:true}))
type Draft={kind:Kind,values:Record<string,string>,tags:string[],parts:string[][],step:number}
export function mountCapture(kind:()=>Kind,open:(k:Kind)=>void,scope:()=>string,getTags:()=>string[],restoreTags:(ids:string[])=>void,sync:()=>void,predicted:(field:'amount'|'category'|'account')=>boolean){
  const form=$<HTMLFormElement>('entry'),dialog=$<HTMLDialogElement>('editor'),recap=$('recap')
  const cash=input('amount'),bar=$('guideStep'),toggle=$('switchView'),resume=$<HTMLDialogElement>('resumeEntry')
  const pref='capture.'+(matchMedia('(max-width:760px), (pointer:coarse)').matches?'mobile':'desktop')
  const guided=()=>dialog.classList.contains('guided')
  let step=0,active=false,dirty=false,restoring=false,again=false
  const key=()=>'yess.v4.capture.'+scope()
  const splitInputs=()=>Array.from($('divisions').querySelectorAll('.portion'),row=>Array.from(row.querySelectorAll<HTMLInputElement>('input,select,.partCat')))
  function clear(){
    if(scope()!=='temporary.')try{localStorage.removeItem(key())}catch{}
  }
  function saveDraft(){
    if(!active||!dirty||restoring||!dialog.open||scope()==='temporary.')return
    const values:Record<string,string>={}
    for(const id of fields)values[id]=input(id).type==='checkbox'?(input(id).checked?'1':'0'):value(id)
    const parts=input('divide').checked?splitInputs().map(row=>row.map(f=>f.value)):[]
    try{localStorage.setItem(key(),JSON.stringify({kind:kind(),step,values,tags:getTags(),parts}))}
    catch{$('error').textContent='No se pudo guardar el borrador en este navegador.'}
  }
  function restore(d:Draft){
    restoring=true
    try{
      start(d.kind)
      for(const id of fields){
        const el=input(id),v=d.values[id]
        if(typeof v!=='string')continue
        if(el.type==='checkbox')el.checked=v==='1'
        else el.value=v
        if(['account','cardAction','person','purchaseMode','repayMode','forSomeone','divide'].includes(id))signal(id,'change')
        if(['amount','purchaseMode','date'].includes(id))signal(id)
      }
      if(input('divide').checked&&!$('splitArea').hidden){
        for(let i=2;i<d.parts.length;i++)$('addPart').click()
        splitInputs().forEach((row,i)=>row.forEach((el,j)=>{
          el.value=d.parts[i]?.[j]??''
          if(el.matches('select'))el.dispatchEvent(new Event('change'))
          if(el.matches('.partCat'))el.textContent=Array.from($<HTMLSelectElement>('category').options).find(o=>o.value===el.value)?.textContent||'Elegir'
        }))
        signal('divisions')
      }
      restoreTags(d.tags)
      sync()
      dirty=true
      view(guided()&&!input('divide').checked&&!input('forSomeone').checked,d.step)
    }finally{restoring=false}
  }
  function launch(){
    let d:Draft|undefined
    if(scope()!=='temporary.')try{d=JSON.parse(localStorage.getItem(key())||'null')}catch{}
    if(!d||!kinds.includes(d.kind)||!d.values)return start('Gasto')
    $('recoverEntry').onclick=()=>{resume.close();try{restore(d!)}catch{if(!dialog.open)start('Gasto');view(false);$('error').textContent='Revisa los campos del borrador. Algún dato cambió.'}}
    $('dropEntry').onclick=()=>{resume.close();clear();start('Gasto')}
    resume.showModal()
  }
  function reset(){
    active=dirty=again=false
    input('repeatEntry').checked=false
    input('entryTime').value=''
    $('repeatLine').hidden=toggle.hidden=true
    view(false)
  }
  function start(k:Kind){
    open(k)
    active=true
    $('repeatLine').hidden=toggle.hidden=false
    input('repeatEntry').checked=readPref('repeatEntry')==='yes'
    view(readPref(pref)!=='full',0)
  }
  function refresh(){
    let n=0
    try{n=calculate(cash.value)}catch{}
    $('result').textContent=cash.value&&/[+*/%×÷−-]/.test(cash.value)?(n?'= '+pesos(n):'…'):''
    if(!guided())return
    const transfer=kind()==='Transferencia',dest=transfer?'to':'category'
    const ready=!!(n&&value('account')&&value(dest)&&value('date'))
    const buttons:[string,string,number][]=[
      [kind(),value('title')||'Sin título',0],['Importe',n?pesos(n):'Por indicar',1],
      [transfer?'Origen':'Cuenta',selected('account'),2],[transfer?'Destino':'Categoría',selected(dest),3],
      ['Fecha',dateLabel(value('date'))+' '+value('entryTime'),4]]
    if(value('person')&&!$('who').hidden)buttons.push(['Persona',selected('person'),4])
    if(!$('purchase').hidden)buttons.push(['Tarjeta',value('purchaseMode')+($('drawLabel').hidden?'':' · Comisión $'+value('drawCost')),4])
    recap.replaceChildren()
    for(const [label,text,to] of buttons){
      const b=document.createElement('button'),t=document.createElement('small')
      b.type='button';t.textContent=label;b.append(t,text)
      b.onclick=()=>{if(to===4){view(false);input(label==='Fecha'?'date':label==='Persona'?'person':'purchaseMode').focus()}else go(to)}
      recap.append(b)
    }
    $('save').hidden=!ready&&step!==4
    $('again').hidden=step!==4
    $('backStep').hidden=step===0
    $('nextStep').hidden=step===4
    $('nextStep').textContent=step===0&&!value('title')?'Omitir título':step===2||step===3?'Usar selección':'Siguiente'
    bar.textContent=['1 de 4 · ¿Qué registras?','2 de 4 · Importe','3 de 4 · '+(transfer?'Origen':'Cuenta'),'4 de 4 · '+(transfer?'Destino':'Categoría'),'Revisa tu movimiento'][step]!
  }
  function view(on:boolean,index=0){
    dialog.classList.toggle('guided',on)
    toggle.textContent=on?'Vista completa':'Por pasos'
    recap.hidden=bar.hidden=!on
    $('backStep').hidden=$('nextStep').hidden=!on
    $('again').hidden=!active
    $('save').hidden=false
    form.querySelector('.fields')!.scrollTop=0
    if(on)go(index,false)
    else{delete dialog.dataset.step;refresh()}
  }
  function go(index:number,pick=true){
    step=index
    dialog.dataset.step=String(index)
    $('error').textContent=''
    refresh()
    form.querySelector('.fields')!.scrollTop=0
    if(index===0)input('title').focus()
    if(index===1){cash.focus();if(!cash.readOnly)cash.select()}
    if(index===2||index===3){
      const id=index===2?'account':kind()==='Transferencia'?'to':'category'
      $('pick-'+id).focus()
      if(pick)$('pick-'+id).click()
    }
    if(index===4)$('save').focus()
    saveDraft()
  }
  function normalize(){
    const n=calculate(cash.value)
    if(/[+*/%×÷−-]/.test(cash.value)){cash.value=(n/100).toFixed(2);signal('amount')}
  }
  function advance(){
    if(step===1)try{normalize()}catch(e){$('error').textContent=(e as Error).message;return}
    if(step===0&&predicted('amount')&&predicted('account')&&predicted('category'))return go(4)
    if(step===1&&predicted('account'))return go(predicted('category')?4:3)
    if(step<4)go(step+1)
    else form.requestSubmit($<HTMLButtonElement>('save'))
  }
  toggle.onclick=()=>{
    if(!guided()&&(input('divide').checked||input('forSomeone').checked)){$('error').textContent='Termina la compra especial en la vista completa.';return}
    view(!guided(),0)
    savePref(pref,guided()?'guide':'full')
  }
  $('backStep').onclick=()=>go(step-1,false)
  $('nextStep').onclick=advance
  $('again').onclick=()=>{again=true;try{form.requestSubmit($<HTMLButtonElement>('save'))}finally{again=false}}
  $('picker').addEventListener('selected',ev=>{
    if(!active||!guided()||!dialog.open)return
    const field=(ev as CustomEvent).detail
    if(field==='account')go(3)
    else if(field==='to'||field==='category')go(4)
  })
  dialog.addEventListener('cancel',ev=>{if(guided()){ev.preventDefault();view(false)}})
  let touch=0
  const handle=form.querySelector<HTMLElement>('.top')!
  handle.addEventListener('touchstart',e=>{touch=e.touches[0]!.clientY},{passive:true})
  handle.addEventListener('touchend',e=>{if(guided()&&e.changedTouches[0]!.clientY-touch>55)view(false)},{passive:true})
  form.addEventListener('keydown',e=>{
    if(e.key!=='Enter')return
    if(e.ctrlKey||e.metaKey){
      e.preventDefault()
      if(guided()&&!cash.value){go(1);return}
      form.requestSubmit($<HTMLButtonElement>('save'));return}
    if(guided()&&(e.target===cash||e.target===input('title'))){e.preventDefault();advance()}
  })
  for(const event of ['input','change','click'])form.addEventListener(event,e=>{
    if(!active)return
    if(event==='click'&&guided()&&(e.target as Element).closest('#types'))input('title').focus()
    if(event!=='click'||(e.target as Element).closest('#types,#advice,#divisions,#addPart'))dirty=true
    refresh();saveDraft()
  })
  window.addEventListener('pagehide',saveDraft)
  for(const id of ['divide','purchaseMode','forSomeone'])$(id).addEventListener('change',()=>{
    if(restoring)return
    try{normalize()}catch{/* Se permite completar el importe después. */}
  },true)
  input('repeatEntry').onchange=()=>savePref('repeatEntry',input('repeatEntry').checked?'yes':'no')
  for(const [id,offset] of [['dateToday',0],['dateYesterday',-1]] as const)$(id).onclick=()=>{
    input('date').value=shift(today(),offset);signal('date')
  }
  const math=$<HTMLDialogElement>('mathOptions')
  let original=0
  function preview(){
    const unit=Number(value('roundUnit'))
    for(const [key,label,round] of [['roundDown','Hacia abajo',Math.floor],['roundMoney','Más cercano',Math.round],['roundUp','Hacia arriba',Math.ceil]] as const){
      const n=round(original/unit)*unit
      input(key).disabled=n<=0||n>999999999999
      $(key).textContent=label+' · '+pesos(n)
      $(key).onclick=()=>use(n)
    }
    const count=Number(value('divisor')),valid=Number.isInteger(count)&&count>=2&&count<=999&&original>=count
    input('useShare').disabled=!valid
    const base=Math.floor(original/count),extra=original%count
    $('extraCent').hidden=!valid||!extra
    $('sharePreview').textContent=valid?pesos(original)+' = '+(count-extra)+' × '+pesos(base)+(extra?' + '+extra+' × '+pesos(base+1):''):'Revisa el número de personas.'
    $('useShare').textContent=valid?'Usar mi parte · '+pesos(base):'Usar mi parte'
    $('extraCent').textContent='Asumir 1 ¢ extra · '+pesos(base+1)
  }
  input('roundUnit').onchange=preview
  $('special').onclick=()=>{
    try{original=calculate(cash.value);preview();math.showModal()}catch(e){$('error').textContent=(e as Error).message}
  }
  input('divisor').oninput=preview
  function use(n:number){math.close();cash.value=(n/100).toFixed(2);signal('amount')}
  $('useShare').onclick=()=>use(Math.floor(original/Number(value('divisor'))))
  $('extraCent').onclick=()=>use(Math.ceil(original/Number(value('divisor'))))
  return {launch,reset,normalize,refresh,finish(){
    const more=active&&(again||input('repeatEntry').checked),date=value('date'),account=value('account'),repeat=input('repeatEntry').checked,k=kind()
    if(active)clear()
    active=dirty=false
    dialog.close()
    if(more){
      start(k)
      input('date').value=date
      if(repeat){input('account').value=account;signal('account','change');clear()}
      dirty=false
      refresh()
    }
  }}
}
