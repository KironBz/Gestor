import {readFileSync,writeFileSync,readdirSync,copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
copyFileSync('node_modules/lucide/LICENSE','dist/lucide-license.txt')
const files=['/index.html','/manifest.webmanifest','/zafiro-512.png','/zafiro-192.png','/nogal-192.png',
  ...readdirSync('dist/assets').sort().map(name=>'/assets/'+name)]
const hash=createHash('sha256')
for(const file of files)hash.update(file).update(readFileSync('dist'+file))
const worker=readFileSync('worker.js','utf8')
const cache='yess-v4-'+hash.update(worker).digest('hex').slice(0,20)
writeFileSync('dist/service-worker.js','const version='+JSON.stringify(cache)+',files='+JSON.stringify(files)+'\n'+worker)
