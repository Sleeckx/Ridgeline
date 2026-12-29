import {ribbon,terrainVisibility,joinTrail} from '../runtime/terrain.js'
import * as T from '../runtime/model-lib.js'
import {line,pos,smooth,mix,random} from '../course.js'
import {basalt} from './terrain-basalt.js'
import {moisture} from './survey.js'

const {abs,min,max,sin,cos,floor,hypot}=Math
const vents=[[34,8.5],[123,-6.8],[236,8.4],[331,-6.6],[389,8.4]]
  .map(([s,u])=>pos(line(s),u))
const span=(s,a,b,c,d)=>smooth(a,b,s)*(1-smooth(c,d,s))
const rng=random(0xd91b3a)
const field=Float32Array.from({length:65536},()=>rng()*2-1)
function noise(x,z){
  const i=floor(x),j=floor(z),a=i&255,b=(i+1)&255,c=(j&255)*256,d=((j+1)&255)*256
  const u=x-i,v=z-j,k=u*u*(3-2*u)
  return mix(mix(field[a+c],field[b+c],k),mix(field[a+d],field[b+d],k),v*v*(3-2*v))
}
const band=(x,z)=>noise(x,z)+.47*noise(x*2.18+13,z*2.18)+.21*noise(x*4.65,z*4.65)
const tint=(rgb,k)=>[rgb[0]*k,rgb[1]*k,rgb[2]*k]
const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]

// Breaks through the old lava flows cut back to different depths along
// the headland. Retain the survey under the lighthouse compound.
function capeLip(s){
  const spur=noise(s*.039,83),cracks=noise(s*.245,27)
  const outside=smooth(21,43,abs(s-2438))
  return max(24.5-9*outside,27+6.9*spur+2.6*cracks-4*outside)
}

// Extend the strand inland in world coordinates after the surveyed verge.
// Limiting longitudinal displacement prevents adjacent cross-sections
// meeting on the inside of a tight bend.
function earth(r,u){
  const d=abs(u),s=r.s
  const [x0,h,z0]=pos(r,u)
  const beyond=max(0,d-13)*Math.sign(u)
  const x=x0+beyond*(1-r.c),z=z0-beyond*r.n
  let y=h
  const shore=span(s,713,755,1140,1180)
  const causeway=span(s,1550,1580,1880,1910)
  const ledge=smooth(2280,2350,s)
  const cuts=band(x*.16,z*.16)
  const salt=band(x*.046,z*.046)
  if(d>10){
    const shape=band(x*.016,z*.016)
    if(u<0){
      const rock=smooth(11+ledge*16,22+ledge*13,d)*(1-shore)*(1-causeway)
      y+=(salt*3.1+cuts*1.25+shape*4.1)*rock
      if(ledge){
        const rim=capeLip(s),drop=max(0,d-rim)
        const rake=2.15+.66*noise(s*.06,43)
        const crown=r.h+1.6+salt*1.75+cuts*1.18+shape*3.6
        const face=crown-rake*drop+(cuts*2.7+salt*3.4)*smooth(0,7,drop)
        const hold=1-smooth(21,28,abs(s-2438))
        y=mix(y,face,ledge*smooth(11+11*hold,17+8*hold,d))
      }
    }else{
      const ledges=band(x*.035+salt*.17,z*.048)+.43*cuts
      const ramp=smooth(11,21,u)*smooth(12+shore*25,59+shore*25,u+shape*5+salt*3.5)
      const high=smooth(30,157,u)
      const ridge=1-abs(band(x*.006+shape*.17,z*.006))
      const relief=25*shape+10*salt+3.1*cuts+47*ridge
      const bluff=4*ledges+3.8*smooth(.18,.75,ledges)-4.5*smooth(-.19,-.73,ledges)
      const rise=max(1,11+relief*(.34+.66*high)+.21*u+bluff)
      const base=r.h+rise
      const inlet=mix(-6-.09*u,base,smooth(165,330,u+47*shape))
      y=mix(y,mix(base,inlet,causeway),ramp)
      y+=(1-causeway)*(1-ramp)*smooth(11+shore*19,26+shore*20,u)*(cuts*1.25+salt*3.4+.46*bluff)
      const strand=span(s,865,935,1015,1085)*smooth(20,41,d)*(1-smooth(71,137,d))
      y=mix(y,2.1+d*.012+salt*.37+cuts*.15,strand)
    }
  }
  if(s<399 && d<13){
    for(const [vx,vy,vz] of vents){
      if(abs(z-vz)>4)continue
      const dist=hypot(x-vx,z-vz)
      y=mix(vy,y,smooth(1.86,2.88,dist))
    }
  }
  return [x,y,z]
}

