import * as T from './model-lib.js'

const {sin,cos,hypot}=Math
export const tau=Math.PI*2
const colours=new Map()

// Shared indexed, closed profiles. Colours below are painted in sRGB.
export class Model {
  points=[]
  colors=[]
  index=[]
  point(x,y,z,paint,shade=1){
    let c=colours.get(paint)
    if(!c){c=new T.Color(paint);colours.set(paint,c)}
    this.colors.push(c.r*shade,c.g*shade,c.b*shade)
    return this.points.push(x,y,z)/3-1
  }
  join(a,b,reverse=false){
    if(reverse){const t=a;a=b;b=t}
    const n=Math.max(a.length,b.length)
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      const u=a[i%a.length],v=a[j%a.length],q=b[i%b.length],r=b[j%b.length]
      if(q!==r)this.index.push(u,q,r)
      if(u!==v)this.index.push(u,r,v)
    }
  }
  oval(x,y,z,rx,ry,rz,paint,n=6,rows=2,rough=0){
    let prev=[this.point(x,y-ry,z,paint,.6)]
    for(let j=1;j<=rows;j++){
      const a=Math.PI*(j/(rows+1)-.5),ring=[]
      for(let i=0;i<n;i++){
        const t=tau*i/n, r=cos(a)*(1+rough*sin(4.3*i+2.7*j))
        ring.push(this.point(x+rx*cos(t)*r,y+ry*(sin(a)+rough*cos(i*7+j)),z+rz*sin(t)*r,paint,.87+.13*sin(a)))
      }
      this.join(prev,ring)
      prev=ring
    }
    this.join(prev,[this.point(x,y+ry,z,paint)])
  }
  // Sweep a closed elliptical section along an arbitrary axis.
  rod(a,b,ra,rb,c,n=5,aspect=1){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const len=hypot(dx,dy,dz),xz=hypot(dx,dz)
    const ux=xz?dz/xz:1,uz=xz?-dx/xz:0
    const vx=-uz*dy/len,vy=(uz*dx-ux*dz)/len,vz=ux*dy/len
    const ring=(p,r)=>{
      if(!r)return [this.point(...p,c)]
      const row=[]
      for(let i=0;i<n;i++){
        const t=tau*i/n,u=r*cos(t),v=r*sin(t)*aspect
        row.push(this.point(p[0]+u*ux+v*vx,p[1]+v*vy,p[2]+u*uz+v*vz,c))
      }
      return row
    }
    const start=ring(a,ra),end=ring(b,rb)
    this.join(start,end)
    if(ra)this.join([this.point(...a,c)],start)
    if(rb)this.join(end,[this.point(...b,c)])
  }
  geometry(flat=false){
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    mesh.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    mesh.setIndex(this.index)
    const g=flat?mesh.toNonIndexed():mesh
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

export function instances(group,name,geometry,material,capacity,cast=true){
  const mesh=new T.InstancedMesh(geometry,material,capacity)
  mesh.count=0
  mesh.name=name
  mesh.receiveShadow=true
  mesh.castShadow=cast
  // Active ranges are selected by station before uploading the prefix.
  mesh.frustumCulled=false
  group.add(mesh)
  return mesh
}
export function commit(mesh,count){
  mesh.visible=!!count
  mesh.count=count
  if(!count)return
  const attr=mesh.instanceMatrix
  if(attr.updateRanges.length)attr.updateRanges[0].count=Math.max(attr.updateRanges[0].count,count*16)
  else attr.addUpdateRange(0,count*16)
  attr.needsUpdate=true
}
