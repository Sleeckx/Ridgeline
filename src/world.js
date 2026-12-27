import {shoulder} from './shoulders.js'
import {waterLights} from './water-light.js'
import {createTarn} from './tarn.js'
import {lookAhead} from './basin.js'
import {hdrAvailable,configureDisplay,exposureMeter} from './display.js'
import {lightingAsset} from './light-atlas.js'
import {createDust} from './dust.js'
import {airLight} from './airlight.js'
import {flightCamera,flyingRig} from './airshot.js'
import {machineSurface} from './machine.js'
import {frontAssembly} from './wheels.js'
import {steeringPose} from './steering.js'
import {surface} from './canvas.js'
import * as T from 'three/webgpu'
import {makeRaster} from './software.js'
import {createAtmosphere} from './atmosphere.js'
import {createReflections} from './reflection.js'
import {gpuMaterials} from './materials.js'
import {localInstances,createStands} from './stands.js'
import {createCockpit} from './cockpit.js'
import {weatherNoise} from './weather.js'
import {outerRange,skirt} from './massif.js'
import {SUN,unpackMassif} from './alps.js'
import {snapshotFactory} from './climate.js'
import {drainage} from './water.js'
import {random,clamp,smooth,mix,line,verge,pos,LENGTH,GATES,LOOKOUT_END} from './course.js'
const {cos,sin,abs,min,max,PI,sqrt,floor}=Math
import {SLAB,shadeUV,setDress,lightAt,LIGHT_W,LIGHT_H} from './scenery.js'

