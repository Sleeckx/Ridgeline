import {aircraft} from './aviation.js'
import {prepareTrack,sectionGroup,warmOpening,warmLandmarks} from './track.js'
import {waterLights} from './water-light.js'
import {createTarn,createWildWater} from './tarn.js'
import {lookAhead} from './basin.js'
import {hdrAvailable,configureDisplay,exposureMeter} from './display.js'
import {presentation} from './presentation.js'
import {sceneOutput} from './antialias.js'
import {lightingAsset} from './light-atlas.js'
import {riverAsset} from './river-atlas.js'
import {shoreAsset} from './shore-atlas.js'
import {trailAsset} from './trail-atlas.js'
import {cascadeAsset} from './cascade-atlas.js'
import {createDust,tyreTrail} from './dust.js'
import {airLight} from './airlight.js'
import {flightCamera,flyingRig} from './airshot.js'
import {machineSurface} from './machine.js'
import {frontAssembly} from './wheels.js'
import {steeringPose} from './steering.js'
import {reset} from './physics.js'
import {surface} from './canvas.js'
import * as T from 'three/webgpu'
import {makeRaster} from './software.js'
import {createAtmosphere} from './atmosphere.js'
import {createReflections} from './reflection.js'
import {gpuMaterials} from './materials.js'
import {createStands} from './stands.js'
import {createCockpit} from './cockpit.js'
import {weatherNoise} from './weather.js'
import {outerRange,skirt,rangeDetail} from './massif.js'
import {terrainWindows} from './terrain-window.js'
import {unpackMassif} from './alps.js'
import {snapshotFactory} from './climate.js'
import {clamp,smooth,mix,line} from './course.js'
import {SLAB,lightAt,LIGHT_W,LIGHT_H} from './scenery.js'
const {cos,sin,min}=Math

