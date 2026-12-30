import {advice,applyAdvice,distribute} from '../core/roundAdvice'
import {amount,demo,today,type Book} from '../core/ledger'
import {createLoan,schedule} from '../core/loans'
import {envelopeView} from '../core/budgets'
import {total} from '../core/rounds'
import {$,input,pesos,safe} from '../components/ui'
import {label,type Form} from './repartition'
import './roundAdvice.css'

const raw=(n:number)=>(n/100).toFixed(2)
const row=(name:string,value:string)=>'<div class="loanLine"><span>'+safe(name)+'</span><strong>'+value+'</strong></div>'

// Escenario reproducible con el mismo cálculo que el libro, sin persistencia.
export function exampleAdvice(){
  const b=demo()
  b.items.push({id:'plata',type:'account',nature:'Crédito',name:'Plata',initial:0,emoji:'💳',color:'#406090',
    card:{limit:200000,cut:22,pay:10,since:'2026-10-01',issuer:'',network:'',digits:'',status:'Activa',minimums:{}}})
  b.entries=[{id:'demo-charge',date:'2026-12-15',kind:'Gasto',account:'plata',title:'Navidad',category:'Otro',note:'',cents:60000,
    terms:{from:'2026-12-15',count:6,fee:0}}]
  b.subscriptions=['Meli+ y Google IA','Crunchyroll'].map((name,i)=>({id:'demo-'+i,name,start:'2027-01-24',every:1,cents:i?4400:19800,
    benefits:[],skips:[],category:'Ocio',account:'mp'}))
  b.goals=[{id:'tablet',name:'Tablet',target:84000,due:'2027-06-30',priority:1,completed:false,active:true,archived:false}]
  const date='2026-12-15'
  return createLoan(b,{type:'Me prestaron',final:47400,plan:schedule(47400,3,date,'Mensual')},'mom',date,47400,'mp','Préstamo')
}

export function adviceForm(b:Book,m:string,form:Form,commit:(book:Book)=>void,example=false){
  const data=advice(b,m,example?'2026-12-29':today())
  const readOnly=!!data.locked||example||!data.lines.length
  const bags=envelopeView(b).bags
  const format=(s:string)=>safe(s).replace(/\$(\d+\.\d\d)/g,(_,value)=>pesos(Math.round(Number(value)*100)))
  const read=()=>data.lines.map((l,i)=>({...l,cents:amount(input('advAmt'+i).value,true)}))
  function calculate(){
    return distribute(amount(input('advBudget').value),read(),Number(input('advUnit').value))
  }
  form((example?'Demo · ':'Reparto · ')+label(m),
    '<div id="advicePanel">'+
    (example?'<p class="exampleNotice">Ejemplo ficticio de enero. Cambia los importes para probar. Nada se guarda.</p>':'')+
    (data.locked&&!example?'<p class="exampleNotice">'+safe(data.locked)+'</p>':'')+
    '<div id="advSummary" aria-live="polite"></div>'+
    '<div class="advInputs"><label>Por ronda · MXN<input inputmode="decimal" id="advBudget" value="'+raw(data.weekly)+'"></label>'+
    '<label>Redondear a<select id="advUnit"><option value="1">Centavos</option><option value="100">$1</option><option value="500">$5</option><option value="1000">$10</option></select></label></div>'+
    '<div class="advLimit">'+row('Comprometido en YESS',pesos(data.weighted)+' / '+pesos(data.limit))+
    '<small>Incluye pagos del mes y ponderaciones. El reparto usa las cuotas pendientes completas.</small></div>'+
    data.notes.map(s=>'<p class="help">'+safe(s)+'</p>').join('')+
    '<h4>Importes del mes</h4><small>Abre cada destino para ver el cálculo. Puedes ajustar el importe o dejarlo en cero para omitirlo.</small>'+
    data.lines.map((l,i)=>'<div class="advLine"><details><summary>'+safe(l.name)+'</summary>'+
      l.details.map(d=>'<small>'+format(d)+'</small>').join('')+'<small>Sugerido · '+pesos(l.cents)+(l.unit>1?' · redondeo mínimo '+pesos(l.unit):'')+'</small></details>'+
      '<input aria-label="Importe mensual de '+safe(l.name).replaceAll('"','&quot;')+'" inputmode="decimal" id="advAmt'+i+'" value="'+raw(l.cents)+'"></div>').join('')+
    (!data.lines.length?'<p class="help">Sin compromisos pendientes con fecha ni metas activas. Puedes crear una plantilla manual.</p>':'')+
    (bags.length?'<details class="advRef"><summary>Consultar saldos de sobres</summary><small>Si ya separaste dinero para un pago, ajusta su importe arriba. Estos saldos no se descuentan automáticamente.</small>'+bags.map(x=>row(x.name,pesos(x.held))).join('')+'</details>':'')+
    '<div id="advRounds"></div>'+
    '<p class="help">El reparto divide los importes entre cuatro rondas. Revisa las fechas si un pago vence antes de reunirlo. Aplicar solo prepara casillas vacías.</p>'+
    (data.prior.size?'<details class="advRef"><summary>Ver plantilla anterior</summary>'+[...data.prior].map(([name,n])=>row(name,pesos(n))).join('')+'</details>':'')+
    (data.existing&&!readOnly?'<label class="tick"><input type="checkbox" id="advReplace"> Sustituir la plantilla sin avances de este mes</label>':'')+
    '</div>',()=>{
      if(readOnly)return
      if(data.existing&&!input('advReplace').checked)throw Error('Confirma que quieres sustituir la plantilla de este mes.')
      commit(applyAdvice(b,m,amount(input('advBudget').value),read(),Number(input('advUnit').value)))
    })
  const save=$<HTMLButtonElement>('saveBudget')
  save.textContent=readOnly?'Cerrar':'Aplicar reparto'
  function preview(){
    const header=$('advSummary'),body=$('advRounds')
    $('budgetError').textContent=''
    try{
      const {rounds,free,extra,used}=calculate()
      const monthly=amount(input('advBudget').value)*4
      const missing=free<0
      save.disabled=!readOnly&&missing
      const amounts=used.map(n=>monthly/4-n)
      const low=Math.min(...amounts),high=Math.max(...amounts)
      const detail=missing?row('Faltan en el mes',pesos(-free)):row('Libre por ronda',pesos(low)+(high===low?'':' – '+pesos(high)))
      header.classList.toggle('short',missing)
      header.innerHTML=detail+'<small>'+pesos(monthly-free)+' asignados de '+pesos(monthly)+(missing?'':' · '+pesos(free)+' libres al mes')+(extra?' · '+pesos(extra)+' por redondeo':'')+'</small>'
      body.innerHTML='<h4>Vista previa</h4>'+rounds.map((r,i)=>'<details class="advRef" '+(i===0?'open':'')+'><summary>R'+(i+1)+' · '+(missing?'Asignado '+pesos(used[i]!):'Libre '+pesos(monthly/4-used[i]!))+'</summary>'+
        r.map(g=>row(g.name,pesos(g.target))).join('')+row('Total',pesos(total(r,'target')))+'</details>').join('')+
        (missing?'<p class="advWarning">Faltan '+pesos(-free)+'. Ajusta los importes antes de aplicar.</p>':'')
    }catch(e){
      save.disabled=!readOnly
      header.textContent=(e as Error).message
      body.replaceChildren()
    }
  }
  $('advicePanel').oninput=preview
  preview()
}