function vegetation(s){
  return (1-span(s,661,726,1165,1232))*(1-span(s,1505,1565,1895,2005))
}
function bankColor(r,u,point,offset){
  const [x,y,z]=point
  const s=r.s,wet=1-smooth(.22,1.35,y)
  const moss=vegetation(s),rough=band(.33*x,.33*z)
  const patches=band(.11*x,.088*z)+rough*.53+noise(x*1.68,z*1.68)*.22
  const bright=.5+.4*noise(x*.026,z*.026)+.13*rough
  const cover=smooth(.03,.81,offset+.19*rough)*smooth(-.89,.38,patches+.41)*moss
  let col=blend([.43,.57,.78],blend([.37,.71,.34],[1.61,2.55,.92],bright),cover)
  const basalt=mix(smooth(5,14,-u),smooth(0,4,r.h-y),smooth(2290,2360,s))
  col=blend(col,[.41,.42,.49],basalt)
  if(u>12){
    const ledge=band(x*.12,z*.097)+.44*sin(y*.88+.074*z)
    const exposed=smooth(9,24,u)*smooth(-.44,.72,ledge+.14)
    col=blend(col,[.34,.42,.5],exposed)
  }
  if(s<405){
    for(const [vx,,vz] of vents){
      if(abs(z-vz)>8)continue
      const radius=hypot(x-vx,z-vz)+.51*rough
      const stain=blend([2.35,1.87,.67],[1.68,.64,.22],smooth(.82,2.62,radius))
      col=blend(col,stain,1-smooth(2,5.4,radius))
    }
  }
  return tint(col,(1+.23*patches+.15*rough)*(1-.68*wet))
}

// Keep the broad mud patches in the common vertex colours so the portable
// renderer sees the same dark ruts and raised, drier seams as the GPU.
function road(r,i,soil,offset){
  const t=(i-14)/14,s=r.s
  const u=t*(r.w+fray(r,Math.sign(t))*smooth(.72,1,abs(t)))
  const {clay,rut,wetness,pool}=moisture(s,t)
  const coast=span(s,650,724,1160,1230)
  const speckle=noise(u*.75,s*.44)+.45*noise(u*2.3,s*1.6)
  const edge=smooth(.74,.99,abs(t)+.064*speckle)
  const saturation=smooth(.19,.79,clay+.096*speckle)
  const ash=blend([.61,.62,.65],[.27,.312,.36],coast)
  const mud=blend([.86,.423,.204],[.463,.259,.161],coast)
  const colour=blend(ash,mud,saturation)
  const shade=(1+.121*speckle+.124*noise(s*.08,t*1.2))*
    (1-.237*rut-.186*wetness-.12*pool)
  const col=tint(blend(colour,[.26,.37,.49],edge),shade)
  const point=pos(r,u)
  // Low sidewalls where knobs displace soft soil. Preserve the measured
  // camber and both lane boundaries. Surface relief never exceeds 13 mm.
  const roll=sin(s*.34)*.029+sin(s*.8+t)*.018
  const ridge=1-smooth(.012,.065,abs(abs(abs(t+roll)-.44)-.129))
  const lift=.009*ridge-.004*noise(s*1.71,u*1.57)-.005*noise(s*.84,u*3.1)
  point[1]+=min(.013,lift)*clay*(1-pool)
  soil[offset]=Math.round(255*clay)
  soil[offset+1]=Math.round(255*rut)
  soil[offset+2]=Math.round(255*wetness)
  soil[offset+3]=Math.round(255*pool)
  return [point,col,u*.157+.033*sin(s*.16),s*.157,(t+1)/2]
}

function laneRibbon(scene,a,b,material,hard){
  const step=.5,columns=29
  const soil=hard?null:new Uint8Array((Math.round((b-a)/step)+3)*columns*4)
  let offset=0
  const sample=hard?slab:(r,i)=>road(r,i,soil,4*offset++)
  const lane=ribbon(scene,a,b,step,columns,sample,material,'race-surface',{race:true,lod:true})
  if(soil)lane.geometry.setAttribute('soilState',new T.BufferAttribute(soil,4,true))
  lane.userData.hardEdge=hard
  return lane
}

function slab(r,i){
  const t=(i-14)/14,u=t*r.w,s=r.s
  const spray=1-smooth(.65,1,abs(t))
  const wear=.73+.18*spray+.07*noise(u*2,s*.84)+.11*noise(u*.41,s*.12)
  return [pos(r,u),[wear*.91,wear*.96,wear],.5+t*.5,(s-1580)/5,(t+1)/2]
}