class Batch{
  constructor(){this.xyz=[];this.st=[];this.light=[];this.idx=[];this.bend=[];this.drain=[];this.chart=[]}
  point(p,s,t,light=[1,1,1]){
    this.xyz.push(...p);this.st.push(s,t);this.light.push(...light);this.bend.push(0)
    return this.xyz.length/3-1
  }
  quad(a,b,c,d,light,uv=[0,0,1,1],top=light){
    const [u,v,w,h]=uv,i=this.point(a,u,v,light)
    this.point(b,w,v,light);this.point(c,w,h,top);this.point(d,u,h,top)
    this.bend[i+2]=this.bend[i+3]=1
    this.idx.push(i,i+1,i+2,i,i+2,i+3)
  }
  mesh(mat){
    const g=new T.BufferGeometry()
    if(this.columns)g.userData.columns=this.columns
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.st,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.light,3))
    if(this.drain.length){
      g.setAttribute('drain',new T.Float32BufferAttribute(this.drain,4))
      g.setAttribute('chart',new T.Float32BufferAttribute(this.chart,3))
    }
    if(['bough','bark','grass','flag'].includes(mat.name))g.setAttribute('bend',new T.Float32BufferAttribute(this.bend,1))
    if(mat.name==='bark'){
      const roots=new Float32Array(this.xyz.length/3*4)
      for(let j=3;j<roots.length;j+=4)roots[j]=3
      g.setAttribute('treeRoot',new T.BufferAttribute(roots,4))
      g.setAttribute('branchTier',new T.BufferAttribute(new Float32Array(this.xyz.length/3),1))
    }
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere()
    return new T.Mesh(g,mat)
  }
}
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
const grid=[.28,.62,1.1,1.65,2.45,3.8,5.6,8.2,12,17,23,30]
const shelfGrid=grid.concat([4.7,6.4,7.3,9.1,10.1,11,13,14,15,16,18.3,19.7,21.2,25,27]).sort((a,b)=>a-b)
function buildTerrain(o,s,reduced){
  const lateral=s===1280?shelfGrid:grid
  const b=o.road,steps=reduced?10:16,cols=steps+1+grid.length+lateral.length
  const rows=reduced?SLAB:SLAB*2
  if(reduced)b.columns=cols
  for(let j=0;j<=rows;j++){
    const r=line(s+SLAB*j/rows),flow=drainage(r)
    for(let k=0;k<cols;k++){
      const n=k-grid.length
      const u=n<0?-r.w-grid[-n-1]:n>steps?r.w+lateral[n-steps-1]:r.w*(2*n/steps-1)
      const dist=abs(u)-r.w,track=clamp(1-dist/1.26)
      const t=.5+u*.5/r.w,du=.008*sin(r.s*.49+u*.4)+.011*sin(r.s*.16+u*.71)
      const v=verge(r,u)
      let sun=(.98+.08*cos(r.s*.31+u*1.68)+.055*sin(r.s*.64+u)+.075*sin(r.s*.098))*(1-.21*r.f),curve=flow[2]
      if(dist>0){
        curve=clamp((verge(r,u+.77)+verge(r,u-.77)-2*v)*1.6,-1,1)
      }
      const [x,y]=shadeUV(s,r.s,u)
      const vertex=shoulder(r,u)
      vertex[1]-=smooth(23.5,32.5,abs(u))*6
      if(lateral!==grid&&(j===0||j===rows)&&n>steps&&!grid.includes(lateral[n-steps-1])){
        const d=lateral[n-steps-1],next=grid.findIndex(a=>a>d)
        const a=grid[next-1],b=grid[next]
        const left=shoulder(r,r.w+a),right=shoulder(r,r.w+b)
        left[1]-=smooth(23.5,32.5,r.w+a)*6;right[1]-=smooth(23.5,32.5,r.w+b)*6
        for(let id=0;id<3;id++)vertex[id]=mix(left[id],right[id],(d-a)/(b-a))
      }
      const i=b.point(vertex,t+du,r.s/7+.032*sin(u*1.32+r.s*.11),[sun,x,y])
      const turf=smooth(123,135,r.s-LENGTH+.051*u*u)
      b.drain.push((u/r.w)*(1-.83*turf)+1.23*turf,r.s,flow[0],flow[1])
      b.chart.push(r.c,r.n,curve)
      if(j&&k)b.idx.push(i-cols-1,i-cols,i,i-cols-1,i,i-1)
    }
  }
}
function billboard(b,r,u,w,h,base,light,st,angle=0,high=light){
  const p=shoulder(r,u),dx=cos(angle)*w/2,dz=sin(angle)*w/2
  const [x,y,z]=p
  b.quad([x-dx,y+base,z-dz],[x+dx,y+base,z+dz],[x+dx,y+h,z+dz],[x-dx,y+h,z-dz],light,st,high)
}
const floraCoords=[[.001,.506,.49,.996],[.502,.506,.999,.996],[.001,.047,.494,.498],[.502,.047,.998,.498]]
function vegetation(o,items,reduced){
  let n=0
  for(const {r,u,w,h,type,light:l,yaw} of items.plants){
    if(reduced&&n++%3===0)continue
    const lo=-.11-(abs(u)>r.w+1?.16:0)
    const sun=1+.22*cos(r.s*.89+u)-r.f*.14
    billboard(o.grass,r,u,w,h,lo,[l*.32,l*.32,l*.26],floraCoords[type],yaw,[l*sun*1.55,l*sun*1.24,l*sun])
  }
}
function pole(b,r,u,radius,start,end,light){
  const [x,y,z]=pos(r,u),n=6
  for(let i=0;i<n;i++){
    const a=2*PI*i/n,m=2*PI*(i+1)/n
    const base=[x+radius*cos(a),y+start,z+radius*sin(a)]
    const next=[x+radius*cos(m),y+start,z+radius*sin(m)]
    b.quad(next,base,[base[0],y+end,base[2]],[next[0],y+end,next[2]],light)
  }
}
function railing(batch,items){
  const posts=items.signs.filter(sign=>sign.type==='timber')
  for(let i=0;i<posts.length;i++){
    const {r,u,h}=posts[i]
    const wood=[.74,.64,.52]
    pole(batch,r,u,.088,-.39,h,wood)
    if(i===0)continue
    const prev=posts[i-1]
    for(const level of [.28,.65]){
      const left=pos(prev.r,prev.u),right=pos(r,u)
      const endpoint=([x,y,z],a)=>[x,y+level+.064*sin(a),z+.056*cos(a)]
      for(let j=0;j<6;j++){
        const a=j*PI/3,b=(j+1)*PI/3
        batch.quad(endpoint(left,a),endpoint(left,b),endpoint(right,b),endpoint(right,a),wood,[j/6,0,(j+1)/6,2.4])
      }
    }
  }
}
function decor(o,items){
  railing(o.bark,items)
  for(const {r,u,type,side,h} of items.signs){
    if(type==='flag'){
      const [x,y,z]=pos(r,u),dx=.82*side*r.c,dz=.82*side*r.n
      pole(o.post,r,u,.032,-.39,h,[.044,.045,.048])
      // Several cloth strips keep the wind anchored to the pole.
      for(let j=0;j<6;j++){
        const a=j/6,b=(j+1)/6,t=o.flag
        const at=(u,h)=>[x+dx*u,y+h,z+dz*u+.052*sin(u*8.15)]
        t.quad(at(a,0),at(b,0),at(b,h),at(a,h),[.82,.8,.75],[a,0,b,1],[1.24,1.1,1])
        const k=t.bend.length;t.bend[k-4]=t.bend[k-1]=a;t.bend[k-3]=t.bend[k-2]=b
      }
    }
    else if(type==='board'){
      pole(o.post,r,u,.057,-.27,1.05,[.083,.065,.044])
      billboard(o.board,r,u,1.2*side,1.59,.66,[1,1,1],undefined,r.a)
    }else if(type==='post'){
      pole(o.post,r,u,.049,-.34,.57,[.87,.88,.84])
      pole(o.post,r,u,.051,.57,.79,[1,.16,.006])
      pole(o.post,r,u,.051,.79,.87,[.95,.94,.89])
    }else if(type==='gate'){
      for(const side of [-1,1]){
        const u=side*(r.w+.81)
        billboard(o.post,r,u,.63,r.h-verge(r,u)+4.71,-.62,[.018,.021,.027],undefined,r.a)
        billboard(o.post,r,u,.67,r.h-verge(r,u)+2.02,-.58,[.97,.14,.008],undefined,r.a-.06)
      }
      const w=r.w+1.14
      const before=line(r.s-.08)
      o[r.s===LENGTH?'finish':'gate'].quad(pos(before,-w,r.h+3.68),pos(before,w,r.h+3.68),pos(before,w,r.h+5.23),pos(before,-w,r.h+5.23),[1,1,1])
    }
  }
}
function makeSlab(m,s,reduced,items,instances){
  const geom={},g=new T.Group()
  for(let k in m)if(k!=='massif'&&k!=='slope')geom[k]=new Batch()
  buildTerrain(geom,s,reduced)
  vegetation(geom,items,reduced)
  decor(geom,items)
  for(let k in geom)if(geom[k].xyz.length){
    const mesh=geom[k].mesh(m[k])
    if(!reduced){
      mesh.receiveShadow=true
      if(k!=='road'){mesh.castShadow=true;mesh.layers.enable(2)}
    }
    if(k!=='road'&&k!=='grass')mesh.layers.enable(1)
    g.add(mesh)
  }
  g.userData=instances.userData
  return g
}
function portableMaterials(tex){
  const table={}
  for(const name of ['road','rock','bough','bark','grass','flag','board','post','gate','finish','massif','slope']){
    const source={road:'dirt',grass:'flora',slope:'floor',rock:'gneiss'}[name]||name
    table[name]={name,map:tex[source],alphaTest:['bough','grass','flag'].includes(name),userData:{}}
  }
  table.road.userData={shadow:tex.shadows,ground:tex.floor,rock:tex.rock}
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
  const file=name==='shadows'?lightingAsset:name+(name==='massif'?'.png':'.webp')
  const img=await loader.loadAsync('./assets/'+file)
  const t=img.isTexture?img:new T.Texture(img)
  t.name=name
  t.colorSpace=['massif','blocks','shadows','bark-xy','gneiss-xy'].includes(name)?T.NoColorSpace:T.SRGBColorSpace
  if(name==='massif')t.flipY=false
  if(['dirt','blocks','rock','floor','bark','gneiss','bark-xy','gneiss-xy'].includes(name)){t.wrapT=t.wrapS=T.RepeatWrapping;t.anisotropy=4}
  return t
}
export async function makeWorld(canvasElement,onStatus,options={}){
  const init=platform(canvasElement,options)
  const tex={},loader=options.loader||new T.TextureLoader()
  const names=['bough','bark','gneiss','rock','dirt','floor','flora','shadows','massif']
  const load=async name=>{tex[name]=await loadTexture(loader,name)}
  const data=options.field||fetch('./assets/eagle.bin').then(r=>r.arrayBuffer())
  const [renderer,binary]=await Promise.all([init,data,options.font||document.fonts.load('italic 800 32px Charge'),
    init.then(r=>r.software?null:Promise.all(['blocks','cockpit','bark-xy','gneiss-xy'].map(load))),...names.map(load)])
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
  const snapshot=snapshotFactory(field),weather=weatherNoise()
  Object.assign(tex,art())
  let atmosphere,reflections,cockpit,mats,frame
  if(renderer.software){
    mats=portableMaterials(tex)
    renderer.weather?.(weather)
  }else{
    atmosphere=createAtmosphere(renderer,scene,weather,await options.clouds)
    for(const obj of scene.children)obj.layers.enable(1)
    reflections=createReflections(renderer,scene,camera,atmosphere,tex.massif)
    mats=gpuMaterials(tex,atmosphere,reflections)
    cockpit=createCockpit(scene,camera,tex.cockpit)
  }
  const range=outerRange(field,mats.massif),apron=skirt(mats.slope,renderer.software)
  const water=renderer.software?{lake:{name:'lake'},spill:{name:'spill'}}:waterLights(atmosphere,reflections)
  const tarn=createTarn(scene,water,renderer.software)
  const groups=[],placements=[],survey=[]
  // All sightlines, including large rock silhouettes, are populated before
  // frame one. Only the road tessellation and close detail stream in later.
  for(let s=-SLAB;s<LOOKOUT_END;s+=SLAB){
    const items=setDress(s),instances=localInstances(items)
    survey.push({userData:{station:s,instances,outcrops:instances.filter(t=>!t.tree&&t.radius>.26)}})
    placements.push(items)
  }
  const create=s=>{
    const index=groups.length
    const g=makeSlab(mats,s,renderer.software,placements[index],survey[index])
    placements[index]=null
    g.visible=false;groups.push(g);scene.add(g)
  }
  for(let s=-SLAB;s<=SLAB*3;s+=SLAB)create(s)
  scene.add(...apron,range)
  const stands=createStands(scene,mats,renderer.software)
  const machine=machineSurface(atmosphere,renderer.software)
  const steering=frontAssembly(scene,machine,renderer.software)
  const rider=flyingRig(scene,machine,steering.front,renderer.software)
  const debris=createDust(groundLight)
  const air=renderer.software?null:airLight(scene,atmosphere,debris)
  let distance=206,scale=1.5,lastScale=-1,quality=options.quality||'Auto'
  let width=1,height=1
  function resize(value=scale,tier=quality){
    const w=options.viewport?.width||canvasElement.clientWidth,h=options.viewport?.height||canvasElement.clientHeight
    if(!w||!h)return
    scale=value;quality=tier
    const ratio=min(value,Math.sqrt(1230000/(w*h)))
    width=Math.round(w*ratio);height=Math.round(h*ratio)
    renderer.setSize(width,height,false)
    camera.aspect=w/h;camera.updateProjectionMatrix();lastScale=ratio
    distance=renderer.software?152:quality==='Speed'?166:214
  }
  const start=performance.now(),now=options.clock||(()=>(performance.now()-start)*.001)
  function draw(p,steady=false,home=false,bike=steeringPose(p),brightness=1){
    const r=line(p.s),v=p.v,boost=clamp((v-9)/29),impulse=steady?0:1
    const bump=(sin(p.s*1.6)+.61*sin(p.s*2.7))*.014*boost*(1+2*p.rough)*impulse*(p.grounded?1:0)
    const eye=p.y+(home?1.66:1.52)+(.65*p.travel+bump)*impulse
    const u=p.u+p.roll*.3
    if(p.departure)camera.position.set(p.departure.x,eye,p.departure.z)
    else camera.position.set(r.x+u*r.c,eye,r.z+u*r.n)
    camera.rotation.set(home?-.036:-.111+p.pitch*.46+.23*Math.atan(line(p.s+5+v*.28).gr)-min(.21,p.jump*.065)+bump*.21,-p.heading,-p.roll*(steady?.1:.34),'YXZ')
    camera.fov=home?83:86+6*boost+clamp(p.jump*.55,0,4)*impulse
    camera.near=.12
    if(!steady)camera.rotation.y-=lookAhead(p.s)
    const external=flightCamera(camera,p,steady)
    camera.updateProjectionMatrix()
    if(p.coast&&!external){
      const blend=smooth(.15,1,p.coast.progress)
      camera.rotation.y-=p.coast.yaw
      camera.rotation.x=mix(camera.rotation.x,.065,blend)+p.coast.look
    }
    if(next<LOOKOUT_END&&next-p.s<distance+3*SLAB)createNext()
    for(let g of groups){
      const delta=g.userData.station-p.s
      g.visible=delta>-(p.coast?distance:15)-SLAB&&delta<distance+SLAB*.3
    }
    camera.userData.belowTrail=!!(p.coast||p.departure)
    stands.update(survey,camera,quality,p.s,r.f)
    steering.pose(camera,p,bike,home,external)
    const stamp=now()
    rider.draw(p,external,stamp,steady)
    frame=snapshot(p,camera.position,stamp,quality)
    frame.basinVisible=tarn(p.s,camera)
    frame.exposure=meter(p.s,stamp,r.f)
    frame.displayHDR=renderer.hdr===true
    frame.cockpit=home?[0,0,0]:bike
    frame.externalCamera=external
    frame.cameraView=p.chase?'chase':external?'ridge':'helmet'
    if(external)frame.riderPose={...p.body,...rider.motion}
    frame.bikeContact=[p.departure?.x??(r.x+r.c*p.u),p.departure?.z??(r.z+r.n*p.u),sin(p.heading),cos(p.heading)]
    frame.bikeHeight=p.y
    frame.bootContact=external?[rider.motion.bootX,rider.motion.bootZ,smooth(.58,1,rider.motion.support)]:[0,0,0]
    frame.contactWeight=external?1-smooth(.015,.72,p.jump):0
    frame.machineLight=external?mix(groundLight(p.s,p.u),1,smooth(.05,3,p.jump)):brightness
    frame.visibleProps=stands.visible;frame.propTriangles=stands.triangles
    debris.update(p,camera,frame,steady,home)
    if(renderer.software)renderer.render(scene,camera,frame,debris)
    else{
      renderer.toneMappingExposure=frame.exposure
      atmosphere.update(frame,home||p.coast?.progress===1)
      air()
      cockpit.pose(bike,home,brightness)
      if(external)cockpit.panel.visible=false
      reflections.update(frame,width,height)
      renderer.render(scene,camera)
    }
  }
  resize()
  let next=SLAB*4
  function createNext(){create(next);next+=SLAB;renderer.prepare?.(groups.at(-1))}
  function buildNext(){
    if(next>=LOOKOUT_END)return
    createNext();schedule()
  }
  function schedule(){if(options.sync){buildNext();return}if('requestIdleCallback' in globalThis)requestIdleCallback(buildNext,{timeout:245});else setTimeout(buildNext,120)}
  schedule()
  return {backend,draw,resize,renderer,groundLight,lightMap,get snapshot(){return frame},get scale(){return lastScale},get mirror(){return reflections?.target}}
}
