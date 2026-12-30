import {$,input,pesos,safe} from '../components/ui'
import {amount,demo,type Book} from '../core/ledger'
import {copyMonth,cycle,redistribute,saveCycle,total,type Goal} from '../core/rounds'

export type Form=(title:string,html:string,save:()=>void)=>void
export const label=(m:string)=>new Date(m+'-01T12:00:00').toLocaleDateString('es-MX',{month:'long',year:'numeric'})
export function januaryRounds(){
  const first:Goal[]=[
    {name:'Sobre 120',target:12000,saved:12000},
    {name:'Suscripciones',target:6050,saved:5000},
    {name:'Ahorro',target:3500,saved:4000},
    {name:'Gasto libre',target:3450,saved:0}
  ]
  return saveCycle(demo(),{month:'2027-01',rounds:Array.from({length:4},(_,i)=>first.map(g=>({...g,saved:i?0:g.saved})))})
}

export function distributeForm(b:Book,m:string,index:number,form:Form,commit:(b:Book)=>void){
  const rows=cycle(b,m)!.rounds[index]!
  const choices=rows.map((g,i)=>({g,i})),sources=choices.filter(x=>x.g.saved>0)
  form('Redistribuir · Ronda '+(index+1),
    '<label>Tomar de<select id="shareFrom"></select></label><label>Pasar a<select id="shareTo"></select></label>'+
    '<label>Importe · MXN<input id="shareAmount" inputmode="decimal" placeholder="0.00"></label>'+
    '<div id="roundSharePreview" aria-live="polite" class="loanBox"></div>'+
    '<small>Solo se ajustan las casillas de esta ronda. Tus cuentas y sobres conservan sus saldos.</small>',()=>{
      commit(redistribute(b,m,index,Number(from.value),Number(to.value),amount(input('shareAmount').value)))
    })
  const from=$<HTMLSelectElement>('shareFrom'),to=$<HTMLSelectElement>('shareTo')
  sources.forEach(({g,i})=>from.add(new Option(g.name+' · '+pesos(g.saved),String(i))))
  const extra=sources.find(x=>x.g.saved>x.g.target)
  if(extra)from.value=String(extra.i)
  function preview(){
    const box=$('roundSharePreview'),a=rows[Number(from.value)]!,z=rows[Number(to.value)]!
    const line=(g:Goal,n:number)=>'<div class="loanLine"><span>'+safe(g.name)+'</span><strong>'+pesos(g.saved)+' → '+pesos(n)+'</strong></div>'
    const value=input('shareAmount').value.trim()
    if(!value){box.textContent='Puedes mover hasta '+pesos(a.saved)+'.';return}
    try{
      const n=amount(value)
      if(n>a.saved){box.textContent='Solo hay '+pesos(a.saved)+' en '+a.name+'.';return}
      box.innerHTML=line(a,a.saved-n)+line(z,z.saved+n)+'<small>Reunido en la ronda · '+pesos(total(rows,'saved'))+'</small>'
    }catch{box.textContent='Escribe un importe positivo.'}
  }
  function targets(){
    to.replaceChildren()
    const list=choices.filter(x=>x.i!==Number(from.value))
    for(const {g,i} of list)to.add(new Option(g.name,String(i)))
    const need=list.find(x=>x.g.saved<x.g.target)
    if(need)to.value=String(need.i)
    preview()
  }
  from.onchange=targets
  to.onchange=input('shareAmount').oninput=preview
  targets()
}
export function copyForm(b:Book,m:string,form:Form,commit:(b:Book)=>void){
  const options=b.cycles!.filter(c=>c.month!==m).sort((a,z)=>z.month.localeCompare(a.month))
  form('Plantilla para '+label(m),'<label>Copiar las cuatro rondas de<select id="copySource"></select></label>'+
    '<div class="loanBox" id="copyPreview"></div><p class="help">Se sustituyen los destinos e importes de '+label(m)+'. Cada ronda comienza en cero. Se conservan los vínculos de suscripciones del mes de destino.</p>',
    ()=>commit(copyMonth(b,input('copySource').value,m)))
  const pick=$<HTMLSelectElement>('copySource')
  for(const c of options)pick.add(new Option(label(c.month),c.month))
  function preview(){
    const c=options[pick.selectedIndex]!
    $('copyPreview').innerHTML=c.rounds.map((r,i)=>'<details><summary>Ronda '+(i+1)+' · '+pesos(total(r,'target'))+'</summary>'+
      r.map(g=>'<div class="loanLine"><span>'+safe(g.name)+'</span><strong>'+pesos(g.target)+'</strong></div>').join('')+'</details>').join('')+
      '<hr><strong>Mes · '+pesos(total(c.rounds.flat(),'target'))+'</strong>'
  }
  pick.onchange=preview
  preview()
}
