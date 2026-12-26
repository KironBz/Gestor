import {readFileSync as read,writeFileSync} from 'node:fs'
const text=p=>read(p,'utf8')
const html=text('dist/index.html')
  .replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/,(_,path)=>'<style>'+text('dist/'+path)+'</style>')
  .replace(/<script type="module"[^>]*src="\/([^"]+)"[^>]*><\/script>/,(_,path)=>'<script type="module">'+text('dist/'+path).replaceAll('</script','<\\/script')+'</script>')
if(html.includes('/assets/'))throw Error('Quedan archivos externos.')
writeFileSync('dist/YESS-4-Alpha1.html',html+'\n<!--\n'+text('node_modules/lucide/LICENSE')+'\n-->')
