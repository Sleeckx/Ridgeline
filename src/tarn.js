import * as T from 'three/webgpu'
import {line,random,clamp,smooth,mix} from './course.js'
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
    sheet.grid(main?20:3,portable?14:23,(u,t)=>{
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
    for(let j=0;j<13;j++){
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
    if(show&&portable)frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let drawn=false
    for(const m of meshes){
      m.visible=show&&(!portable||frustum.intersectsSphere(m.geometry.boundingSphere))
      drawn||=m.visible
    }
    return drawn
  }
}
