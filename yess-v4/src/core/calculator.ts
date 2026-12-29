// Importes en centavos. La división conserva la fracción hasta el redondeo final.
type Ratio={n:bigint,d:bigint}
const times=(a:Ratio,b:Ratio)=>({n:a.n*b.n,d:a.d*b.d})
export function calculate(expression:string){
  const s=expression.replaceAll(',','.').replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-').trim()
  if(!s||s.length>80)throw Error('Escribe un importe.')
  let pos=0
  function term(){
    let result:Ratio={n:1n,d:1n},percent=false,divide=false,count=0
    for(;;){
      const token=/^\s*(\d{1,10})(?:\.(\d{1,2}))?\s*(%?)\s*/.exec(s.slice(pos))
      if(!token)throw Error('Completa la operación con hasta dos decimales por importe.')
      pos+=token[0].length
      percent=!!token[3]
      const n=BigInt(token[1]!+(token[2]??'').padEnd(2,'0')),d=percent?10000n:100n
      if(divide&&!n)throw Error('No puedes dividir entre cero.')
      result=times(result,divide?{n:d,d:n}:{n,d})
      count++
      if(s[pos]!=='*'&&s[pos]!=='/')break
      divide=s[pos++]==='/'
    }
    return {result,relative:percent&&count===1}
  }
  let total=term().result
  while(pos<s.length){
    const sign=s[pos++]
    if(sign!=='+'&&sign!=='-')throw Error('Revisa la operación.')
    const {result,relative}=term(),part=relative?times(total,result):result
    total={n:total.n*part.d+(sign==='+'?1n:-1n)*part.n*total.d,d:total.d*part.d}
  }
  const cents=(total.n*200n+total.d)/(2n*total.d)
  if(cents<=0n||cents>999999999999n)throw Error('Usa un importe positivo de hasta 10 dígitos.')
  return Number(cents)
}
