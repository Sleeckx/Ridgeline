import * as T from 'three/webgpu'
import {Fn,attribute,uv,output,vec4,vec3,smoothstep,mix} from 'three/tsl'

// Physical dimensions are metres, +Y is up, -Z is the front of the bike.
// A mesh spans one rigid part. Vertex UVs store roughness and metallic weight.
const axis=new T.Vector3(0,1,0),temp=new T.Vector3(),v=new T.Vector3(),m=new T.Matrix4(),n=new T.Matrix3()
const q=new T.Quaternion(),e=new T.Euler(),t=new T.Vector3()
const cube=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,14,9)
export const ORANGE=0xf95c0c,INK=0x1b1b20,RUBBER=0x211e1a,STEEL=0x9ca5ae,ALLOY=0x46484f,IVORY=0xe7e5df
export class Fabrication{
  constructor(){this.xyz=[];this.color=[];this.indices=[];this.st=[];this.normal=[]}
  geometry(source,color,rough=.63,metal=.01){
    const c=new T.Color(color)
    const {position,normal}=source.attributes,index=source.index.array,base=this.xyz.length/3
    n.getNormalMatrix(m)
    for(let i=0;i<position.count;i++){
      temp.fromBufferAttribute(position,i).applyMatrix4(m)
      this.xyz.push(temp.x,temp.y,temp.z)
      temp.fromBufferAttribute(normal,i).applyMatrix3(n).normalize()
      this.normal.push(temp.x,temp.y,temp.z)
      this.color.push(c.r,c.g,c.b);this.st.push(rough,metal)
    }
    for(let j=0;j<index.length;j++)this.indices.push(base+index[j])
    return this
  }
  shaped(g,at,scale,rotation,color,rough,metal){
    t.set(...at);q.setFromEuler(e.set(...rotation));v.set(...scale)
    m.compose(t,q,v)
    return this.geometry(g,color,rough,metal)
  }
  box(at,scale,color,rotation=[0,0,0],rough,metal){return this.shaped(cube,at,scale,rotation,color,rough,metal)}
  oval(at,axes,color,rotation=[0,0,0],rough,metal){return this.shaped(sphere,at,axes,rotation,color,rough,metal)}
  rod(start,end,radius,color,top=radius,rough=.48,metal=.14,sides=8){
    const a=new T.Vector3(...start),b=new T.Vector3(...end)
    t.lerpVectors(a,b,.5)
    v.subVectors(b,a)
    const length=v.length()
    q.setFromUnitVectors(axis,v.normalize())
    m.compose(t,q,v.set(1,length,1))
    return this.geometry(new T.CylinderGeometry(top,radius,1,sides),color,rough,metal)
  }
  ring(at,major,tube,color,rough,metal,sides=36,profile=7,rotation=[0,Math.PI/2,0]){
    return this.shaped(new T.TorusGeometry(major,tube,profile,sides),at,[1,1,1],rotation,color,rough,metal)
  }
  // Sweep elliptical sections along +Y (clothing, helmet) or +Z (bodywork).
  // Ring centres may lean and the cross-sections may be flattened or squared.
  shell(rows,color,rough=.48,metal=.01,alongZ=false,sides=16,power=.85){
    const points=[],indices=[]
    const signed=x=>Math.sign(x)*Math.abs(x)**power
    for(let i=0;i<rows.length;i++){
      const [x,y,z,rx,ry]=rows[i]
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides,h=ry*signed(Math.sin(a))
        points.push(x+rx*signed(Math.cos(a)),alongZ?y+h:y,alongZ?z:z+h)
        if(i){
          const p=i*sides+j,r=i*sides+(j+1)%sides
          if(alongZ)indices.push(p-sides,r-sides,r,p-sides,r,p)
          else indices.push(p-sides,p,r,p-sides,r,r-sides)
        }
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setIndex(indices);geo.computeVertexNormals()
    m.identity()
    return this.geometry(geo,color,rough,metal)
  }
  build(){
    const g=new T.BufferGeometry()
    for(const [key,data,width] of [['position',this.xyz,3],['normal',this.normal,3],['color',this.color,3],['uv',this.st,2]]){
      g.setAttribute(key,new T.Float32BufferAttribute(data,width))
    }
    g.setIndex(this.indices);g.computeBoundingSphere()
    return g
  }
}
export function machineSurface(a,portable){
  if(portable)return {name:'machine',userData:{}}
  const mat=new T.MeshPhysicalNodeMaterial()
  mat.name='machine'
  const color=attribute('color','vec3')
  const tread=smoothstep(1.1,1.9,uv().y),mud=tread.mul(a.tyreTrail.w)
  mat.colorNode=mix(color,color.mul(.35).add(vec3(.079,.029,.008)),mud)
  mat.roughnessNode=uv().x.sub(mud.mul(.57))
  mat.metalnessNode=uv().y.sub(tread.mul(2))
  // Only painted plastics and lacquer receive the thin secondary highlight.
  // The uncoated visor, metals, tyres and jersey retain their own BRDF.
  const painted=smoothstep(.35,.52,uv().x).oneMinus().mul(smoothstep(.23,.5,uv().y).oneMinus())
  mat.clearcoatNode=painted.mul(.29)
  mat.clearcoatRoughnessNode=uv().x.mul(.39).add(.105)
  mat.emissiveNode=color.mul(.09)
  mat.outputNode=Fn(()=>{
    const diffuse=mix(vec3(.74,.82,.97),vec3(1),a.machineLight)
    return vec4(output.rgb.mul(a.cloudLight(a.eye)).mul(diffuse),1)
  })()
  return mat
}
export function part(group,geometry,mat){
  const mesh=new T.InstancedMesh(geometry,mat,1)
  mesh.frustumCulled=false;mesh.visible=false
  mesh.setColorAt(0,new T.Color(1,1,1))
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh)
  return mesh
}
export function posePart(mesh,matrix){
  mesh.visible=true
  mesh.setMatrixAt(0,matrix)
  mesh.instanceMatrix.needsUpdate=true
}
