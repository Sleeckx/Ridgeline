import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,readdirSync as ls,statSync as stat} from 'node:fs'
const version=read('release.txt','utf8').trim().split(' ')[0]
const define={__VERSION__:JSON.stringify(version)}
const options={bundle:true,format:'esm',target:'chrome130',minify:true,legalComments:'none',define}
await build({...options,entryPoints:['src/game.js'],outfile:'dist/game.js'})
const list=ls('dist',{recursive:true}).filter(x=>stat('dist/'+x).isFile()&&!['sw.js','version.json','credits.txt'].includes(x)).sort()
write('dist/version.json',JSON.stringify({version})+'\n')
await build({...options,entryPoints:['src/sw.js'],outfile:'dist/sw.js',define:{...define,__FILES__:JSON.stringify(list)}})
console.log(version,list.length+' cached assets',Math.round(list.reduce((t,x)=>t+stat('dist/'+x).size,0)/1024)+' KiB')
