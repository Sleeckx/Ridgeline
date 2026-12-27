import * as T from 'three/webgpu'
import {line,pos,verge,mix,smooth,clamp,LOOKOUT_END} from './course.js'
import {SUN,SIZE,CENTER_X,CENTER_Z} from './alps.js'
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
  const levels=portable?[0,11,16,23,30,46,74,119,215,356,568]:[0,5,11,15,19,23,29,37,48,64,87,120,164,217,310,434,568]
  const cols=levels.length*2-1,rows=[]
  for(let s=-680;s<-35;s+=40)rows.push(s)
  for(let s=-35;s<=LOOKOUT_END+15;s+=portable?8:4)rows.push(s)
  for(let s=LOOKOUT_END+17;s<=3180;s+=35)rows.push(s)
  const g=new T.BufferGeometry(),count=cols*rows.length
  const p=new Float32Array(count*3),uv=new Float32Array(count*2),colors=new Float32Array(count*3)
  const index=[]
  for(let j=0;j<rows.length;j++){
    const s=rows[j],r=line(s),beyond=s-r.s
    for(let i=0;i<cols;i++){
      const df=i-levels.length+1,side=Math.sign(df),d=levels[abs(df)]
      const k=cols*j+i
      const u=side*d
      const onRidge=pos(r,u,verge(r,side*min(d,34)))
      const bend=smooth(15,76,d)
      const x=mix(onRidge[0],r.x+u,bend),z=mix(onRidge[2],r.z,bend)-beyond
      const rolling=sin(x*.057+z*.037)*3.2+sin(x*.028-z*.065)*9.1+cos(z*.0081-x*.017)*13
      const valley=r.h+(side===1?1:-1)*d*.55+rolling
      let y=mix(onRidge[1]-1.51,valley,smooth(24,62,d))
      y-=max(0,d-59)*(.45+.96*smooth(95,315,d))+(side===1?1.12:.45)*max(0,d-97)
      y-=smooth(23,340,abs(beyond))*1310
      y-=smooth(322,550,d)*820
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
