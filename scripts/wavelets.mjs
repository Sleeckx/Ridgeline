import {random,clamp,smooth,mix} from '../src/course.js'

// Seamless slopes from a periodic spectrum. Foam gathers in folded lines
// between patches of clear water, with a much finer layer of trapped air.
// The padded tile lives below the survey, sharing its texture and sampler.
export function wavelets(data,width,start,size){
  const rand=random(0x7541120),{sin,cos,hypot,floor,round,PI}=Math
  function noise(n){
    const map=Float32Array.from({length:n*n},rand)
    return (u,v)=>{
      const x=(u+8)*n,y=(v+8)*n,l=floor(x)%n,r=(l+1)%n,t=floor(y)%n,b=(t+1)%n
      const w=smooth(0,1,x-floor(x)),h=smooth(0,1,y-floor(y))
      return mix(mix(map[l+t*n],map[r+t*n],w),mix(map[l+b*n],map[r+b*n],w),h)
    }
  }
  function cells(n){
    const seed=Float32Array.from({length:n*n*2},rand)
    return (u,v)=>{
      const x=(u+8)*n,z=(v+8)*n,x0=floor(x),z0=floor(z)
      let best=4,next=4
      for(let j=z0-1;j<=z0+1;j++)for(let i=x0-1;i<=x0+1;i++){
        const k=(i%n+j%n*n)*2
        const dx=x-i-.06-seed[k]*.88,dz=z-j-.06-seed[k+1]*.88
        const d=dx*dx+dz*dz
        if(d<best){next=best;best=d}else if(d<next)next=d
      }
      return 1-smooth(.015,.23,Math.sqrt(next)-Math.sqrt(best))
    }
  }
  const warp=noise(5),curl=noise(13),chop=noise(25),spray=noise(122)
  const bubble=cells(22),lace=cells(55)
  const spectrum=[]
  // Integral wavelengths close across both axes. Short capillary ripples
  // have less slope variance than the larger wind-driven crests.
  for(let n=0;n<65;n++){
    const length=3.1*2**(n/12.3),angle=rand()*PI
    const x=round(cos(angle)*length*.78),z=round(sin(angle)*length)
    const amplitude=(.031+.037*rand())/(hypot(x,z)*(1+.008*length))
    spectrum.push([x*2*PI,z*2*PI,rand()*2*PI,x*amplitude,z*amplitude])
  }
  for(let j=-1;j<=size;j++)for(let i=-1;i<=size;i++){
    const x=((i+size)%size+.5)/size,z=((j+size)%size+.5)/size
    const u=x+.084*(warp(x,z)-.5)+.028*(curl(x,z)-.5)
    const v=z+.089*(warp(z+.26,x)-.5)+.031*(curl(z+.25,x)-.5)
    const w=chop(u,v),grain=spray(u,v)
    let nx=0,nz=0
    for(const [a,b,phase,ax,az] of spectrum){
      const offset=cos(u*a+v*b+phase)
      nx+=ax*offset;nz+=az*offset
    }
    const coarse=bubble(u+.017*w,v+.01*grain)
    const fine=lace(u,v+.013*w)
    const filaments=coarse*.52+fine*.34+grain*.25+w*.22-.1
    const k=4*((start+j+1)*width+i+1)
    data[k]=round(255*clamp(.5+nx*.83))
    data[k+1]=round(255*clamp(.5+nz*.72))
    data[k+2]=round(255*clamp(filaments))
    data[k+3]=round(64+191*clamp(.47*warp(u,v)+.31*curl(u,v)+.22*w))
  }
}