// Aggregate, cast joints, salt bloom and worn safety paint are integrated
// in one repeat, so all of them filter through the same mip chain.
function paving(){
  const size=512,data=new Uint8Array(size*size*4),rand=random(0x7112)
  for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k+=4){
    const edge=min(i,511-i),seam=min(j,511-j)
    const pits=rand(),rock=rand()*22+13*noise(i*.3,j*.4)+7*noise(i*.08,j*.06)
    const stripe=abs(edge-15)<3.7&&pits>.18
    const joint=seam===0?.37:seam===1?1.19:seam===2?.83:1
    const v=(124+rock-(pits<.026?51:0)-32*smooth(22,0,edge))*joint
    data[k]=stripe?201:v
    data[k+1]=stripe?155:v+2
    data[k+2]=stripe?71:v+3
    data[k+3]=255
  }
  const map=new T.DataTexture(data,size,size)
  map.colorSpace=T.SRGBColorSpace
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  return map
}

const inner=[0,.18,.38,.65,.95,1.28,1.64,2,2.4,2.8,3.2,3.65,4.1,4.6,5.15,5.7,6.35,7,7.8,8.8,10,11.4,13,14,15,16,17,18.25,19.5,20.75,22,23.5,25,26.75,28.5,30.25,32,34,36,38.5,41,44,47,54,62,72,84,98,114,132,152]
function fray(r,side){
  return -(1-span(r.s,1570,1580,1880,1890))*span(r.s,-35,-29,2567,2575)*
    (.16+.104*noise(r.s*.24,side*27)+.085*noise(r.s*1.14,side*3))
}
function vergeSample(side){
  return (r,i)=>{
    const d=inner[side<0?inner.length-1-i:i]
    const u=side*(r.w+d+(d<1?fray(r,side)*(1-smooth(0,1,d)):0))
    const p=earth(r,u)
    // Sink the last inland row below the coarser mountain grid. Its
    // first row starts under this one, so even differing LODs overlap.
    if(side>0&&i===inner.length-1)p[1]-=22
    const lift=smooth(8,19,abs(u))*(p[1]-r.h)
    return [p,bankColor(r,u,p,d),u*.157+.127*lift+.033*sin(r.s*.16),r.s*.157]
  }
}

function repeated(map,anisotropy=8){
  if(!map)return null
  map=map.clone()
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=anisotropy;map.colorSpace=T.SRGBColorSpace
  map.needsUpdate=true
  return map
}

// Keep the granular relief, stones and individual tread impressions of
// the trail but separate their luminance from the alpine red clay.
function basaltSand(source){
  if(!source?.image||typeof OffscreenCanvas==='undefined')return source
  const {width,height}=source.image
  const canvas=new OffscreenCanvas(width,height)
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.drawImage(source.image,0,0)
  ctx.globalCompositeOperation='saturation'
  ctx.fillStyle='#777'
  ctx.fillRect(0,0,width,height)
  const sand=new T.CanvasTexture(canvas)
  sand.flipY=source.flipY
  return sand
}

// Broken snow line on the high, shaded flanks of the volcanic range.
function upland(x,y,z){
  const stripe=band(x*.036,z*.038)
  const shadow=band(x*.007,z*.008)
  const snow=smooth(268,358,y+stripe*44+shadow*67)
  const heath=blend([.47,.53,.27],[.51,.56,.67],smooth(46,156,y+39*stripe))
  const lithic=tint(heath,1+.28*shadow+.34*stripe)
  return [[x,y,z],blend(lithic,[5.6,6.7,8.35],snow),x*.022,z*.022]
}
const shelves=[132,139,145,152,159,168,181,198,217,238,261,288,317,348,384,420,460,
  504,550,600,652,711,770,840,918,1000,1090,1180,1270,1380,1510,1660,1850,2100,2360,2660]
function interior(row,i){
  const u=row.w+shelves[i]
  const [x,y,z]=earth(row,u)
  const basin=band(x*.004,z*.004)
  const spurs=band(x*.015+basin,z*.012)
  const fluting=1-abs(band(x*.006+spurs*.12,z*.009+.43*basin))
  const summit=99+145*basin+34*spurs+184*fluting
  const rim=mix(y,max(8,summit),smooth(189,635,u))
  const skirt=i===0?23*smooth(0,8,min(row.s+35,2575-row.s)):i===1?6:0
  return upland(x,rim-skirt,z)
}

