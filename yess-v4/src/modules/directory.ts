import {confirmCustody} from '../components/custody'
import {ordered,archiveItem} from '../core/catalog'
import {personSheet,showMerge} from './catalog'
import {fillCard,readCard} from './cards'
import {movement} from '../components/movement'
import {$,input,pesos,safe} from '../components/ui'
import {today,splitOpening,balances,find,own,enabled,path,nature,amount,type Item,type Entity,type Book,type Entry} from '../core/ledger'
import './directory.css'

export function options(book:Book,list:Item[],select:string,id?:string){
  const el=$<HTMLSelectElement>(select)
  const previous=id??el.value
  el.replaceChildren(...ordered(book,list).map(a=>new Option(a.emoji+' '+path(book,a),a.id)))
  if(list.some(a=>a.id===previous))el.value=previous
}
const label={account:'Cuenta',category:'Categoría',person:'Persona'}
const natureLabel=(a?:Item)=>a?.nature==='Monedero'?'Transporte':a?.nature
const badge=(a:Item)=>'<span class="badge" style="--tint:'+a.color+'">'+safe(a.emoji)+'</span>'
const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const modal=$<HTMLDialogElement>('itemModal')
const blank=(id:string,name:string)=>$<HTMLSelectElement>(id).add(new Option(name,''),0)
export function directory(get:()=>Book,commit:(b:Book)=>void,refresh:()=>void,notify:(s:string)=>void,openEntry:(e:Entry)=>void,showCard:(id:string)=>void){
  let tab=0, full=false, current:Item|undefined, parent:Item|undefined
  let type:Entity='account'
  const actions:(()=>void)[]=[]
  const button=(text:string,fn:()=>void,css='')=>'<button class="'+css+'" data-act="'+(actions.push(fn)-1)+'">'+text+'</button>'
  document.addEventListener('click',e=>{
    const btn=(e.target as Element).closest<HTMLButtonElement>('[data-act]')
    if(btn)actions[Number(btn.dataset.act)]?.()
  })
  const nav=Array.from($('nav').querySelectorAll('button'))
  function go(i:number){
    tab=i
    type=i===2?'category':i===3?'person':'account'
    nav.forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)))
    $('directoryBody').replaceChildren()
    $('directory').hidden=!i
    $('home').hidden=!!i
    if(i)nav[0]!.parentElement!.dispatchEvent(new Event('directory'))
    $('pageTitle').textContent=nav[i]!.textContent
    $('addItem').textContent='+ '+label[type]
    input('search').value=''
    input('showState').value='Activos'
    refresh()
    window.scrollTo(0,0)
  }
  nav.forEach((btn,i)=>btn.onclick=()=>go(i))
  nav[0]!.setAttribute('aria-pressed','true')
  $('manage').onclick=()=>go(1)
  $('view').onclick=()=>{full=!full;refresh()}
  $('search').oninput=refresh
  $('showState').onchange=refresh
  $('catalogOrder').onchange=()=>{
    const b=get()
    try{commit({...b,catalogOrder:input('catalogOrder').value as Book['catalogOrder'],revision:b.revision+1})}
    catch(err){notify((err as Error).message);refresh()}
  }
  $('addItem').onclick=()=>edit()
  modal.addEventListener('close',()=>{type=tab===2?'category':tab===3?'person':'account';refresh()})
  $('nature').replaceChildren(...nature.map(s=>new Option(s,s)))
  function depend(){
    const credit=type==='account'&&input('nature').value==='Crédito'
    $('cardFields').hidden=!credit
    $('cardFields').querySelectorAll('input,select').forEach(x=>{(x as HTMLInputElement).disabled=!credit})
    input('owner').closest('label')!.hidden=credit
    $('personalFields').hidden=!!input('owner').value || input('nature').value==='Crédito'
    $('hideRow').hidden=!!parent
    $('splitRow').hidden=!parent||!!current||input('nature').value==='Crédito'||!parent.initial||parent.initial<=0
    $('linkEnv').hidden=!input('reserved').checked
    $('openingHint').textContent=input('nature').value==='Crédito'?'Registra el saldo adeudado con signo negativo. El límite de crédito no es saldo.':'Solo el saldo de esta parte. Para separar dinero ya registrado, inicia en cero y usa Transferir.'
    if(!$('splitRow').hidden && input('split').checked)
      $('openingHint').textContent='Se resta del saldo directo de '+parent!.name+'. El total de la cuenta se conserva.'
  }
  for(const k of ['reserved','owner','nature','split'])$(k).onchange=depend
  $('editCard').onclick=()=>{
    const a=find(get(),input('cardSelect').value)
    type='account'
    edit(a)
    $('itemCaption').textContent='Editar tarjeta'
  }
  $('removeCard').onclick=()=>{
    const b=get(),a=find(b,input('cardSelect').value)
    const notice=$('cardNotice')
    try{
      if(balances(b).balance[a.id]!==0)throw Error('La tarjeta tiene saldo. Liquídalo o corrige la apertura antes de retirarla.')
      if(b.subscriptions?.some(s=>s.account===a.id&&s.state!=='Cancelada'&&s.state!=='Finalizada'&&(!s.end||s.end>=today().slice(0,7))))throw Error('Cambia primero las suscripciones vigentes que usan esta tarjeta.')
      const linked=b.entries.some(e=>e.account===a.id||e.to===a.id)||b.checks?.some(c=>c.account===a.id)||
        b.templates?.some(t=>t.account===a.id||t.to===a.id)||b.subscriptions?.some(s=>s.account===a.id)||
        b.items.some(x=>x.parent===a.id)||Object.keys(a.card!.minimums).length>0||Object.keys(a.card!.confirmed??{}).length>0
      if(linked){
        if(!confirm('«'+a.name+'» tiene registros vinculados. ¿Archivar la tarjeta y conservar su historial?'))return
        commit(archiveItem(b,a))
      }else{
        if(!confirm('¿Eliminar la tarjeta «'+a.name+'» de tus cuentas?'))return
        commit({...b,revision:b.revision+1,items:b.items.filter(x=>x.id!==a.id)})
      }
      notice.textContent=linked?'Tarjeta archivada. Puedes restaurarla desde Cuentas.':'Tarjeta eliminada.'
    }catch(e){notice.textContent=(e as Error).message}
  }
  $('addCard').onclick=()=>edit(undefined,undefined,true)
  function edit(a?:Item,p?:Item,newCard=false){
    if(newCard)type='account'
    const b=get()
    current=a
    parent=p??(a?.parent?find(b,a.parent):undefined)
    $('itemCaption').textContent=newCard?'Nueva tarjeta':(a?'Editar ':'Nueva ')+(parent?'sub'+label[type].toLowerCase()+' · '+parent.name:label[type].toLowerCase())
    $('itemError').textContent=''
    $('archive').hidden=!a
    $('archive').textContent=a?.archived?'Restaurar':'Archivar'
    input('itemName').value=a?.name??''
    input('emoji').value=a?.emoji??parent?.emoji??(type==='person'?'🙂':type==='account'?'💳':'🏷️')
    input('color').value=a?.color??parent?.color??'#699bf6'
    $('bankFields').hidden=type!=='account'
    $('personFields').hidden=type!=='person'
    $('scopeField').hidden=type!=='category'
    input('favorite').checked=!!a?.favorite
    input('itemDescription').value=a?.description??''
    $('descriptionLabel').hidden=type==='person'
    input('relation').value=a?.relation??''
    input('hideHistory').checked=false
    $('archiveChoice').hidden=true
    modal.querySelector<HTMLElement>('.fields')!.hidden=false
    $('saveItem').hidden=false
    input('personWeight').value=a?.weight===undefined?'':String(a.weight)
    input('personWeight').disabled=type!=='person'

    input('role').value=a?.role??'Ambos'
    input('scope').value=a?.scope??parent?.scope??'Ambos'
    input('nature').value=newCard?'Crédito':natureLabel(a)??natureLabel(parent)??'Débito'
    fillCard(a?.card)
    input('opening').value=String((a?.initial??0)/100)
    const linked=!!a && (b.entries.some(e=>e.account===a.id||e.to===a.id)||b.items.some(i=>i.parent===a.id))
    input('opening').disabled=type!=='account'||linked
    options(b,b.items.filter(i=>i.type==='person'&&!i.archived),'owner')
    blank('owner','Yo')
    input('owner').value=a?.owner??''
    input('owner').disabled=linked
    input('nature').disabled=(linked&&a?.nature==='Crédito')||!!a?.card||newCard
    for(const opt of $<HTMLSelectElement>('nature').options)opt.disabled=!!(linked&&a?.nature!=='Crédito'&&opt.value==='Crédito')
    input('primary').checked=a?.id===b.primary
    input('primary').disabled=a?.id===b.primary
    input('split').checked=true
    input('hide').checked=!!a?.hidden
    input('reserved').checked=a?.reserved??false
    input('envelope').value=a?.envelope??''
    $('envelopes').replaceChildren(...Array.from(new Set(b.items.map(x=>x.envelope).filter(Boolean))).map(x=>new Option(x,x)))
    depend()
    modal.showModal()
    modal.querySelector('.fields')!.scrollTop=0
  }
  function save(){
    const b=get()
    try{
      const item:Item={
        id:current?.id??crypto.randomUUID(),type,parent:parent?.id,archived:current?.archived,
        name:input('itemName').value.trim(),emoji:input('emoji').value.trim(),color:input('color').value}
      item.favorite=input('favorite').checked
      item.hideHistory=current?.hideHistory
      item.archivedBy=current?.archivedBy
      if(type!=='person')item.description=input('itemDescription').value.trim()
      if(type==='account'){
        item.hidden=!parent&&input('hide').checked
        item.nature=input('nature').value
        item.initial=amount(input('opening').value,true)
        item.owner=item.nature==='Crédito'?undefined:input('owner').value||undefined
        if(item.nature==='Crédito')item.card=readCard(current?.card)
        item.reserved=own(item)&&input('reserved').checked
        if(item.reserved)item.envelope=input('envelope').value.trim()
      }else if(type==='person'){
        item.role=input('role').value
        if(input('personWeight').value!=='')item.weight=Number(input('personWeight').value)
        item.alias=current?.alias
        item.relation=input('relation').value.trim()
      }else item.scope=input('scope').value
      const base=type==='account' && !current && !$('splitRow').hidden && input('split').checked && item.initial ? splitOpening(b,item) : b.items
      const items=current?b.items.map(x=>x.id===item.id?item:x):[...base,item]
      const primary=type==='account'&&own(item)&&input('primary').checked?item.id:b.primary
      if(current?.card&&item.card&&(current.card.cut!==item.card.cut||current.card.pay!==item.card.pay)&&
        (Object.keys(current.card.minimums).length||b.entries.some(e=>e.account===item.id||e.to===item.id))){
        if(!confirm('Cambiar las fechas recalcula los cortes y vencimientos históricos de esta tarjeta. Las cuotas pactadas con personas conservarán sus fechas. ¿Continuar?'))return
      }
      const next={...b,items,primary,revision:b.revision+1}
      if(item.owner&&!confirmCustody(b,next))return
      commit(next)
      modal.close()
      if(item.card&&$<HTMLDialogElement>('cards').open)showCard(item.id)
      notify('Cambios guardados')
    }catch(e){$('itemError').textContent=e instanceof Error?e.message:'No se pudo guardar.'}
  }
  $('itemForm').onsubmit=e=>{e.preventDefault();if($('archiveChoice').hidden)save()}
  $('archive').onclick=()=>{
    if(!current)return
    if(!current.archived&&$('archiveChoice').hidden){
      $('archiveChoice').hidden=false
      modal.querySelector<HTMLElement>('.fields')!.hidden=true
      $('saveItem').hidden=true
      $('archive').textContent='Confirmar archivo'
      $('itemCaption').textContent='Archivar · '+current.name
      $('itemError').textContent=''
      return
    }
    try{
      if(!current.archived&&current.card&&get().subscriptions?.some(s=>s.account===current!.id&&s.state!=='Cancelada'&&s.state!=='Finalizada'&&(!s.end||s.end>=today().slice(0,7))))
        throw Error('Cambia primero las suscripciones vigentes que usan esta tarjeta.')
      commit(archiveItem(get(),current,input('hideHistory').checked))
      modal.close()
      notify(current.archived?'Restaurado':'Archivado')
    }catch(err){$('itemError').textContent=(err as Error).message}
  }
  function matches(a:Item,b:Book){
    return b.entries.filter(e=>a.type==='account'?e.account===a.id||e.to===a.id:a.type==='category'?(e.parts?e.parts.some(p=>p.category===a.id):e.category===a.id):
      e.parts?.some(p=>p.person===a.id)||
      !e.loan?.opening?.purchase&&e.person===a.id || (!!e.account&&find(b,e.account).owner===a.id) || (e.to&&find(b,e.to).owner===a.id))
  }
  function history(a:Item){
    const b=get()
    $('historyName').textContent=path(b,a)
    const entries=matches(a,b).sort((x,y)=>y.date.localeCompare(x.date))
    const count=entries.reduce((v,e)=>v+(e.parts?-e.parts.reduce((n,p)=>n+(!p.person&&p.category===a.id?p.cents:0),0):e.claim?0:e.kind==='Ingreso'?e.cents:e.kind==='Gasto'?-e.cents:0),0)
    $('historyBody').innerHTML=(a.type==='person'?personSheet(b,a):'')+(a.type==='category'?'<p>Neto de la categoría · '+pesos(count)+'</p>':'')+(a.type==='account'?'<p>Saldo inicial · '+pesos(a.initial!)+'</p>':'')+
      (entries.map(e=>movement(b,e)).join('')||'<p>Sin movimientos vinculados.</p>')
    $('historyBody').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{
      $<HTMLDialogElement>('history').close()
      openEntry(entries[i]!)
    })
    $<HTMLDialogElement>('history').showModal()
    $('historyBody').scrollTop=0
  }
  function reorder(a:Item,peers:Item[],step:number){
    const b=get(),other=peers[peers.indexOf(a)+step]
    if(!other)return
    const items=b.items.map(x=>x===a?other:x===other?a:x)
    try{commit({...b,items,revision:b.revision+1})}catch{notify('Recarga para actualizar la lista.')}
  }
  function draw(){
    const expanded=new Set(Array.from($('directoryBody').querySelectorAll<HTMLDetailsElement>('details[open][data-group]')).map(x=>x.dataset.group))
    actions.length=0
    const b=get()
    const {balance,sum,total,available}=balances(b)
    const visible=(a:Item)=>own(a)&&(full||!a.reserved)
    $('total').textContent=pesos(full?total:available)
    $('view').textContent=(full?'Total propio':'Disponible')+' · MXN ⇄'
    const acc=b.items.filter(x=>x.type==='account'&&enabled(b,x))
    const children=(a:Item)=>acc.filter(c=>c.parent===a.id)
    const wallet=(a:Item)=>[a,...children(a)]
    const cash=(n:number)=>'<strong class="'+(n<0?'negative':'')+'">'+pesos(n)+'</strong>'
    const line=(a:Item,name:string,detail:string,value:string)=>badge(a)+'<span class="identity">'+safe(name)+(a.favorite?' ⭐':'')+(a.id===b.primary?' ★':'')+'<em>'+safe(detail)+'</em></span>'+value
    const row=(a:Item,name:string,detail:string,value:string)=>'<div class="ledgerRow">'+line(a,name,detail,value)+'</div>'
    $('hiddenInfo').hidden=!acc.some(a=>a.hidden&&own(a))
    const parents=acc.filter(a=>!a.parent&&!a.hidden&&wallet(a).some(own))
    $('accounts').innerHTML=parents.map(a=>{
      const personal=wallet(a).filter(own)
      return '<details class="group"><summary>'+line(a,a.name,personal.length>1?(personal.length-1)+' apartados':natureLabel(a)!,cash(sum(personal.filter(visible))))+'</summary>'+
        personal.map(x=>row(x,x===a?'Saldo directo':x.name,x.reserved?'Reservado':'Disponible',cash(balance[x.id]!))).join('')+
        button('Gestionar cuentas',()=>go(1),'subAction')+'</details>'
    }).join('')
    if(!tab)return
    const q=norm(input('search').value), archive=input('showState').value==='Archivados'
    const manual=b.catalogOrder==='manual'&&!archive
    input('catalogOrder').value=b.catalogOrder??'smart'
    $('orderHint').hidden=!manual
    const all=ordered(b,b.items.filter(x=>x.type===type && !!x.archived===archive))
    const drags:{item:Item,peers:Item[]}[]=[]
    const hit=(a:Item)=>norm(path(b,a)+' '+(a.alias??'')+' '+(a.description??a.relation??'')+' '+(a.envelope??'')).includes(q)
    const drag=(item:Item,peers:Item[])=>manual?'draggable="true" data-drag="'+(drags.push({item,peers})-1)+'"':''
    function card(a:Item,peers:Item[],child=false){
      const title=a.parent&&!child?path(b,a):type==='account'&&!a.parent&&own(a)&&children(a).some(own)?'Saldo directo':a.name
      const count=matches(a,b).length
      const info=a.type==='person'?[a.relation,a.role==='Ambos'?'Acreedor y deudor':a.role].filter(Boolean).join(' · '):a.type==='category'?a.scope!:
        [natureLabel(a),a.hidden?'Oculta en inicio':'',a.reserved?'Reservado':'',a.envelope].filter(Boolean).join(' · ')
      const value=type==='account'?cash(balance[a.id]!):''
      const index=peers.indexOf(a)
      return '<details class="item '+(child?'child':'')+'" '+drag(a,peers)+'><summary class="ledgerRow">'+line(a,title,[info,a.description,a.hideHistory?'Actividad oculta':''].filter(Boolean).join(' · '),value||String(count)+' mov.')+'</summary><div class="ops">'+
        (a.card&&!archive?button('Ver tarjeta',()=>showCard(a.id)):'')+
        button(archive?'Gestionar':'Editar',()=>edit(a))+button((a.type==='person'?'Ficha · ':'')+'Historial ('+count+')',()=>history(a))+
        (!archive&&!a.card&&all.some(x=>x!==a&&x.parent===a.parent&&!x.card)?button('Fusionar',()=>showMerge(b,a,commit,notify)):'')+
        (manual&&index>0?button('↑ Subir',()=>reorder(a,peers,-1)):'')+(manual&&index+1<peers.length?button('↓ Bajar',()=>reorder(a,peers,1)):'')+'</div></details>'
    }
    const section=(name:string,body:string)=>body?'<h3>'+name+'</h3><div class="panel">'+body+'</div>':''
    let html=''
    if(archive||type==='person')html=section(archive?'Archivados':'Directorio',all.filter(hit).map(a=>card(a,all)).join(''))
    else{
      const groups=all.filter(a=>!a.parent&&(type!=='account'||own(a)))
      for(const a of groups){
        const subs=all.filter(c=>c.parent===a.id&&(type!=='account'||own(c)))
        if(!hit(a)&&!subs.some(hit))continue
        const amountText=type==='account'?cash(sum([a,...subs])):''
        const subTitle=type==='account'?'subcuenta':'subcategoría'
        html+='<details class="group panel" data-group="'+b.items.indexOf(a)+'" '+(q||expanded.has(String(b.items.indexOf(a)))?'open':'')+'><summary '+drag(a,groups)+'>'+line(a,a.name,subs.length+' '+subTitle+(subs.length===1?'':'s'),amountText)+'</summary>'+
          card(a,groups)+subs.map(x=>card(x,subs,true)).join('')+
          button('+ Añadir '+subTitle,()=>edit(undefined,a),'subAction')+
          (type==='account'?'<details class="reconcile"><summary>Conciliar saldo completo</summary><p>Incluye resguardos en esta ubicación · '+pesos(sum(wallet(a).filter(x=>x.nature!=='Crédito')))+'</p></details>':'')+'</details>'
      }
      if(type==='account'){
        const credit=all.filter(a=>!a.owner&&a.nature==='Crédito')
        html+=section('Crédito · separado',credit.filter(hit).map(a=>card(a,credit)).join(''))
        const held=all.filter(a=>a.owner)
        const persons=ordered(b,b.items.filter(a=>a.type==='person' && held.some(x=>x.owner===a.id&&hit(x))))
        if(persons.length)html+='<details class="group panel" data-group="'+'held'+'" '+(q||expanded.has(String('held'))?'open':'')+'><summary>Resguardos · dinero ajeno</summary>'+persons.map(p=>{
          const list=held.filter(a=>a.owner===p.id)
          return row(p,p.name,'Total en resguardo',cash(sum(list)))+list.map(a=>card(a,list)).join('')
        }).join('')+'</details>'
        const bags=Array.from(new Set(all.map(a=>a.envelope).filter((s):s is string=>!!s)))
        html+=section('Sobres compartidos',bags.filter(s=>norm(s).includes(q)).map(s=>{
          const list=all.filter(a=>a.envelope===s)
          return '<details class="group"><summary>'+safe(s)+cash(sum(list))+'</summary>'+list.map(a=>row(a,path(b,a),'',cash(balance[a.id]!))).join('')+'</details>'
        }).join(''))
      }
    }
    $('directoryBody').innerHTML=(type==='account'&&!archive?'<p class="help">Aquí ves el total propio de cada grupo. Abre una cuenta para editar sus apartados o conciliar el saldo.</p>':'')+(html||'<p class="empty">Sin resultados.</p>')
    let dragged:typeof drags[number]|undefined
    $('directoryBody').querySelectorAll<HTMLElement>('[data-drag]').forEach(el=>{
      const d=drags[Number(el.dataset.drag)]!
      el.ondragstart=ev=>{dragged=d;ev.dataTransfer?.setData('text/plain',d.item.name)}
      el.ondragend=()=>{dragged=undefined}
      el.ondragover=ev=>{if(dragged?.peers===d.peers)ev.preventDefault()}
      el.ondrop=ev=>{
        ev.preventDefault()
        if(!dragged||dragged.peers!==d.peers||dragged===d)return
        const sorted=[...d.peers]
        sorted.splice(sorted.indexOf(dragged.item),1)
        sorted.splice(d.peers.indexOf(d.item),0,dragged.item)
        let i=0
        try{commit({...b,items:b.items.map(x=>d.peers.includes(x)?sorted[i++]!:x),revision:b.revision+1})}
        catch(err){notify((err as Error).message)}
      }
    })
  }
  return draw
}
