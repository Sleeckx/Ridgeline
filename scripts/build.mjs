import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,readdirSync as ls,statSync as stat,unlinkSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {tracks} from '../src/tracks.js'
const [version,...notes]=read('release.txt','utf8').trim().split(' ')
const define={__VERSION__:JSON.stringify(version)}
const options={bundle:true,format:'esm',target:'chrome130',minify:true,legalComments:'none',define}
const digest=buf=>createHash('sha256').update(buf).digest('hex').slice(0,16)
mkdirSync('dist/app',{recursive:true})
// The raster ABI travels in the same immutable module as the JS renderer.
// Split off the shared Three.js engine so both entry points stay small and
// an update to game code can reuse the previous engine download offline.
async function raster(path,extra=[]){
  const bytes=read(path)
  const {instance}=await WebAssembly.instantiate(bytes)
  for(const name of ['instances','terrain','clouds','tileDepth','sky','particles',...extra]){
    if(typeof instance.exports[name]!=='function')throw Error(path+' missing raster export '+name)
  }
  return JSON.stringify(bytes.toString('base64'))
}
const result=await build({...options,define:{...define,__RASTER__:await raster('dist/raster.wasm',['trail']),
    __COASTAL__:await raster('engine/coastal.wasm')},
  entryPoints:['src/game.js','src/render-worker.js','src/runtime/atmosphere.js'],metafile:true,
  entryNames:'[name]-[hash]',chunkNames:'module-[hash]',splitting:true,outdir:'dist/app',write:false})
// Keep the launch screen self-contained even if a game dependency is missing.
const menu=tracks.map(({id,name,region,descent,survey})=>({id,name,region,descent,survey:{length:survey?.length??2400}}))
const shell=await build({...options,define:{__TRACK_MENU__:JSON.stringify(menu)},entryPoints:['src/bootstrap.js'],
  entryNames:'[name]-[hash]',outdir:'dist/app',write:false})
const boot=shell.outputFiles[0].text
if(!boot||/<\/script/i.test(boot))throw Error('Missing or invalid launch script')
const modules=new Map(result.outputFiles.map(f=>[f.path.split('/').at(-1),f.contents]))
const entry=name=>'./app/'+[...modules.keys()].find(item=>item.startsWith(name+'-'))
const startup=new Set()
function include(path){
  if(startup.has(path))return
  startup.add(path)
  for(const item of result.metafile.outputs[path].imports)if(item.kind==='import-statement')include(item.path)
}
include(entry('game').replace('./','dist/'))
const repair=[...startup].map(path=>path.replace('dist/','./')).join(' ')
// Deliver the small game shell and its layout in the same response. An
// offline update can no longer mix the new shell with a missing stylesheet.
const css=read('src/style.css','utf8')
for(const item of ls('dist/app'))if(/^(game|bootstrap|render-worker|atmosphere|module|style)-[a-z0-9]+\.(js|css)$/i.test(item)&&!modules.has(item))unlinkSync('dist/app/'+item)
for(const [name,source] of modules){
  if(source.length>1000000)throw Error('Split oversized game module '+name)
  write('dist/app/'+name,source)
}
const paths='data-game="'+entry('game')+'" data-worker="'+entry('render-worker')+'" data-repair="'+repair+'"'
// The menu and repair logic must work even when no external JS arrives.
const html=read('src/index.html','utf8').replace('src="./game.js">',()=>paths+'>'+boot)
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style id="game-layout">\n'+css+'\n</style>')
  .replace('<head>','<head>\n<meta name="release" content="'+version+'">\n<link rel="modulepreload" href="'+entry('game')+'">')
if(!html.includes(css)||!css.includes('#world{')||/<\/style/i.test(css))throw Error('Missing or invalid game layout')
write('dist/index.html',html)
const list=ls('dist',{recursive:true}).filter(x=>stat('dist/'+x).isFile()&&!['sw.js','version.json','credits.txt','raster.wasm'].includes(x)).sort()
const files=Object.fromEntries(list.map(path=>[path,digest(read('dist/'+path))]))
write('dist/version.json',JSON.stringify({version,notes:notes.join(' ')})+'\n')
await build({...options,entryPoints:['src/sw.js'],outfile:'dist/sw.js',define:{...define,__FILES__:JSON.stringify(files)}})
console.log(version,list.length+' cached assets',Math.round(list.reduce((t,x)=>t+stat('dist/'+x).size,0)/1024)+' KiB')
