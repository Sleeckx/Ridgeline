const {min,max,ceil,floor,abs}=Math

export function survey({west,north,width,length,ppm}){
  const W=width*ppm,H=length*ppm
  const field=(v=0)=>new Float32Array(W*H).fill(v)
  const level=field(-1e4),bed=field(-1e4),station=field()
  const top=field(-1e4),bottom=field(1e4),changed=[]
  const blockers=field(-1e4)

  // Top-down triangle coverage at texel centres. A per-boulder interval keeps
  // open water under overhanging rock and excludes submerged faces from foam.
  function raster(geometry,material,matrix=null){
    const pos=geometry.attributes.position,uv=geometry.attributes.uv
    const X=new Float32Array(pos.count),Y=new Float32Array(pos.count),Z=new Float32Array(pos.count)
    const m=matrix?.elements
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      X[i]=((m?m[0]*x+m[8]*z+m[12]:x)-west)*ppm-.5
      Y[i]=m?m[5]*y+m[13]:y
      Z[i]=(-(m?m[2]*x+m[10]*z+m[14]:z)-north)*ppm-.5
    }
    const ids=geometry.index.array,n=min(ids.length,geometry.drawRange.count)
    for(let i=0;i<n;i+=3){
      const a=ids[i],b=ids[i+1],c=ids[i+2]
      const x=X[a],z=Z[a],dx=X[b]-x,dz=Z[b]-z,ex=X[c]-x,ez=Z[c]-z
      const l=max(0,ceil(min(x,X[b],X[c]))),r=min(W-1,floor(max(x,X[b],X[c])))
      const lo=max(0,ceil(min(z,Z[b],Z[c]))),hi=min(H-1,floor(max(z,Z[b],Z[c])))
      if(l>r||lo>hi)continue
      const det=dx*ez-ex*dz
      if(abs(det)<1e-8)continue
      const du=ez/det,dv=-dz/det
      for(let j=lo;j<=hi;j++){
        let u=((l-x)*ez-(j-z)*ex)/det,v=((j-z)*dx-(l-x)*dz)/det
        for(let k=j*W+l,end=j*W+r;k<=end;k++,u+=du,v+=dv){
          if(u< -1e-6||v< -1e-6||u+v>1.000001)continue
          const h=Y[a]+u*(Y[b]-Y[a])+v*(Y[c]-Y[a])
          if(material==='surface'){
            level[k]=h
            station[k]=((1-u-v)*uv.getY(a)+u*uv.getY(b)+v*uv.getY(c))/.108
          }else if(material==='stone'){
            blockers[k]=max(blockers[k],h)
            if(top[k]===-1e4)changed.push(k)
            top[k]=max(top[k],h);bottom[k]=min(bottom[k],h)
          }else{
            blockers[k]=max(blockers[k],h)
            if(material!=='overhang'&&(material!=='arch'||h<=level[k]+2.5))bed[k]=max(bed[k],h)
          }
        }
      }
    }
    for(const k of changed){
      if(bottom[k]<level[k]+.055)bed[k]=max(bed[k],top[k])
      top[k]=-1e4;bottom[k]=1e4
    }
    changed.length=0
  }
  return {raster,level,station,bed,blockers}
}

export function shoreDistances(cells,banks,W){
  // Euclidean shoreline distance, including isolated islands and boulders.
  for(const i of cells)banks[i]=min(banks[i-1]+1,banks[i-W]+1,banks[i-W-1]+1.414,banks[i-W+1]+1.414)
  for(let n=cells.length-1;n>=0;n--){
    const i=cells[n]
    banks[i]=min(banks[i],banks[i+1]+1,banks[i+W]+1,banks[i+W-1]+1.414,banks[i+W+1]+1.414)
  }
}
