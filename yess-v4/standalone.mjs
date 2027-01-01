import {readFileSync as read,writeFileSync} from 'node:fs'
const text=p=>read(p,'utf8')
const png=name=>'data:image/png;base64,'+read('dist/'+name+'-192.png').toString('base64')
const html=text('dist/index.html')
  .replace(/<link rel="manifest"[^>]*>/,'')
  .replace('id="yessLogo"','id="yessLogo" data-walnut="'+png('nogal')+'" data-blue="'+png('zafiro')+'"')
  .replaceAll('/zafiro-192.png',png('zafiro'))
  .replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/,(_,path)=>'<style>'+text('dist/'+path)+'</style>')
  .replace(/<script type="module"[^>]*src="\/([^"]+)"[^>]*><\/script>/,(_,path)=>'<script type="module">'+text('dist/'+path).replaceAll('</script','<\\/script')+'</script>')
if(html.includes('/assets/'))throw Error('Quedan archivos externos.')
const standalone=html+'\n<!--\n'+text('node_modules/lucide/LICENSE')+'\n-->'
writeFileSync('dist/YESS-4-Beta1.25-16.9.1b.html',standalone)
