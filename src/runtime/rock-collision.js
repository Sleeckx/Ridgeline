// One metre bins for the ford, finer bins for each unit rock. Index the
// prototype once, even if the same variant occurs on both banks.
const {floor,min,max,abs}=Math
const key=(x,z)=>floor(x)*65536+floor(z)
function cover(cells,x0,z0,x1,z1,value){
  for(let i=floor(x0);i<=x1;i++)for(let j=floor(z0);j<=z1;j++){
    const id=key(i,j),bin=cells.get(id)
    if(bin)bin.push(value)
    else cells.set(id,[value])
  }
}

function surface(geometry){
  const p=geometry.attributes.position.array,ix=geometry.index.array
  const cells=new Map(),scale=20
  let rx=0,rz=0
  for(let i=0;i<p.length;i+=3){
    rx=max(rx,abs(p[i]));rz=max(rz,abs(p[i+2]))
  }
  for(let i=0;i<ix.length;i+=3){
    const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2],x=p[a],z=p[a+2]
    cover(cells,scale*min(x,p[b],p[c]),scale*min(z,p[b+2],p[c+2]),
      scale*max(x,p[b],p[c]),scale*max(z,p[b+2],p[c+2]),i)
  }
  function height(x,z){
    const bin=cells.get(key(x*scale,z*scale))
    let h=-Infinity
    if(bin)for(const i of bin){
      const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2]
      const u=x-p[a],v=z-p[a+2],bx=p[b]-p[a],bz=p[b+2]-p[a+2]
      const cx=p[c]-p[a],cz=p[c+2]-p[a+2],det=bx*cz-bz*cx
      if(abs(det)<1e-14)continue
      const s=(u*cz-v*cx)/det,t=(v*bx-u*bz)/det
      if(s>=-1e-8&&t>=-1e-8&&s+t<=1.00000001)h=max(h,p[a+1]+s*(p[b+1]-p[a+1])+t*(p[c+1]-p[a+1]))
    }
    return h
  }
  return {rx,rz,height}
}

export function rockHeight(instances,prototype){
  const variants=new Map(),cells=new Map()
  for(const {variant,matrix,tree} of instances){
    if(tree)continue
    // The renderer applies yaw, nonuniform scale and translation. A
    // vertical ray remains vertical under the inverse instance matrix.
    const m=matrix.elements,det=m[0]*m[10]-m[2]*m[8]
    if(!det||m[5]<=0)continue
    if(!variants.has(variant))variants.set(variant,surface(prototype(variant)))
    const {rx,rz,height}=variants.get(variant)
    const dx=abs(m[0])*rx+abs(m[8])*rz,dz=abs(m[2])*rx+abs(m[10])*rz
    const x=m[12],z=m[14]
    cover(cells,x-dx,z-dz,x+dx,z+dz,{m,det,height})
  }
  return (x,z)=>{
    const rocks=cells.get(key(x,z))
    let h=-Infinity
    if(rocks)for(const {m,det,height} of rocks){
      const u=x-m[12],v=z-m[14]
      const local=height((u*m[10]-v*m[8])/det,(v*m[0]-u*m[2])/det)
      h=max(h,m[13]+m[5]*local)
    }
    return h
  }
}
