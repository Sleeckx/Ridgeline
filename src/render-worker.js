import {makeWorld} from './world.js'
import {reset} from './physics.js'
import {cloudVolume} from './cumulus.js'

const viewport={width:1,height:1}
let scene
async function start({canvas,base,quality,width,height}){
  Object.assign(viewport,{width,height})
  const url=path=>new URL(path,base)
  const load=async path=>{
    const r=await fetch(url(path))
    if(!r.ok)throw Error('Missing '+path)
    return r
  }
  const font=new FontFace('Charge','url('+url('assets/charge.woff2')+')',{weight:'800',style:'italic'}).load()
    .then(face=>self.fonts.add(face)).catch(()=>{})
  const loader={async loadAsync(path){return createImageBitmap(await (await load(path)).blob())}}
  const field=await (await load('assets/eagle.bin')).arrayBuffer()
  scene=await makeWorld(canvas,()=>{},{viewport,quality,field,loader,font,software:true})
  scene.resize(1,quality)
  scene.draw(reset(),true,true)
  const light=scene.lightMap.slice()
  self.postMessage({type:'ready',light,snapshot:scene.snapshot},[light.buffer])
}
self.onmessage=async({data})=>{
  try{
    if(data.type==='weather'){
      const volume=cloudVolume()
      self.postMessage({type:'weather',volume},[volume.buffer])
      return
    }
    if(data.type==='start'){await start(data);return}
    if(data.size){
      const {width,height,scale,tier}=data.size
      Object.assign(viewport,{width,height})
      scene.resize(scale,tier)
    }
    scene.draw(data.p,data.steady,data.home,data.bike)
    self.postMessage({type:'frame',snapshot:scene.snapshot})
  }catch(e){self.postMessage({type:'error',message:e.message})}
}
