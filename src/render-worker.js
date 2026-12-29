import {makeWorld,cloudVolume,sendTrack} from './runtime/index.js'
import {route} from './tracks.js'
import {reset} from './physics.js'

const viewport={width:1,height:1}
let scene,surface
async function start({canvas,base,quality,width,height}){
  surface=canvas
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
  const field=route?null:load('assets/eagle.bin').then(r=>r.arrayBuffer())
  scene=await makeWorld(canvas,()=>{},{viewport,quality,field,loader,font,software:true,workerURL:self.location.href})
  scene.resize(quality==='Auto'?.70:1,quality)
  scene.draw(reset(),true,true)
  const light=scene.lightMap.slice()
  self.postMessage({type:'ready',light,snapshot:scene.snapshot},[light.buffer])
}
self.onmessage=async({data})=>{
  try{
    if(data.type==='track'){
      sendTrack(data.portable,(section,buffers)=>self.postMessage(section,buffers))
      return
    }
    if(data.type==='weather'){
      const volume=cloudVolume()
      self.postMessage({type:'weather',volume},[volume.buffer])
      return
    }
    if(data.type==='start'){await start(data);return}
    const started=performance.now()
    if(data.size){
      const {width,height,scale,tier}=data.size
      Object.assign(viewport,{width,height})
      scene.resize(scale,tier)
    }
    scene.draw(data.p,data.steady,data.home,data.bike)
    // The rasterizer can reduce the backing buffer below the requested viewport.
    self.postMessage({type:'frame',id:data.id,snapshot:scene.snapshot,drawMs:performance.now()-started,
      width:surface.width,height:surface.height})
  }catch(e){self.postMessage({type:'error',message:e.message})}
}
