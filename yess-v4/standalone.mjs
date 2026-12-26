import {readFileSync as read,writeFileSync} from 'node:fs'
const text=p=>read(p,'utf8')
const html=text('dist/index.html')
  .replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/,(_,path)=>'<style>'+text('dist/'+path)+'</style>')
  .replace(/<script type="module"[^>]*src="\/([^"]+)"[^>]*><\/script>/,(_,path)=>'<script type="module">'+text('dist/'+path).replaceAll('</script','<\\/script')+'</script>')
if(html.includes('/assets/'))throw Error('Quedan archivos externos.')
const standalone=html+'\n<!--\n'+text('node_modules/lucide/LICENSE')+'\n-->'
writeFileSync('dist/YESS-4-Alpha2.html',standalone)
writeFileSync('dist/YESS-Cuentas.html',standalone.replace('<body>', '<body data-funds-example>'))
