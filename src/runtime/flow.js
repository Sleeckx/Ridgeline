// Steady open-channel flow on a surveyed strip. Each cell has three
// possible exits into the next cross-section. Fill hollows to the lowest
// downstream spill elevation, then divide the incoming discharge by
// available hydraulic head. High obstacles cast dry wakes. A completely
// obstructed reach fills until it overtops the lowest point on the dam.
// Units are metres, seconds and cubic metres per second.
const {sqrt,cbrt,min,max}=Math,g=9.81
export function solveFlow(bed,width,dx,dz,inflow){
  const n=bed.length,level=new Float64Array(n),flux=new Float64Array(n)
  const speed=new Float64Array(n),lateral=new Float64Array(n)
  flux.set(inflow)
  for(let k=n-1;k>=0;k--){
    const j=k+width,i=k%width
    if(j>=n){level[k]=bed[k];continue}
    const sill=min(level[j],i?level[j-1]:Infinity,i+1<width?level[j+1]:Infinity)
    level[k]=max(bed[k],sill+.0025*dz)
  }
  const weights=new Float64Array(3)
  for(let k=0;k<n-width;k++){
    if(flux[k]===0)continue
    const j=k+width,i=k%width
    const depth=cbrt((flux[k]/dx)**2/g)
    const head=level[k]+depth
    let sum=0,drop=0
    for(let d=-1;d<=1;d++){
      const delta=i+d<0||i+d>=width?0:max(0,head-level[j+d])
      // Broad-crested weir law Q proportional to h^(3/2), with
      // less conveyance on the two longer, diagonal paths.
      const w=delta*sqrt(delta)*(d===0?1:.27*dz/Math.hypot(dx,dz))
      weights[d+1]=w;sum+=w
      drop+=delta*w
    }
    speed[k]=sqrt(2*g*drop/sum)
    lateral[k]=(weights[2]-weights[0])/sum
    for(let d=-1;d<=1;d++){
      if(weights[d+1])flux[j+d]+=flux[k]*weights[d+1]/sum
    }
  }
  speed.copyWithin(n-width,n-2*width,n-width)
  return {level,flux,speed,lateral}
}
