import {random} from '../course.js'
import {DataTexture,RGBAFormat,RepeatWrapping,LinearMipmapLinearFilter,LinearFilter} from '../runtime/model-lib.js'
import {normalMap} from '../runtime/landscape.js'
import {attribute,float,texture,mix,unit,sin,smooth,vec2,vec3} from '../runtime/shader-lib.js'

const {min,max,sqrt}=Math
const clamp=x=>max(0,min(1,x))
const lerp=(a,b,t)=>a+(b-a)*t

// A small repeating microrelief map. Its scale is independent of the trail
// photograph. R/G carry slopes, B carries the local soil height, and A
// distinguishes compressed clay from ragged, freshly broken aggregates.
function groundRelief(){
  const n=512,rand=random(0xe4b697)
  const seed=new Float32Array(n*n)
  const h=new Float32Array(n*n),data=new Uint8Array(n*n*4)
  for(let i=0;i<seed.length;i++)seed[i]=rand()
  function field(x,y,w,d){
    const u=x*w,v=y*d,i=u|0,j=v|0
    const a=u-i,b=v-j,t=a*a*(3-2*a)
    const row=(j%d)*n,next=((j+1)%d)*n,left=i%w,right=(i+1)%w
    return lerp(lerp(seed[row+left],seed[row+right],t),
      lerp(seed[next+left],seed[next+right],t),b*b*(3-2*b))
  }

  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
    const x=i/n,y=j/n
    const bank=field(x,y,11,7)
    const warp=x+.017*field(x,y,23,17)+.031*bank
    const score=field(warp,y,88,16)
    const coarse=field(x,y,53,71)
    const grit=field(warp,y,187,209)
    const clump=clamp((coarse*.52+bank*.26+grit*.22-.558)*6.4)
    const raised=clump*clump*(3-2*clump)
    const track=clamp((score-.55)*4.2)
    const compact=clamp((.41*bank+.32*score+.27*coarse-.27)*2.68)
    h[k]=.26*bank+.23*raised+.21*coarse+.13*grit+.094*track+.055*rand()
    data[k*4+2]=255*h[k]
    data[k*4+3]=255*compact
  }
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
    const dx=1.53*(h[j*n+(i+n-1)%n]-h[j*n+(i+1)%n])
    const dy=.96*(h[(j+n-1)%n*n+i]-h[(j+1)%n*n+i])
    const f=127/sqrt(dx*dx+dy*dy+1)
    data[k*4]=128+f*dx
    data[k*4+1]=128+f*dy
  }
  const map=new DataTexture(data,n,n,RGBAFormat)
  map.name='Blacktide · churned clay'
  map.wrapS=map.wrapT=RepeatWrapping
  map.anisotropy=8
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}

// Called once per shared track material. Retain the bank's original
// stone normal and the tread marks already registered to the lane.
export function softGround(mat){
  const soil=attribute('soilState','vec4')
  const chart=attribute('uv1','vec2'),s=chart.y.mul(7)
  const drift=sin(s.mul(.41)).mul(.023).add(sin(s.mul(.137)).mul(.049))
  const relief=texture(groundRelief(),vec2(chart.x.mul(2.34).add(drift),s.mul(.219)))
  const clay=smooth(.25,.78,soil.x.add(relief.a.sub(.5).mul(.36)))
  const wet=soil.z.mul(.45).add(clay.mul(.55)).clamp()
  const sheen=wet.add(soil.y.mul(.106)).sub(relief.b.sub(.49).mul(.52)).clamp()
  const glistening=mix(sheen,float(1),soil.w)
  const grit=relief.b.mul(.91).add(.62)
  const umber=mix(vec3(.91,.97,1.04),vec3(1.13,.91,.77),clay)
  mat.colorNode=mat.colorNode.mul(umber).mul(grit)
  mat.roughnessNode=mix(float(.887),float(.226),glistening)
  const weathered=mat.setupNormal()
  const depth=mix(float(.74),float(1.21),clay).mul(soil.w.mul(-.87).add(1))
  const clayNormal=normalMap(vec3(relief.rg,1),vec2(depth))
  mat.normalNode=unit(mix(weathered,clayNormal,attribute('surfaceMix','vec2').x))
}
