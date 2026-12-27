import * as T from 'three/webgpu'
import {GORGE_Y,falls,streamY,riverWidth,bankXZ} from './wildwater.js'
import {line,random,clamp,smooth,mix,SPAN,RIVER} from './course.js'
import {shoulder} from './shoulders.js'
import {LAKE_Y,cascades} from './basin.js'

const {sin,cos,abs,min,max,sqrt,PI}=Math
class MeshBuilder{
  constructor(){this.xyz=[];this.st=[];this.data=[];this.ix=[]}
  write(point,u,v,r,g,b){
    this.xyz.push(...point);this.st.push(u,v);this.data.push(r,g,b)
    return this.xyz.length/3-1
  }
  grid(w,h,create,flip=false){
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const k=create(i/w,j/h)
      if(i&&j){
        const a=k-w-2,b=k-w-1,d=k-1
        if(flip)this.ix.push(a,k,b,a,d,k)
        else this.ix.push(a,b,k,a,k,d)
      }
    }
  }
  mesh(material){
    const g=new T.BufferGeometry()
    for(const [name,array,size] of [['position',this.xyz,3],['uv',this.st,2],['color',this.data,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,size))
    g.setIndex(this.ix);g.computeVertexNormals();g.computeBoundingSphere()
    return new T.Mesh(g,material)
  }
}

function waterPlane(material,portable){
  const lake=new MeshBuilder()
  lake.grid(portable?42:77,portable?65:104,(i,j)=>{
    const s=1158+j*246
    const start=4.4+smooth(1362,1378,s)*8
    const d=mix(start,238,i*(.34+.66*i))
    const [x,y,z]=shoulder(line(s),-d)
    return lake.write([x,LAKE_Y,z],x*.061,z*.061,clamp((LAKE_Y-y)/10,0,1.25),clamp(d/49),clamp((s-1158)/246))
  },true)
  const lakeMesh=lake.mesh(material)
  lakeMesh.renderOrder=90
  return lakeMesh
}
// Positive advance is outwards from the cliff face. Width is along its rim.
export function lipPoint(f,u,drop,advance){
  return [f.x+advance*f.nx+u*f.nz,f.y-drop,f.z+advance*f.nz-u*f.nx]
}
// Parabolic water trajectories fall over two shelves, splitting into
// cords with different initial speeds and turbulence. UV.y is fall time.
function curtain(f,material,portable){
  const sheet=new MeshBuilder(),next=random(128+f.s)
  const size=f.width/4.15
  function ribbon(start,length,distance,origin,width,progress,seed,main){
    const life=sqrt(2*length/9.81)
    const drift=(next()-.5)*(main?.66:2.86)*size
    const wave=next()*6.28
    const bias=next()*.39
    const extra=f.group!==undefined
    sheet.grid(main?(extra?15:20):extra?2:3,portable?(extra?10:14):extra?16:23,(u,t)=>{
      const drop=start+length*t*t
      const dx=progress*t+.13*sin(t*16+u*2+seed)
      const fan=mix(1,.64+1.12*t,t)+.13*sin(wave+14*t)+.18*seed*cos(t*28+seed*3)
      const across=origin+drift*t+(u-.5)*width*fan+sin(t*12+wave)*.37*t*t
      const crinkle=.31*sin(across*4.9+wave+t*7)+.123*cos(across*12.7+t*16)+.09*t*cos(31*t+wave)
      const p=lipPoint(f,across,drop,distance+dx+crinkle)
      const edge=sin(u*PI)
      const plume=smooth(.62,1,t)
      return sheet.write(p,across*.878+seed,life*t+bias,clamp(edge*(main?1.38:.79)),plume,main?.99:.48+.32*seed)
    })
  }
  for(let stage=0;stage<2;stage++){
    const start=stage?.371*f.h:-.06
    const length=f.h*(stage?.65:.425)
    const speed=(stage?.603:.407)*f.reach
    const origin=stage?.4*f.reach:-.28
    const width=stage?4.21:2.95
    ribbon(start,length,origin,0,width*size,speed,.4,true)
    for(let j=0;j<(f.group?(portable?5:9):13);j++){
      const seed=next()
      const center=(next()-.5)*(width+1.84)*size
      ribbon(start,length,origin+next()*.56,center,(.14+.68*next())*size,speed*(.71+next()*.64),seed,false)
    }
  }
  const mesh=sheet.mesh(material)
  mesh.renderOrder=84;mesh.layers.enable(1)
  return mesh
}
export function createTarn(scene,materials,portable){
  const meshes=[waterPlane(materials.lake,portable)]
  for(const f of cascades)meshes.push(curtain(f,materials.spill,portable))
  for(const m of meshes){m.visible=false;m.userData.watercourse=true;scene.add(m)}
  const frustum=new T.Frustum(),vp=new T.Matrix4()
  return (s,camera)=>{
    const show=s>740&&s<1580
    if(show)frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem)
    let drawn=false
    for(const m of meshes){
      m.visible=show&&frustum.intersectsSphere(m.geometry.boundingSphere)
      drawn||=m.visible
    }
    return drawn
  }
}

// A surface following the banks in trail coordinates. Tangent flow and
// whitewater are stored per vertex, saving a river-bed lookup in the shader.
// Reuse the lake and spill pipelines for all eleven waterfalls.
function flowSurface(material,portable,start,finish,gorge){
  const water=new MeshBuilder()
  const rows=Math.ceil((finish-start)/(portable?2:1))
  water.grid(portable?18:32,rows,(i,j)=>{
    const s=mix(start,finish,j),r=line(s),width=riverWidth(s)
    const d=gorge?mix(-77,48,i):mix(-r.w-.24,-width-2,i)
    const [x,z]=bankXZ(r,d),h=gorge?GORGE_Y:streamY(s)
    const bed=shoulder(r,d)[1]
    const depth=clamp((h-bed)*.29,0,1.08)
    let wake=gorge?0:smooth(.11,.34,streamY(s-1)-h)*.59
    for(const f of falls){
      if(abs(s-f.s)>24)continue
      const dx=x-f.x-f.nx*f.reach,dz=z-f.z-f.nz*f.reach
      wake=max(wake,1-smooth(1.7,f.width*1.52,sqrt(dx*dx+dz*dz)))
    }
    const crest=gorge?0:sin(d*2.9+s*1.3)*cos(.48*s+d)*(.047+wake*.127)
    return water.write([x,h+crest,z],d*.125,s*.108,depth,wake,gorge?1.5:2.5)
  },!gorge)
  const mesh=water.mesh(material);mesh.renderOrder=90
  return mesh
}
export function createWildWater(scene,materials,portable){
  const rows=[]
  function add(mesh,start,stop){
    mesh.visible=false
    mesh.userData.watercourse=true
    rows.push({mesh,start,stop})
    scene.add(mesh)
  }
  add(flowSurface(materials.lake,portable,...SPAN,true),330,728)
  for(let start=RIVER[0]-8;start<RIVER[1]+8;start+=80){
    const end=min(start+80,RIVER[1]+8)
    add(flowSurface(materials.lake,portable,start,end,false),start-186,end+32)
  }
  for(const f of falls)add(curtain(f,materials.spill,portable),f.s-235,f.s+57)
  const vp=new T.Matrix4(),frustum=new T.Frustum()
  return (s,camera,pan=false)=>{
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem)
    let visible=0
    for(const {mesh,start,stop} of rows){
      mesh.visible=s>=start&&s<=stop+(pan?154:0)&&frustum.intersectsSphere(mesh.geometry.boundingSphere)
      if(mesh.visible)visible++
    }
    return visible
  }
}
