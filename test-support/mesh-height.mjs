// Sample indexed world-space terrain or water triangles, including the
// packed attribute arrays sent to the worker. Use the highest surface at
// overlaps. A 4 m grid keeps thousands of sample rays inexpensive.
export function heightAt(meshes){
  const cells=new Map(),cell=x=>Math.floor(x/4),key=(i,j)=>i*65536+j
  for(const mesh of meshes){
    const g=mesh.geometry??mesh
    const p=g.attributes.position.array??g.attributes.position[0]
    const ix=g.index.array??g.index
    const first=g.drawRange?.start??0,end=Math.min(ix.length,first+(g.drawRange?.count??ix.length))
    for(let k=first;k<end;k+=3){
      const a=3*ix[k],b=3*ix[k+1],c=3*ix[k+2]
      const x=p[a],z=p[a+2],dx=p[b]-x,dz=p[b+2]-z,ex=p[c]-x,ez=p[c+2]-z
      const det=dx*ez-dz*ex
      if(Math.abs(det)<1e-10)continue
      const tri={x,z,dx,dz,ex,ez,det,y:p[a+1],dy:p[b+1]-p[a+1],ey:p[c+1]-p[a+1]}
      const i1=cell(Math.max(x,p[b],p[c])),j1=cell(Math.max(z,p[b+2],p[c+2]))
      for(let i=cell(Math.min(x,p[b],p[c]));i<=i1;i++){
        for(let j=cell(Math.min(z,p[b+2],p[c+2]));j<=j1;j++){
          const id=key(i,j)
          if(!cells.has(id))cells.set(id,[])
          cells.get(id).push(tri)
        }
      }
    }
  }
  return (x,z)=>{
    let height=-Infinity
    for(const t of cells.get(key(cell(x),cell(z)))??[]){
      const u=((x-t.x)*t.ez-(z-t.z)*t.ex)/t.det
      const v=((z-t.z)*t.dx-(x-t.x)*t.dz)/t.det
      if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)height=Math.max(height,t.y+u*t.dy+v*t.ey)
    }
    return height
  }
}

// Find descending triangle edges that actually pierce the receiving
// surface above its bed. Ignore transparent fringes and detached foam.
export function contacts(g,surface,ground,channel=false){
  const {position:p,color}=g.attributes,ix=g.index.array??g.index
  const gap=i=>p.getY(i)-surface(p.getX(i),p.getZ(i))
  const hits=[]
  for(let k=0;k<ix.length;k+=3)for(let j=0;j<3;j++){
    const a=ix[k+j],b=ix[k+(j+1)%3]
    const tag=color.getZ(a)
    if(tag>3||(tag>2)!==channel||Math.min(color.getX(a),color.getX(b))<.2)continue
    const start=gap(a),end=gap(b)
    if(!Number.isFinite(start)||start<=0||end>0)continue
    const t=start/(start-end),at=(x,y)=>x+(y-x)*t
    const x=at(p.getX(a),p.getX(b)),y=at(p.getY(a),p.getY(b)),z=at(p.getZ(a),p.getZ(b))
    const bed=ground(x,z)
    if(Number.isFinite(bed)&&y>bed+.05&&Math.abs(surface(x,z)-y)<.04)hits.push([x,z])
  }
  return hits
}
