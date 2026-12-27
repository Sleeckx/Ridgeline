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
  const normal=levels.slice(1).reverse().map(d=>-d).concat(levels)
  const offshore=[77,87,98,110,125,144,157,169,181,193,204,217,232,248,261,283,311,346,430]
  const local=new Set(normal.concat(offshore.map(u=>-u)))
  for(let d=20;d<98;d+=portable?2:1)local.add(-d)
  for(let d=12;d<55;d+=portable?3:2)local.add(d)
  const survey=[...local].sort((a,b)=>a-b)
  const rows=[]
  for(let s=-680;s<-35;s+=40)rows.push(s)
  for(let s=-35;s<=LOOKOUT_END+15;s+=s>=1370&&s<=1426?(portable?1:.75):s>=1100&&s<=1495?(portable?4:2):portable?8:4)rows.push(s)
  for(let s=LOOKOUT_END+17;s<=3180;s+=35)rows.push(s)
  const start=rows.findIndex(s=>s>=1080),end=rows.findIndex(s=>s>=1510)
  const strip=(...args)=>stripTerrain(material,normal,...args)
  return [strip(normal,rows.slice(0,start+1)),strip(survey,rows.slice(start,end+1),true),strip(normal,rows.slice(end))]
}
function stripTerrain(material,normal,offsets,rows,dense=false){
  const cols=offsets.length,g=new T.BufferGeometry(),count=cols*rows.length
  g.userData.columns=cols
  const p=new Float32Array(count*3),uv=new Float32Array(count*2),colors=new Float32Array(count*3)
  const index=[]
  for(let j=0;j<rows.length;j++){
    const s=rows[j],r=line(s),beyond=s-r.s
    for(let i=0;i<cols;i++){
      const u=offsets[i]
      const k=cols*j+i
      const sample=u=>{
        const [x,h,z]=shoulder(r,u,beyond),d=abs(u)
        const y=h-(2.1+1.4*smooth(8,19,d))*(1-smooth(25,38,d))
        return [x,y,z]
      }
      let [x,y,z]=sample(u)
      // Both boundaries share identical points and edge slopes with the
      // adjacent coarser rows. No exposed seam at the local survey.
      if(dense&&(j===0||j===rows.length-1)&&!normal.includes(u)){
        const index=normal.findIndex(q=>q>u)
        const a=normal[index-1],b=normal[index],f=(u-a)/(b-a)
        const lo=sample(a),hi=sample(b)
        ;[x,y,z]=lo.map((q,id)=>q+(hi[id]-q)*f)
      }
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