function distant(scene,material){
  for(let s=-35;s<2575;s+=290){
    const end=min(s+290,2575)
    ribbon(scene,s,end,2,shelves.length,interior,material,'Inland range')
  }
  // Carry both ends of the road grid into irregular promontories. Match
  // the actual edge vertices even where the width changed after the finish.
  for(const start of [true,false]){
    const r=line(start?-35:2575),sign=start?-1:1
    const offsets=inner.map(q=>r.w+q)
    const span=[...offsets.map(q=>-q).reverse(),...Array.from({length:27},(_,i)=>(i-13)/14*r.w),
      ...offsets.slice(0,-1)]
    const roots=span.map(u=>earth(r,u))
    for(let i=1;i<shelves.length;i++){
      span.push(r.w+shelves[i])
      roots.push(interior(r,i)[0])
    }
    if(start){span.reverse();roots.reverse()}
    ribbon(scene,0,84,1,span.length,(_,i,v)=>{
      const [x0,y0,z0]=roots[i]
      const d=v+.081*v*v
      const x=x0,z=z0-d*sign
      const wave=band(x*.046,z*.059),macro=band(x*.008,z*.008)
      const reach=start?105+macro*44+wave*7:max(3,21+macro*11+wave*5)
      const inland=smooth(52,202,span[i])
      const shelf=mix(y0,min(y0,r.h)+wave*4.8+macro*11,smooth(0,27,d)*(1-inland))
      const y=mix(shelf+inland*smooth(0,88,d)*(wave*23+macro*55),-21,
        smooth(0,52+inland*310,d-reach-inland*(95+macro*48)))
      return upland(x,y,z)
    },material,start?'Highland rim':'End of the cape')
  }
  // Broad cone, stepped crater and radial erosion channels. The distant
  // islands frame the horizon from both the road and the filming drone.
  for(const [cx,cz,rx,rz,H,phase] of [
    [685,-1570,640,610,646,.3],[455,-480,381,420,378,1.3],
    [311,-2330,260,480,313,4.7],[-110,-3620,741,595,512,3.8],
    [-815,-578,368,453,183,.2],[-882,-1925,374,284,261,2.1],
    [-1314,-1371,501,326,380,3.7],[235,831,443,471,392,4.5]
  ]){
    ribbon(scene,0,168,1,46,(_,i,v)=>{
      const theta=v*Math.PI/84
      const a=cos(theta),b=-sin(theta)
      const t=i/45
      const flank=smooth(.09,.47,t)
      const rim=1+.12*sin(theta*5+phase)+.045*sin(theta*13+2*phase)
      const gully=noise(a*14+phase,b*14)
      const offset=band(a*3,b*3+phase)
      const rad=t*(rim+.091*gully+.10*offset)
      const x=cx+rx*rad*a,z=cz+rz*rad*b
      const cliff=1.01-1.48*(t-.11)+.24*t*t-.19*smooth(.11,.012,t)-.15*smooth(.86,1,t)
      const bands=.025*offset+.024*sin(theta*2+phase)+flank*(.042*gully+.026*noise(x*.029,z*.027))
      const y=H*(cliff+bands*smooth(0,.12,t))-23
      return upland(x,y,z)
    },material,'Volcanic island')
  }
}

export function terrain(scene,assets){
  const rock=repeated(assets.rock),ash=repeated(basaltSand(assets.dirt),16)
  const material=(map,props)=>new T.MeshStandardMaterial({map,vertexColors:true,roughness:.92,...props})
  const soil=material(rock,{bumpMap:rock,bumpScale:.044})
  const track=material(rock,{bumpMap:rock,bumpScale:.044})
  track.userData.tread=ash
  const concrete=material(repeated(paving(),16),{roughness:.57})
  const stone=material(repeated(assets.gneiss),{roughness:.86})
  const sections=[]
  const marks=[-35]
  for(let s=0;s<2575;s+=80)marks.push(s)
  marks.push(1580,1880,2575)
  marks.sort((a,b)=>a-b)
  for(let k=1;k<marks.length;k++){
    const a=marks[k-1],b=marks[k],hard=a>=1580&&b<=1880
    const lane=laneRibbon(scene,a,b,hard?concrete:track,hard)
    const banks=[-1,1].map(side=>ribbon(scene,a,b,.5,inner.length,vergeSample(side),soil,'Lava field',{lod:true}))
    if(!hard)joinTrail(lane,banks,(s,t)=>band(s*.46,9*t))
    const detail=basalt(scene,a,b,{rock:stone,earth,vegetation,noise,vents,capeLip})
    sections.push({a,b,lane,banks,detail})
  }
  distant(scene,soil)
  return terrainVisibility(sections)
}
