import {shoulder} from './shoulders.js'
import {clearance} from './current.js'
import {bankInset} from './wildwater.js'
import * as T from 'three/webgpu'
import {line,smooth,clamp,LOOKOUT_END} from './course.js'
import {SIZE,CELLS,CENTER_X,CENTER_Z} from './alps.js'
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
  // Denser samples only on the two spurs with tall crags. Keep the rest
  // of the 16 km apron sparse, especially behind the skyline.
  const west=new Set(normal)
  for(let d=15;d<=66;d+=portable?2:1){west.add(-d);west.add(d)}
  const spur=[...west].sort((a,b)=>a-b)
  const rows=[]
  for(let s=-680;s<-35;s+=40)rows.push(s)
  for(let s=-35;s<=LOOKOUT_END+15;){
    rows.push(s)
    const close=s>=1370&&s<=1426||s>=545&&s<=673
    const bank=s>=1100&&s<=1495||s>=1810&&s<=2300
    s+=close?(portable?1.5:1):bank?(portable?4:2):portable?8:4
  }
  for(let s=LOOKOUT_END+17;s<=3180;s+=35)rows.push(s)
  const start=rows.findIndex(s=>s>=1080),end=rows.findIndex(s=>s>=1510)
  const strip=(offsets,slice,dense=false)=>stripTerrain(material,normal,offsets,slice,dense,portable)
  const gate=q=>rows.findIndex(s=>s>=q)
  const left=gate(474),right=gate(708)
  return [strip(normal,rows.slice(0,left+1)),strip(spur,rows.slice(left,right+1),true),
    strip(normal,rows.slice(right,start+1)),strip(survey,rows.slice(start,end+1),true),
    strip(normal,rows.slice(end))]
}
function stripTerrain(material,normal,offsets,rows,dense,portable){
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
        const y=h-bankInset(r,u,(2.1+1.4*smooth(8,19,d))*(1-smooth(25,38,d)),true)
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
      colors[k*3+2]=clearance(r,u,y)
      if(i&&j)index.push(k-cols-1,k-cols,k,k-cols-1,k,k-1)
    }
  }
  g.setAttribute('position',new T.BufferAttribute(p,3))
  g.setIndex(index);g.computeVertexNormals()
  for(let k=0;k<count;k++){
    const i=3*k
    const c=k%cols
    const curvature=c&&c<cols-1?clamp((p[i-2]+p[i+4]-2*p[i+1])*.16,-1,1):0
    colors[i]=.8+.08*sin(p[i]*.32+p[i+2]*.73)
    colors[i+1]=curvature
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  const mesh=landscape(g,material)
  // The GPU submits the whole strip. Add a second index range sharing
  // the existing positions, normals and exact seams on both ends. Retain
  // every other dense bank meridian so distant falls still meet rock.
  if(!portable){
    const far=[]
    const keep=offsets.map((u,i)=>i).filter(i=>!dense||normal.includes(offsets[i])||i%3===0)
    const rowIndices=[0]
    for(let i=1;i<rows.length-1;i++){
      if(rows[i]-rows[rowIndices.at(-1)]>=(dense?4:9))rowIndices.push(i)
    }
    rowIndices.push(rows.length-1)
    for(let j=1;j<rowIndices.length;j++)for(let i=1;i<keep.length;i++){
      const lo=rowIndices[j-1]*cols,hi=rowIndices[j]*cols,left=keep[i-1],right=keep[i]
      far.push(lo+left,hi+left,hi+right,lo+left,hi+right,lo+right)
    }
    g.setIndex(index.concat(far))
    g.setDrawRange(0,index.length)
    mesh.userData.range={start:rows[0],end:rows.at(-1),full:index.length,far:far.length,farColumns:keep.length}
  }
  return mesh
}
export function rangeDetail(meshes,station,quality){
  for(const mesh of meshes){
    const r=mesh.userData.range
    if(!r)continue
    const distance=max(r.start-station,station-r.end)
    const threshold=quality==='High'?580:quality==='Speed'?265:354
    const far=distance>threshold+(r.distant?0:45)
    r.distant=far
    mesh.geometry.setDrawRange(far?r.full:0,far?r.far:r.full)
  }
}
