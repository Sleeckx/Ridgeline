import * as T from 'three/webgpu'
import {galleryLight} from './gallery-light.js'
import {buildLandmarks} from './structures.js'
import {buildBanks} from './riverside.js'
import {archRow,buildArch} from './arch.js'
import {shoulder} from './shoulders.js'
import {drainage} from './water.js'
import {clamp,smooth,mix,line,verge,pos,LENGTH,LOOKOUT_END} from './course.js'
import {SLAB,shadeUV,setDress} from './scenery.js'
import {localInstances} from './stands.js'
import {wetPlane,clearance} from './current.js'
import {bankInset,advance,runnel,falls} from './wildwater.js'
import {glacier} from './basin.js'
import {silt} from './sediment.js'
const {cos,sin,abs,PI}=Math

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
  geometry(name){
    const g=new T.BufferGeometry()
    if(this.columns)g.userData.columns=this.columns
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.st,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.light,3))
    if(this.drain.length){
      g.setAttribute('drain',new T.Float32BufferAttribute(this.drain,4))
      g.setAttribute('chart',new T.Float32BufferAttribute(this.chart,4))
    }
    if(['bough','bark','grass','flag'].includes(name))g.setAttribute('bend',new T.Float32BufferAttribute(this.bend,1))
    if(name==='bark')g.setAttribute('treeVisibility',new T.BufferAttribute(new Float32Array(this.xyz.length/3).fill(1),1))
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere()
    return g
  }
}
const grid=[.28,.62,1.1,1.65,2.45,3.8,5.6,8.2,12,17,23,30]
const sprayZones=[glacier,...falls]
const shelfGrid=grid.concat([4.7,6.4,7.3,9.1,10.1,11,13,14,15,16,18.3,19.7,21.2,25,27]).sort((a,b)=>a-b)
const riverGrid=grid.concat([4.7,6.9,9.5,10.8,13.25,14.5,15.75,18.5,20,21.5,25,27.5]).sort((a,b)=>a-b)
// Resolve the narrow gravel shelves where the long cross-slope triangles
// used to cut straight through headlands. Keep the original edge samples.
const shoreGrid=grid.concat([1.98,2.9,3.35,4.25,4.71,5.14,6.03,6.48,6.92,7.35,7.78,8.65,9.1,9.6,10.1,10.6,11.1,11.55,12.65,13.4,14.2,15,16,19,21]).sort((a,b)=>a-b)
function buildTerrain(o,s,reduced){
  const lateral=[960,1040,1280,2000,2080,2240].includes(s)?shelfGrid:grid
  const left=s>=1760&&s<2320?riverGrid:s>=1120&&s<1440?shoreGrid:grid
  const b=o.road,steps=reduced?10:16,cols=steps+1+left.length+lateral.length
  const rows=reduced?SLAB:SLAB*2
  b.columns=cols
  for(let j=0;j<=rows;j++){
    const r=line(s+SLAB*j/rows),flow=drainage(r)
    const fall=sprayZones.find(f=>abs(f.s-r.s)<f.width+22)
    for(let k=0;k<cols;k++){
      const n=k-left.length
      const u=n<0?-r.w-left[-n-1]:n>steps?r.w+lateral[n-steps-1]:r.w*(2*n/steps-1)
      const dist=abs(u)-r.w
      const t=.5+u*.5/r.w,du=.008*sin(r.s*.49+u*.4)+.011*sin(r.s*.16+u*.71)
      let sun=(.98+.08*cos(r.s*.31+u*1.68)+.055*sin(r.s*.64+u)+.075*sin(r.s*.098))*(1-.21*r.f),curve=flow[2]
      if(dist>0){
        const v=verge(r,u)
        curve=clamp((verge(r,u+.77)+verge(r,u-.77)-2*v)*1.6,-1,1)
      }
      const [x,y]=shadeUV(s,r.s,u)
      const vertex=shoulder(r,u)
      vertex[1]-=bankInset(r,u,smooth(23.5,32.5,abs(u))*6)
      if(fall&&dist>0&&u*(fall.u??1)>0){
        // Darkened damp bands follow the falls from the lip down the
        // exposed rock face. Bake into vertex light once during loading.
        const [px,,pz]=vertex,d=advance(fall,px,pz),a=abs(runnel(fall,px,pz))
        const spread=.56*fall.width+smooth(0,fall.reach,d)*1.71
        const side=1-smooth(spread*.5,spread+2.18,a+silt(px*.55,pz*.55)*1.14)
        const reach=smooth(-4,0,d)*(1-smooth(fall.reach,fall.reach+4.4,d))
        sun*=1-.56*side*reach*smooth(.06,1.08,dist)
      }
      const seam=n<0?left!==grid&&(r.s===1120||r.s===1440||r.s===1760||r.s===2320):n>steps&&lateral!==grid&&(j===0||j===rows)
      const d=seam?(n<0?left[-n-1]:lateral[n-steps-1]):0
      if(seam&&!grid.includes(d)){
        const next=grid.findIndex(a=>a>d),side=n<0?-1:1
        const a=grid[next-1],b=grid[next]
        const lo=shoulder(r,side*(r.w+a)),hi=shoulder(r,side*(r.w+b))
        lo[1]-=smooth(23.5,32.5,r.w+a)*6;hi[1]-=smooth(23.5,32.5,r.w+b)*6
        for(let id=0;id<3;id++)vertex[id]=mix(lo[id],hi[id],(d-a)/(b-a))
      }
      if(r.s>=1600&&r.s<1760)sun*=galleryLight(r,u)
      const i=b.point(vertex,t+du,r.s/7+.032*sin(u*1.32+r.s*.11),[sun,x,y])
      const turf=smooth(123,135,r.s-LENGTH+.051*u*u)
      b.drain.push((u/r.w)*(1-.83*turf)+1.23*turf,r.s,flow[0],flow[1])
      b.chart.push(r.c,r.n,curve,clearance(r,u,vertex[1]))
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

// Generate the identical indexed meshes for both local and worker loading.
// No WebGL/WebGPU objects, textures or scene state cross the worker boundary.
export function buildSection(station,portable){
  const items=setDress(station),batches={},geometry={}
  for(const name of ['road','bark','grass','flag','board','post','gate','finish','timber','iron','masonry','arch'])batches[name]=new Batch()
  buildTerrain(batches,station,portable)
  vegetation(batches,items,portable)
  decor(batches,items)
  buildLandmarks(batches,station,SLAB,portable)
  buildBanks(batches,station,SLAB,portable)
  if(archRow.s>=station&&archRow.s<station+SLAB)buildArch(batches.arch,batches.grass,portable)
  for(const [name,batch] of Object.entries(batches)){
    if(batch.xyz.length)geometry[name]=batch.geometry(name)
  }
  return {station,geometry,instances:localInstances(items)}
}

export function sectionGroup({station,geometry,instances},materials,portable){
  const group=new T.Group()
  if(station>=480&&station<=640||station>=1120&&station<2320)for(const row of instances)if(!row.tree)row.wet=wetPlane(row)
  group.userData={station,instances,outcrops:instances.filter(t=>!t.tree&&t.radius>.26)}
  for(const [name,shape] of Object.entries(geometry)){
    const mesh=new T.Mesh(shape,materials[name])
    if(!portable){
      mesh.receiveShadow=true
      if(!['road','iron','masonry','timber','arch'].includes(name)){mesh.castShadow=true;mesh.layers.enable(2)}
    }
    // Include the lake's actual near bank in the oblique reflection.
    // The road uses only the sky environment, so cannot sample this pass.
    if(name!=='grass'&&(name!=='road'||station>=1120&&station<=1360))mesh.layers.enable(1)
    group.add(mesh)
  }
  return group
}

// The first ten seconds cover roughly 245 m. Three only prepares geometry
// in the compile camera's render list. Include the sections just around the
// bend too, then restore normal culling before the first visible frame.
export async function warmOpening(groups,viewDistance,compile){
  const restore=[]
  try{
    for(const group of groups){
      if(group.userData.station>viewDistance+3.5*SLAB)continue
      const visible=group.visible
      const culled=group.children.filter(mesh=>mesh.frustumCulled)
      restore.push({group,visible,culled})
      group.visible=true
      for(const mesh of culled)mesh.frustumCulled=false
    }
    await compile()
  }finally{
    for(const {group,visible,culled} of restore){
      group.visible=visible
      for(const mesh of culled)mesh.frustumCulled=true
    }
  }
}

// Three builds pipelines only for visible render-list entries. Include
// one mesh of each later material without uploading every remote section.
export async function warmLandmarks(scene,compile){
  const seen=new Set(),changed=new Map()
  function show(node){
    if(!changed.has(node))changed.set(node,[node.visible,node.frustumCulled])
    node.visible=true
    node.frustumCulled=false
  }
  try{
    for(const group of scene.children){
      if(group.userData.stands){
        // The spruce and granite families share materials but each LOD
        // needs its own vertex attributes. Some only appear at full speed.
        show(group)
        for(const mesh of group.children)if(!mesh.castShadow)show(mesh)
      }else if(group.userData.watercourse){
        if(!seen.has(group.material)){show(group);seen.add(group.material)}
      }else if(group.isGroup&&(group.userData.station!=null||group.userData.aviation)){
        for(const mesh of group.children){
          if(!mesh.isMesh||seen.has(mesh.material))continue
          show(group);show(mesh);seen.add(mesh.material)
        }
      }
    }
    await compile()
  }finally{
    for(const [obj,[visible,frustumCulled]] of changed)Object.assign(obj,{visible,frustumCulled})
  }
}

// One transferable array instead of cloning thousands of Three.js object
// graphs. Keep double precision for the horizon and footprint tests.
const STRIDE=30
export function packSection({station,geometry,instances}){
  const props=new Float64Array(instances.length*STRIDE)
  for(let i=0;i<instances.length;i++){
    const row=instances[i],k=i*STRIDE
    row.matrix.toArray(props,k)
    row.sphere.center.toArray(props,k+16)
    row.tint.toArray(props,k+19)
    props[k+22]=row.radius;props[k+23]=row.spread;props[k+24]=row.tall
    props[k+25]=row.station;props[k+26]=row.variant
    props[k+27]=+row.tree;props[k+28]=+row.distant;props[k+29]=row.profile
  }
  const transfer=[props.buffer],pieces=[]
  for(const [name,g] of Object.entries(geometry)){
    const attributes={}
    for(const [key,a] of Object.entries(g.attributes)){
      attributes[key]=[a.array,a.itemSize]
      transfer.push(a.array.buffer)
    }
    const index=g.index.array
    transfer.push(index.buffer)
    pieces.push({name,attributes,index,bounds:g.boundingSphere,columns:g.userData.columns})
  }
  return [{station,props,pieces},transfer]
}

export function unpackSection({station,props,pieces}){
  const geometry={},instances=[]
  for(let k=0;k<props.length;k+=STRIDE){
    const radius=props[k+22]
    instances.push({matrix:new T.Matrix4().fromArray(props,k),
      sphere:new T.Sphere(new T.Vector3().fromArray(props,k+16),radius),
      tint:new T.Color().fromArray(props,k+19),
      radius,spread:props[k+23],tall:props[k+24],station:props[k+25],
      variant:props[k+26],tree:!!props[k+27],distant:!!props[k+28],profile:props[k+29]})
  }
  for(const {name,attributes,index,bounds,columns} of pieces){
    const g=geometry[name]=new T.BufferGeometry()
    for(const [key,[array,size]] of Object.entries(attributes))g.setAttribute(key,new T.BufferAttribute(array,size))
    g.setIndex(new T.BufferAttribute(index,1))
    g.boundingSphere=new T.Sphere().copy(bounds)
    if(columns)g.userData.columns=columns
  }
  return {station,geometry,instances}
}

export function sendTrack(portable,send){
  for(let s=-SLAB;s<LOOKOUT_END;s+=SLAB)send(...packSection(buildSection(s,portable)))
}

// Stream sections during asset loading. If a browser disallows module or
// nested workers, keep completed sections and finish the rest before play.
export async function prepareTrack(portable,workerURL,sync=false){
  const sections=[]
  const next=()=>SLAB*(sections.length-1)
  if(workerURL&&!sync&&typeof Worker!=='undefined'){
    let worker,timer
    try{
      worker=new Worker(workerURL,{type:'module',name:'Eagle Pass track'})
      await new Promise((resolve,reject)=>{
        const timeout=()=>{clearTimeout(timer);timer=setTimeout(reject,10000)}
        worker.onerror=worker.onmessageerror=reject
        worker.onmessage=({data})=>{
          try{
            if(data.station!==next())throw Error('Missing track section')
            sections.push(unpackSection(data))
            if(next()>=LOOKOUT_END)resolve()
            else timeout()
          }catch(error){reject(error)}
        }
        timeout()
        worker.postMessage({type:'track',portable})
      })
    }catch(error){console.warn('Preparing remaining track locally',error?.message||'Worker unavailable')}
    finally{clearTimeout(timer);worker?.terminate()}
  }
  while(next()<LOOKOUT_END){
    if(!sync)await new Promise(resolve=>setTimeout(resolve,0))
    sections.push(buildSection(next(),portable))
  }
  return sections
}
