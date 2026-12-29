import * as T from './runtime/model-lib.js'
import {db as Fn, Cb as attribute, Lb as uv, kb as output, ib as vec4, hb as vec3, Ab as smoothstep, xb as mix,
  gb as vec2, Kb as positionWorld, Nb as texture, jb as uniform, pmremTexture} from './runtime/landscape.js'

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
// Use the physical material's own radiance, irradiance and clearcoat
// directions. In particular the reflected eye in a puddle is a different
// camera from the player's eye. Rough cloth keeps the filtered sky, while
// polished metal and the goggles resolve mountains and the ground below.
function alpineLight(mat,a,mirrors,tex){
  const horizon=uniform(new T.Vector3())
  mat.userData.horizon=horizon
  mat.envNode=Fn(({context})=>{
    const ray=context.getUV(),rough=context.getTextureLevel()
    const broad=pmremTexture(a.environment.texture,ray,rough)
    // The diffuse convolution has no distinct reflected features.
    if(rough.isConstNode)return broad
    const groundDistance=positionWorld.y.sub(horizon.x).max(.08).div(ray.y.negate().max(.09)).min(14)
    const groundUV=positionWorld.xz.add(ray.xz.mul(groundDistance)).mul(.38)
    const earth=texture(tex.dirt,groundUV).level(rough.mul(5).add(2)).rgb
    const floor=mix(earth,vec3(.265,.145,.081),horizon.y).mul(a.machineLight.mul(1.3).add(.45))
    const ridge=mirrors.reflected(positionWorld,ray,vec2(0))
    const ambient=mix(floor,ridge,smoothstep(-.19,.02,ray.y))
    const covered=mix(ambient,vec3(.105,.077,.064),horizon.z)
    return mix(broad,covered,smoothstep(.15,.64,rough).oneMinus().mul(.89))
  })()
}

export function machineSurface(a,portable,mirrors,tex){
  if(portable)return {name:'machine',userData:{}}
  const mat=new T.MeshPhysicalNodeMaterial()
  mat.name='machine'
  const color=attribute('color','vec3'),finish=uv()
  const rough=finish.x.clamp(.085,.97),metal=finish.y.clamp(0,1)
  const painted=smoothstep(.32,.54,rough).oneMinus().mul(smoothstep(.24,.5,metal).oneMinus())
  const fabric=smoothstep(.64,.83,rough).mul(smoothstep(.02,.18,metal).oneMinus())
  // Grain is in each part's rest space. Hardware mip selection averages
  // detail smaller than a pixel, including as the wheels rotate at speed.
  if(mirrors&&tex){
    const local=attribute('position','vec3')
    const sample=local.xy.add(local.z.mul(vec2(.73,.61)))
    const grain=texture(tex.iron,sample.mul(vec2(1.94,.69))).r.sub(.41)
    const textile=texture(tex.blocks,sample.mul(2.57)).b.sub(.5)
    mat.colorNode=color.mul(grain.mul(.27).mul(metal).add(textile.mul(fabric).mul(.44)).add(1))
    mat.roughnessNode=rough.add(grain.mul(.096).mul(metal)).clamp(.082,.97)
    alpineLight(mat,a,mirrors,tex)
  }else{
    mat.colorNode=color
    mat.roughnessNode=rough
  }
  // Tyre soil and water already modify the wheel's own roughness. Leave
  // rubber, cloth, and anodised surfaces out of the paint's clear layer.
  mat.metalnessNode=metal
  mat.clearcoatNode=painted.mul(.56)
  mat.clearcoatRoughnessNode=rough.mul(.36).add(.064)
  mat.sheenNode=color.mul(fabric).mul(.23)
  mat.sheenRoughnessNode=rough.max(.5)
  mat.outputNode=Fn(()=>vec4(output.rgb.mul(a.cloudLight(positionWorld)),1))()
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
