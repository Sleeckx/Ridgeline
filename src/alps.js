// The visual mountain grid has its own metre-space origin. No course or physics
// code imports this module. Positive Y is up, the finish is along negative Z.
export const SIZE=16000, CENTER_X=-18, CENTER_Z=-1090, CELLS=160, MAP=1024
export const SUN_AZIMUTH=-1.291, SUN_ELEVATION=.267
export const SUN=[Math.sin(SUN_AZIMUTH)*Math.cos(SUN_ELEVATION),Math.sin(SUN_ELEVATION),-Math.cos(SUN_AZIMUTH)*Math.cos(SUN_ELEVATION)]
export const clamp01=v=>Math.min(1,Math.max(0,v))
export const mix=(a,b,k)=>a+(b-a)*k
export function ramp(a,b,x){const k=clamp01((x-a)/(b-a));return k*k*(3-2*k)}
const {abs,sin,cos,min,max,sqrt,floor,PI}=Math
// More samples face the downhill sightlines. All four edges hit the 16 km square.
export function gridXZ(i,j){
  const u=i/CELLS*2*PI
  let a=u-.49*sin(u)
  const t=j/CELLS
  // Break regular radial spokes without moving seams or folding triangles.
  a+=.0032*sin(j*.91+3*u)*sin(PI*t)*sin(2*u)**2
  let x=sin(a),z=-cos(a)
  const d=SIZE*.5/max(abs(x),abs(z))
  const k=t+.048*sin(t*PI*2)
  return [CENTER_X+x*mix(185,d,k),CENTER_Z+z*mix(1385,d,k)]
}
// Each grid node is packed as 1/4 m elevation, normal X and Z, curvature and sun visibility.
export function unpackMassif(buffer){
  const stride=CELLS+1,N=stride**2
  if(buffer.byteLength!==N*6)throw Error('Mountain surface is incomplete')
  const view=new DataView(buffer)
  const xyz=new Float32Array(N*3),info=new Float32Array(N*3),normals=new Float32Array(N*3)
  const indices=[]
  for(let j=0;j<=CELLS;j++)for(let i=0;i<=CELLS;i++){
    const slot=j*stride+i,offset=slot*6
    const [x,z]=gridXZ(i,j)
    const y=view.getInt16(offset,true)*.25
    const nx=view.getUint8(offset+2)/127.5-1,nz=view.getUint8(offset+3)/127.5-1
    xyz.set([x,y,z],slot*3)
    normals.set([nx,sqrt(max(.00001,1-nx*nx-nz*nz)),nz],slot*3)
    info.set([view.getUint8(offset+4)/255,view.getUint8(offset+5)/255,y],slot*3)
    if(i>0&&j>0){
      const a=slot-stride-1,b=slot-stride,c=slot,d=slot-1
      // Connect along the ridge so the silhouette does not average away aretes.
      if(xyz[3*a+1]+xyz[3*c+1]>xyz[3*b+1]+xyz[3*d+1])indices.push(a,b,c,a,c,d)
      else indices.push(a,b,d,b,c,d)
    }
  }
  return {xyz,normals,info,indices:new Uint16Array(indices)}
}
// Real angular silhouette derived from the exact vertex strip, not a sampled image.
// Only local maxima can contribute. Two near/far ranges avoid a near peak clipping
// a distant snow cap when the rider moves through the valley.
export function createHorizon(field){
  const n=CELLS+1,bins=192,crest=[]
  const a=field.xyz
  for(let j=2;j<n;j++)for(let i=0;i<CELLS;i++){
    const k=3*(j*n+i)
    if(a[k+1]<-10)continue
    if(j<n-1&&a[k+1]<a[k-3*n+1]&&a[k+1]<a[k+3*n+1])continue
    if(j%2&&a[k+1]<a[k-3*n+1]-120)continue
    crest.push(a[k],a[k+1],a[k+2])
  }
  const elevation=new Array(bins).fill(0),heights=new Array(bins).fill(0),range=new Array(bins).fill(1)
  let lastX=1e5,lastY=1e5,lastZ=1e5
  return (x,y,z)=>{
    if((x-lastX)**2+(z-lastZ)**2+(y-lastY)**2>9){
      lastX=x;lastY=y;lastZ=z
      elevation.fill(-.15);heights.fill(-900);range.fill(2000)
      for(let k=0;k<crest.length;k+=3){
        const dx=crest[k]-x,dz=crest[k+2]-z,dy=crest[k+1]-y
        const angular=1+Math.atan2(dx,-dz)/(PI*2)
        const slot=Math.round(angular*bins)%bins
        const distance=sqrt(dx*dx+dz*dz),slope=dy/distance
        if(slope>elevation[slot]){elevation[slot]=slope;heights[slot]=crest[k+1];range[slot]=distance}
      }
      for(let i=0;i<bins;i++){
        if(elevation[i]===-.15){
          let prev=(i+bins-1)%bins,next=(i+1)%bins
          for(let t=0;t<bins&&elevation[next]===-.15;t++)next=(next+1)%bins
          for(let t=0;t<bins&&elevation[prev]===-.15;t++)prev=(prev+bins-1)%bins
          const a=((i+bins-prev)%bins)/max(1,(next+bins-prev)%bins)
          for(const values of [heights,elevation,range])values[i]=mix(values[prev],values[next],a)
        }
      }
    }
    return {heights,elevation,range}
  }
}
