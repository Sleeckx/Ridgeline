import {shoulder} from './shoulders.js'
import * as T from 'three/webgpu'
import {line,smooth,clamp,LOOKOUT_END} from './course.js'
import {SUN,SIZE,CELLS,CENTER_X,CENTER_Z} from './alps.js'
const {abs,sin,cos,max,min}=Math

function landscape(geometry,material){
  geometry.computeBoundingSphere()
  const mesh=new T.Mesh(geometry,material)
  mesh.layers.enable(1)
  mesh.renderOrder=material.name==='massif'?500:450
  return mesh
}
export function outerRange(field,material){
  const g=new T.BufferGeometry(),n=field.xyz.length/3,st=new Float32Array(n*2)
  g.userData.columns=CELLS+1
  for(let i=0;i<n;i++){
    st[2*i]=(field.xyz[3*i]-CENTER_X)/SIZE+.5
    st[2*i+1]=(field.xyz[3*i+2]-CENTER_Z)/SIZE+.5
  }
  g.setAttribute('position',new T.BufferAttribute(field.xyz,3))
  g.setAttribute('normal',new T.BufferAttribute(field.normals,3))
  g.setAttribute('color',new T.BufferAttribute(field.info,3))
  g.setAttribute('uv',new T.BufferAttribute(st,2))
  g.setIndex(new T.BufferAttribute(field.indices,1))
  return landscape(g,material)
}
// A continuous underskirt fills the inner aperture of the 16 km grid. At the
// outer seam its walls descend below the deepest possible floor of the valley.
export function skirt(material,portable=false){
  const levels=portable?[0,4,8,11,16,23,28,34,41,49,60,74,96,132,215,356,568]:[0,4,7,10,13,16,19,23,26,29,32,35,39,44,50,58,68,82,104,133,164,217,310,434,568]
  const cols=levels.length*2-1,rows=[]
  for(let s=-680;s<-35;s+=40)rows.push(s)
  for(let s=-35;s<=LOOKOUT_END+15;s+=portable?8:4)rows.push(s)
  for(let s=LOOKOUT_END+17;s<=3180;s+=35)rows.push(s)
  const g=new T.BufferGeometry(),count=cols*rows.length
  g.userData.columns=cols
  const p=new Float32Array(count*3),uv=new Float32Array(count*2),colors=new Float32Array(count*3)
  const index=[]
  for(let j=0;j<rows.length;j++){
    const s=rows[j],r=line(s),beyond=s-r.s
    for(let i=0;i<cols;i++){
      const df=i-levels.length+1,side=Math.sign(df),d=levels[abs(df)]
      const k=cols*j+i
      const u=side*d
      const [x,h,z]=shoulder(r,u,beyond)
      const y=h-(2.1+1.4*smooth(8,19,d))*(1-smooth(25,38,d))
      p.set([x,y,z],k*3);uv.set([x*.183,z*.183],k*2)
      if(i&&j)index.push(k-cols-1,k-cols,k,k-cols-1,k,k-1)
    }
  }
  g.setAttribute('position',new T.BufferAttribute(p,3))
  g.setIndex(index);g.computeVertexNormals()
  const n=g.attributes.normal.array
  for(let k=0;k<count;k++){
    const i=3*k,v=n[i]*SUN[0]+n[i+1]*SUN[1]+n[i+2]*SUN[2]
    const c=k%cols
    const curvature=c&&c<cols-1?clamp((p[i-2]+p[i+4]-2*p[i+1])*.16,-1,1):0
    colors.set([.8+.08*sin(p[i]*.32+p[i+2]*.73),curvature,v],i)
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  return landscape(g,material)
}