function canvas(w,h,draw){
  const c=surface(w,h)
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
  return t
}
function art(){
  const stripe=(ctx,x,y,s)=>{
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fillStyle='#ff6418'
    ctx.transform(1,0,-.52,1,0,0)
    for(let i=0;i<3;i++)ctx.fillRect(i*24,0,16,56)
    ctx.restore()
  }
  const flag=canvas(256,1024,(ctx,w,h)=>{
    ctx.fillStyle='#171718';ctx.fillRect(0,0,8,h)
    ctx.beginPath();ctx.moveTo(6,h*.82);ctx.lineTo(w-6,h*.75);ctx.lineTo(w-6,8);ctx.quadraticCurveTo(6,0,6,155);ctx.closePath()
    ctx.clip();let g=ctx.createLinearGradient(0,0,w,0)
    ;[[0,'#a1380b'],[.18,'#fd5d08'],[.46,'#ff942c'],[.62,'#ff7111'],[.9,'#d94c0a'],[1,'#ff7415']].forEach(([p,c])=>g.addColorStop(p,c))
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#191b20';ctx.transform(1,-.74,0,1,0,0)
    for(let j=0;j<3;j++)ctx.fillRect(0,474+j*85,w,48)
  })
  function sign(title){
    return canvas(1024,180,(ctx,w,h)=>{
      ctx.fillStyle='#12161b';ctx.fillRect(0,0,w,h)
      ctx.fillStyle='#ff6216';ctx.fillRect(0,h-14,w,14)
      ctx.fillStyle='#fff'
      if(title==='FINISH'){
        for(let i=0;i<7;i++)for(let j=0;j<5;j++)if((i+j)%2===0)for(let k of [0,793])ctx.fillRect(k+i*33,j*33,33,33)
      }else{stripe(ctx,81,44,1.42);stripe(ctx,888,44,1.42)}
      ctx.font='italic 800 144px Charge, sans-serif';ctx.textAlign='center';ctx.fillText(title,w/2,135,585)
    })
  }
  const board=canvas(256,188,(c,w,h)=>{
    c.fillStyle='#131416';c.fillRect(0,0,w,h)
    c.fillStyle='#ff6a0a'
    for(let x=28;x<236;x+=100){
      c.beginPath();c.moveTo(x,18);c.lineTo(x+55,18);c.lineTo(x+115,94);c.lineTo(x+55,170);c.lineTo(x,170);c.lineTo(x+60,94);c.fill()
    }
  })
  return {flag,board,finish:sign('FINISH'),gate:sign('RIDGELINE MX')}
}
function portableMaterials(tex){
  const table={}
  for(const name of ['road','rock','bough','bark','grass','flag','board','post','gate','finish','massif','slope','timber','iron','masonry','arch']){
    const source={road:'dirt',grass:'flora',slope:'floor',rock:'gneiss',masonry:'gneiss',arch:'gneiss'}[name]||name
    table[name]={name,map:tex[source],alphaTest:['bough','grass','flag'].includes(name),userData:{}}
  }
  table.road.userData={shadow:tex.shadows,ground:tex.floor,rock:tex.rock,trail:tex.trail}
  return table
}
async function platform(target,options){
  if(options.software)return makeRaster(target,options.wasm)
  try{
    if(navigator.gpu||document.createElement('canvas').getContext('webgl2')){
      const extended=hdrAvailable(options.forceWebGL)&&!!navigator.gpu
      const renderer=new T.WebGPURenderer({canvas:target,antialias:false,alpha:false,powerPreference:'high-performance',
        outputType:extended?T.HalfFloatType:undefined,outputBufferType:T.HalfFloatType,forceWebGL:!!options.forceWebGL})
      await renderer.init()
      configureDisplay(renderer,extended)
      return renderer
    }
  }catch(error){if(options.requireGPU)throw error;console.warn('Graphics initialization',error.message)}
  return makeRaster(target,options.wasm)
}
async function loadTexture(loader,name){
  if(name==='trail'){
    const item=await loader.loadAsync('./assets/'+trailAsset),img=item.image||item
    const c=surface(img.width,img.height),g=c.getContext('2d')
    g.drawImage(img,0,0)
    const bytes=g.getImageData(0,0,c.width,c.height).data
    const data=new Uint8Array(c.width*c.height*3)
    for(let i=0,j=0;i<bytes.length;i+=4){
      data[j++]=bytes[i];data[j++]=bytes[i+1];data[j++]=bytes[i+2]
    }
    const map=new T.DataTexture(data,c.width*3,c.height,T.RedFormat)
    map.minFilter=map.magFilter=T.LinearFilter
    map.name=name;map.needsUpdate=true
    c.width=c.height=1
    return map
  }
  const file=name==='shadows'?lightingAsset:name==='river'?riverAsset:name==='shore'?shoreAsset:name==='cascade'?cascadeAsset:name+(name==='massif'?'.png':'.webp')
  const img=await loader.loadAsync('./assets/'+file)
  const t=img.isTexture?img:new T.Texture(img)
  if(!img.isTexture)t.needsUpdate=true
  t.name=name
  const water=name==='river'||name==='shore'
  t.colorSpace=water||['massif','blocks','shadows','bark-xy','gneiss-xy'].includes(name)?T.NoColorSpace:T.SRGBColorSpace
  if(name==='massif'||water)t.flipY=false
  if(water){t.generateMipmaps=false;t.minFilter=T.LinearFilter}
  if(name==='cascade'){
    t.colorSpace=T.NoColorSpace;t.flipY=false
    t.wrapS=t.wrapT=T.RepeatWrapping
  }
  if(['dirt','blocks','rock','floor','timber','iron','bark','gneiss','bark-xy','gneiss-xy'].includes(name)){t.wrapT=t.wrapS=T.RepeatWrapping;t.anisotropy=4}
  return t
}
export async function makeWorld(canvasElement,onStatus,options={}){
  const init=platform(canvasElement,options)
  const track=init.then(r=>prepareTrack(!!r.software,options.workerURL,options.sync))
  const tex={},loader=options.loader||new T.TextureLoader()
  const names=['bough','bark','gneiss','rock','dirt','floor','flora','shadows','massif','timber','iron','river','shore','trail','cascade']
  const load=async name=>{tex[name]=await loadTexture(loader,name)}
  const data=options.field||fetch('./assets/eagle.bin').then(r=>r.arrayBuffer())
  // Overlap the software sky with the track worker and image downloads.
  const weather=weatherNoise()
  const [renderer,binary,sections]=await Promise.all([init,data,track,options.font||document.fonts.load('italic 800 32px Charge'),
    init.then(r=>r.software?r.weather(weather):Promise.all(['blocks','cockpit','bark-xy','gneiss-xy'].map(load))),...names.map(load)])
  const field=unpackMassif(binary)
  const backend=renderer.software?'WebAssembly':renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
  onStatus(backend+(renderer.hdr?' · HDR':''))
  const lightCanvas=surface(LIGHT_W,LIGHT_H)
  const lightContext=lightCanvas.getContext('2d')
  lightContext.drawImage(tex.shadows.image,0,0,LIGHT_W,LIGHT_H)
  const lightMap=lightContext.getImageData(0,0,LIGHT_W,LIGHT_H).data
  const groundLight=(s,u)=>lightAt(lightMap,s,u)
  const meter=exposureMeter(groundLight)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(88,.48,.12,23000)
  camera.rotation.order='YXZ'
  const snapshot=snapshotFactory(field)
  Object.assign(tex,art())
  let atmosphere,reflections,cockpit,mats,frame
  if(renderer.software){
    mats=portableMaterials(tex)
  }else{
    atmosphere=createAtmosphere(renderer,scene,weather,await options.clouds)
    for(const obj of scene.children)obj.layers.enable(1)
    reflections=createReflections(renderer,scene,camera,atmosphere,tex.massif)
    mats=gpuMaterials(tex,atmosphere,reflections)
    cockpit=createCockpit(scene,camera,tex.cockpit)
  }
  const range=outerRange(field,mats.massif),apron=skirt(mats.slope,renderer.software)
  const water=renderer.software?{lake:{name:'lake',map:tex.shore},river:{name:'lake',map:tex.river},spill:{name:'spill',map:tex.cascade}}:
    waterLights(atmosphere,reflections,tex.river,tex.shore,tex.cascade)
  const tarn=createTarn(scene,water,renderer.software)
  const wildWater=createWildWater(scene,water,renderer.software)
  // Reserve all buffers before the gate. Even remote watercourses must
  // never grow Wasm memory or upload a material for the first time on a turn.
  if(renderer.software)renderer.prepare({children:scene.children.filter(m=>m.isMesh&&m.userData.watercourse)})
  // Every section is ready before the countdown. Drawing only changes
  // visibility, even when the rider jumps ahead or restarts immediately.
  const groups=sections.map(section=>sectionGroup(section,mats,renderer.software))
  for(const g of groups){
    g.visible=false
    renderer.prepare?.(g)
    scene.add(g)
  }
  scene.add(...apron,range)
  const stands=createStands(scene,mats,renderer.software)
  const machine=machineSurface(atmosphere,renderer.software)
  const aviation=aircraft(scene,atmosphere,renderer.software,tex.timber)
  const steering=frontAssembly(scene,machine,renderer.software)
  const rider=flyingRig(scene,machine,steering.front,renderer.software)
  if(renderer.software){
    renderer.prepare(aviation.group)
    renderer.prepare(stands.group)
    renderer.prepare(steering.group)
    renderer.prepare(rider.group)
  }
  const debris=createDust(groundLight,sections)
  const air=renderer.software?null:airLight(scene,atmosphere,debris)
  let distance=206,scale=1.5,lastScale=-1,quality=options.quality||'Auto',pressure=0
  const output=presentation(renderer)
  const display=renderer.software?null:sceneOutput(renderer,scene,camera,output)
  function resize(value=scale,tier=quality){
    const w=options.viewport?.width||canvasElement.clientWidth,h=options.viewport?.height||canvasElement.clientHeight
    const ratio=output.request(w,h,value)
    if(!ratio)return
    scale=value;quality=tier
    camera.aspect=w/h;lastScale=ratio
    pressure=tier!=='Auto'?0:renderer.software?1-smooth(.46,.61,ratio):1-smooth(.78,1.16,ratio)
    distance=renderer.software?152:quality==='Speed'?166:214
  }
  const start=performance.now(),now=options.clock||(()=>(performance.now()-start)*.001)
  function prepareFrame(p,steady,home,bike,brightness){
    const r=line(p.s),v=p.v,boost=clamp((v-9)/29),impulse=steady?0:1
    const bump=(sin(p.s*1.6)+.61*sin(p.s*2.7))*.014*boost*(1+2*p.rough)*impulse*(p.grounded?1:0)
    const eye=p.y+(home?1.66:1.52)+(.65*p.travel+bump)*impulse
    const u=p.u+p.roll*.3
    if(p.departure)camera.position.set(p.departure.x,eye,p.departure.z)
    else camera.position.set(r.x+u*r.c,eye,r.z+u*r.n)
    camera.rotation.set(home?-.036:-.111+p.pitch*.46+.23*Math.atan(line(p.s+5+v*.28).gr)-min(.21,p.jump*.065)+bump*.21,-p.heading,-p.roll*(steady?.1:.34),'YXZ')
    camera.fov=home?83:86+6*boost+clamp(p.jump*.55,0,4)*impulse
    camera.near=.12
    if(!steady&&!p.manual)camera.rotation.y-=lookAhead(p.s)
    const external=p.tour?true:flightCamera(camera,p,steady)
    if(p.tour){
      camera.position.fromArray(p.tour.eye)
      camera.rotation.set(p.pitch,-p.heading,0,'YXZ')
      camera.fov=p.tour.fov
      camera.userData.subject=null
    }
    camera.updateProjectionMatrix()
    if(p.coast&&!external){
      const blend=smooth(.15,1,p.coast.progress)
      camera.rotation.y-=p.coast.yaw
      camera.rotation.x=mix(camera.rotation.x,.065,blend)+p.coast.look
    }
    for(let g of groups){
      const delta=g.userData.station-p.s
      g.visible=delta>-(p.coast||p.tour?distance:15)-SLAB&&delta<distance+SLAB*.3
    }
    camera.userData.belowTrail=!!(p.tour||p.coast||p.departure)
    if(!renderer.software)rangeDetail(apron,p.s,quality)
    const stamp=p.tour?p.time:now()
    const showRider=external&&!p.tour
    const light=atmosphere?.shadowPass(camera.position,p.heading,stamp,quality,showRider)
    stands.update(groups,camera,quality,p.s,r.f,pressure,light)
    steering.pose(camera,p,bike,home,external)
    rider.draw(p,showRider,stamp,steady)
    frame=snapshot(p,camera.position,stamp,quality)
    frame.pressure=pressure
    frame.basinVisible=tarn(p.s,camera)
    frame.whitewater=wildWater(p.s,camera,!!p.tour)
    frame.exposure=meter(p.s,stamp,r.f)
    frame.displayHDR=renderer.hdr===true
    frame.cockpit=home?[0,0,0]:bike
    frame.externalCamera=external
    frame.cameraView=p.tour?'tour':p.chase?'chase':external?'ridge':'helmet'
    if(p.tour)frame.vista=p.tour.index
    if(showRider)frame.riderPose={...p.body,...rider.motion}
    frame.bikeContact=[p.departure?.x??(r.x+r.c*p.u),p.departure?.z??(r.z+r.n*p.u),sin(p.heading),cos(p.heading)]
    frame.bikeHeight=p.y
    frame.tyreTrail=tyreTrail(p,r,showRider)
    frame.bootContact=showRider?[rider.motion.bootX,rider.motion.bootZ,smooth(.58,1,rider.motion.support)]:[0,0,0]
    frame.contactWeight=showRider?1-smooth(.015,.72,p.jump):0
    frame.machineLight=showRider?mix(groundLight(p.s,p.u),1,smooth(.05,3,p.jump)):brightness
    frame.visibleProps=stands.visible;frame.propTriangles=stands.triangles
    aviation.update(camera,frame)
    debris.update(p,camera,frame,steady,home)
    if(!renderer.software){
      renderer.toneMappingExposure=frame.exposure
      atmosphere.update(frame,home||p.coast?.progress===1,pressure)
      air()
      cockpit.pose(bike,home,brightness)
      if(external)cockpit.panel.visible=false
      reflections.update(frame,output.width,output.height)
    }
  }
  function draw(p,steady=false,home=false,bike=steeringPose(p),brightness=1){
    prepareFrame(p,steady,home,bike,brightness)
    output.commit()
    if(renderer.software)renderer.render(scene,camera,frame,debris)
    else display.draw(quality,pressure)
  }
  resize()
  if(!renderer.software){
    // Pack the grids before upload, then enable visibility tests only
    // after compilation so the whole first turn remains in the warmup.
    const trim=terrainWindows(scene)
    // The menu hides racing effects. Compile the start-line view, including
    // dust and the rider, under the loading screen before the clock runs.
    const opening=reset()
    prepareFrame(opening,false,false,steeringPose(opening),1)
    rider.draw(opening,true,0,true)
    air(true)
    try{await warmOpening(groups,distance,()=>warmLandmarks(scene,display.compile))}
    catch(error){console.warn('Shader warmup unavailable',error.message)}
    finally{rider.draw(opening,false);air()}
    scene.onBeforeRender=trim
  }
  return {backend,draw,resize,renderer,groundLight,lightMap,get snapshot(){return frame},get scale(){return lastScale},get mirror(){return reflections?.target}}
}
