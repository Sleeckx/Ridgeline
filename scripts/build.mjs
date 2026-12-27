import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,readdirSync as ls,statSync as stat,unlinkSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const [version,...notes]=read('release.txt','utf8').trim().split(' ')
const define={__VERSION__:JSON.stringify(version)}
const options={bundle:true,format:'esm',target:'chrome130',minify:true,legalComments:'none',define}
const digest=buf=>createHash('sha256').update(buf).digest('hex').slice(0,16)
mkdirSync('dist/app',{recursive:true})
// The raster ABI moves with the JS renderer. Keep both in the same immutable
// download so an older browser or intermediary cache cannot mix versions.
const bytes=read('dist/raster.wasm')
const {instance}=await WebAssembly.instantiate(bytes)
for(const name of ['instances','terrain','clouds','tileDepth','sky','particles']){
  if(typeof instance.exports[name]!=='function')throw Error('Missing raster export '+name)
}
const [js]=(await build({...options,define:{...define,__RASTER__:JSON.stringify(bytes.toString('base64'))},
  entryPoints:['src/bootstrap.js'],write:false})).outputFiles
const css=read('src/style.css','utf8').replaceAll('url(assets/','url(../assets/')
const entry='game-'+digest(js.contents)+'.js',style='style-'+digest(css)+'.css'
for(const item of ls('dist/app'))if(/^(game|style)-[0-9a-f]{16}\.(js|css)$/.test(item)&&![entry,style].includes(item))unlinkSync('dist/app/'+item)
write('dist/app/'+entry,js.contents)
write('dist/app/'+style,css)
const html=read('src/index.html','utf8').replace('./game.js','./app/'+entry).replace('./style.css','./app/'+style).replace('<head>','<head>\n<meta name="release" content="'+version+'">')
write('dist/index.html',html)
const list=ls('dist',{recursive:true}).filter(x=>stat('dist/'+x).isFile()&&!['sw.js','version.json','credits.txt','raster.wasm'].includes(x)).sort()
const files=Object.fromEntries(list.map(path=>[path,digest(read('dist/'+path))]))
write('dist/version.json',JSON.stringify({version,notes:notes.join(' ')})+'\n')
await build({...options,entryPoints:['src/sw.js'],outfile:'dist/sw.js',define:{...define,__FILES__:JSON.stringify(files)}})
console.log(version,list.length+' cached assets',Math.round(list.reduce((t,x)=>t+stat('dist/'+x).size,0)/1024)+' KiB')
