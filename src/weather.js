// Tileable noise for both renderers, not a coloured sky. Red holds billows,
// green holds ridges and blue holds the high-frequency erosion term.
export const WEATHER_RES=256
export const CLOUDS=[[2760,.000098],[4650,.000057]]
export function weatherNoise(){
  const n=WEATHER_RES,tex=new Uint8Array(n*n*4)
  const values=new Float32Array(n*n)
  let seed=9036317
  for(let i=0;i<values.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    values[i]=seed/4294967296
  }
  function noise(x,z,period){
    const mask=period-1,i=Math.floor(x),j=Math.floor(z)
    const a=i&mask,b=(i+1)&mask,c=(j&mask)*n,d=((j+1)&mask)*n
    const u=x-i,v=z-j,s=u*u*(3-2*u),t=v*v*(3-2*v)
    return (values[a+c]*(1-s)+values[b+c]*s)*(1-t)+(values[a+d]*(1-s)+values[b+d]*s)*t
  }
  const encode=v=>Math.min(255,Math.max(0,Math.round(v*255)))
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n,k=(i+j*n)*4
    const dx=noise(u*8,v*8,8)*.094,dz=noise(u*8+91,v*8+22,8)*.107
    let a=0,b=0,w=1,sum=0
    for(let s=4;s<=128;s*=2){
      const f=noise((u+dx)*s,(v+dz)*s,s)
      a+=w*f;b+=w*(1-Math.abs(2*f-1));sum+=w;w*=.604
    }
    tex[k]=encode(a/sum);tex[k+1]=encode(b/sum)
    tex[k+2]=encode(noise(u*128,v*128,128))
    tex[k+3]=255
  }
  return tex
}
