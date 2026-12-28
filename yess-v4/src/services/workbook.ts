import type {Table} from '../core/exports'

// OOXML package with stored ZIP entries. No scripts, formulas or external links.
const encoder=new TextEncoder()
const crcTable=Array.from({length:256},(_,value)=>{
  for(let i=0;i<8;i++)value=value&1?0xedb88320^(value>>>1):value>>>1
  return value
})
function crc(bytes:Uint8Array){
  let value=0xffffffff
  for(const byte of bytes)value=crcTable[(value^byte)&255]!^(value>>>8)
  return (value^0xffffffff)>>>0
}
function zip(files:Record<string,string>){
  const body:Uint8Array[]=[],index:Uint8Array[]=[]
  let offset=0
  for(const [path,text] of Object.entries(files)){
    const name=encoder.encode(path),data=encoder.encode(text)
    const header=new Uint8Array(30),v=new DataView(header.buffer)
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(12,33,true)
    v.setUint32(14,crc(data),true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true)
    v.setUint16(26,name.length,true)
    body.push(header,name,data)
    const record=new Uint8Array(46),dir=new DataView(record.buffer)
    dir.setUint32(0,0x02014b50,true);dir.setUint16(4,20,true)
    record.set(header.subarray(4),6);dir.setUint32(42,offset,true)
    index.push(record,name)
    offset+=header.length+name.length+data.length
  }
  const size=index.reduce((s,v)=>s+v.length,0),count=index.length/2
  const buf=new Uint8Array(offset+size+22)
  let i=0
  for(const part of [...body,...index]){buf.set(part,i);i+=part.length}
  const end=new DataView(buf.buffer,i)
  end.setUint32(0,0x06054b50,true);end.setUint16(8,count,true);end.setUint16(10,count,true)
  end.setUint32(12,size,true);end.setUint32(16,offset,true)
  return buf
}
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const pkg='http://schemas.openxmlformats.org/package/2006'
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
function xml(s:string){
  return s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function sheet(table:Table){
  const end=String.fromCharCode(64+table.headers.length)+(table.rows.length+1)
  const columns=table.headers.map((name,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(i===0?16:name.includes('MXN')?20:29)+'" customWidth="1"/>').join('')
  const rows=[table.headers,...table.rows].map((row,i)=>{
    const cells=row.map((v,j)=>{
      const ref=String.fromCharCode(65+j)+(i+1)
      if(typeof v==='number')return '<c r="'+ref+'" s="2"><v>'+v+'</v></c>'
      return '<c r="'+ref+'" t="inlineStr" s="'+(i===0?1:0)+'"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>'
    }).join('')
    return '<row r="'+(i+1)+'">'+cells+'</row>'
  }).join('')
  return '<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+columns+'</cols><sheetData>'+rows+'</sheetData><autoFilter ref="A1:'+end+'"/></worksheet>'
}
export function workbook(tables:Table[]){
  const files:Record<string,string>={}
  const refs=(list:string[])=>'<Relationships xmlns="'+pkg+'/relationships">'+list.join('')+'</Relationships>'
  const link=(id:number,type:string,target:string)=>'<Relationship Id="r'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>'
  const part=(path:string,type:string)=>'<Override PartName="/xl/'+path+'.xml" ContentType="'+mime+type+'+xml"/>'
  const sheets=tables.map((t,i)=>'<sheet name="'+xml(t.title)+'" sheetId="'+(i+1)+'" r:id="r'+(i+1)+'"/>')
  files['[Content_Types].xml']='<Types xmlns="'+pkg+'/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+part('workbook','sheet.main')+part('styles','styles')+tables.map((_,i)=>part('worksheets/sheet'+(i+1),'worksheet')).join('')+'</Types>'
  files['_rels/.rels']=refs([link(1,'officeDocument','xl/workbook.xml')])
  files['xl/workbook.xml']='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sheets.join('')+'</sheets></workbook>'
  files['xl/_rels/workbook.xml.rels']=refs([...tables.map((_,i)=>link(i+1,'worksheet','worksheets/sheet'+(i+1)+'.xml')),link(0,'styles','styles.xml')])
  files['xl/styles.xml']='<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF206651"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  tables.forEach((t,i)=>files['xl/worksheets/sheet'+(i+1)+'.xml']=sheet(t))
  return zip(files)
}
