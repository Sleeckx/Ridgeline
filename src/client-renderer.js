import {livePose} from './live-pose.js'
import {makeWorld,lightAt} from './runtime/index.js'
import {track,route} from './tracks.js'
import {groundLight} from './runtime/track-environment.js'
const workerModule=()=>{
  const url=new URL(document.querySelector('script[data-worker]').dataset.worker,document.baseURI)
  if(route)url.searchParams.set('track',track.id)
  return url
}

// Generate the physical density and light field while the GPU initializes
// and the track downloads. Transfer the volume once and release the worker.
function prepareClouds(){
  if(typeof Worker==='undefined')return
  return new Promise(resolve=>{
    let worker,timer
    const finish=data=>{
      clearTimeout(timer)
      worker?.terminate()
      resolve(data)
    }
    try{
      worker=new Worker(workerModule(),{type:'module',name:track.name+' weather'})
      worker.onerror=()=>finish()
      worker.onmessage=({data})=>finish(data.volume)
      timer=setTimeout(()=>finish(),7500)
      worker.postMessage({type:'weather'})
    }catch{finish()}
  })
}

// Never let a backlog of rendered input states build up. While busy we only
// remember the latest pose. A resize is delivered with the next actual frame.
export function threadedScene(worker,target,onFailure,nextPaint=fn=>requestAnimationFrame(fn)){
  const renderer={software:true,completedFrames:0,drawMs:0}
  let busy=false,pending,frame,light,resizePending,scale=1,tier='Auto'
  let external=false,cut
  function resize(value=scale,quality=tier){
    scale=value;tier=quality
    const width=target.clientWidth,height=target.clientHeight
    if(width&&height)resizePending={width,height,scale,tier}
  }
  function submit(){
    if(!pending||busy)return
    busy=true
    worker.postMessage({...pending,size:resizePending})
    pending=null;resizePending=null
  }
  function draw(p,steady,home,bike,_brightness,id){
    // Keep the ID on the pose that survives coalescing, including camera cuts.
    const request={type:'draw',p,steady,home,bike,id}
    const chase=!!(p.chase||p.departure&&p.edgeView!==false)
    if(chase&&!external){
      // The worker presents its canvas independently of the HTML cockpit.
      // Let the browser hide the overlay before sending the first chase
      // pose. Never hold the input clock or queue a sequence of old poses.
      external=true
      const transition=cut={latest:request}
      pending=null
      nextPaint(()=>{
        if(cut!==transition)return
        pending=cut.latest;cut=null
        submit()
      })
      return
    }
    if(!chase){external=false;cut=null}
    if(cut){
      // A slow display can miss several simulation ticks. Keep drawing
      // the moving helmet view until the display processes the cut.
      cut.latest=request
      pending={...request,p:{...p,chase:false,edgeView:false}}
    }else pending=request
    submit()
  }
  const scene={
    backend:'Wasm worker',renderer,draw,resize,
    groundLight:route?groundLight:(s,u)=>lightAt(light,s,u),
    get snapshot(){return frame}
  }
  let started=false
  return new Promise((resolve,reject)=>{
    function fail(message){
      cut=pending=null
      worker.terminate()
      if(started)onFailure(message)
      else reject(Error(message))
    }
    worker.onerror=e=>fail(e.message||'Raster worker stopped')
    worker.onmessage=({data})=>{
      if(data.type==='error'){fail(data.message);return}
      frame=data.snapshot
      if(data.type==='ready'){
        light=data.light;started=true;resolve(scene)
      }else{
        renderer.completedFrames++
        renderer.drawMs+=data.drawMs||0
        renderer.onframe?.(frame)
        busy=false;submit()
        renderer.onPerformanceFrame?.({
          id:data.id,drawMs:data.drawMs,width:data.width,height:data.height,snapshot:data.snapshot
        })
      }
    }
  })
}
export async function openWorld(target,onStatus,options,onFailure){
  const scene=await createWorld(target,onStatus,options,onFailure)
  scene.motion=livePose()
  return scene
}
async function createWorld(target,onStatus,options,onFailure){
  const workerURL=typeof Worker!=='undefined'&&!options.mainThread?workerModule():null
  const replace=()=>{
    const spare=target.cloneNode(false)
    target.replaceWith(spare)
    target=spare
  }
  if(!options.software){
    try{
      const adapter=!options.forceWebGL&&await navigator.gpu?.requestAdapter({powerPreference:'high-performance'})
      if(adapter||document.createElement('canvas').getContext('webgl2')){
        return await makeWorld(target,onStatus,{...options,workerURL,forceWebGL:!adapter,requireGPU:true,clouds:prepareClouds()})
      }
    }catch(error){console.warn('Hardware graphics',error.message);replace()}
  }
  if(target.transferControlToOffscreen&&workerURL){
    let worker
    try{
      worker=new Worker(workerURL,{type:'module',name:track.name+' terrain'})
      const canvas=target.transferControlToOffscreen()
      const ready=threadedScene(worker,target,message=>{
        replace();onFailure(message)
      })
      worker.postMessage({type:'start',canvas,base:document.baseURI,quality:options.quality,
        width:target.clientWidth,height:target.clientHeight},[canvas])
      const world=await ready
      onStatus(world.backend)
      return world
    }catch(error){
      worker?.terminate();replace()
      console.warn('Offscreen rendering',error.message)
    }
  }
  return makeWorld(target,onStatus,{...options,workerURL,software:true})
}
