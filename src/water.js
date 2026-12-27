import {line,roadHeight,LENGTH,random,onSpan,GALLERY,smooth} from './course.js'
import {clamp01,ramp,mix} from './alps.js'
import {sprayRunoff,wetZone} from './basin.js'
const {abs,max,min,sin,cos,exp,floor}=Math

// Hydrology is a read-only survey of the original 120 Hz course. Catchments
// have finite endpoints and one downhill side. They never paint a whole rut.
const step=.5,N=1+(LENGTH+130)/step
const channels=[new Float32Array(N),new Float32Array(N)]
export const catchments=[]
// The portal drains extend beyond the roof. Leave a dry margin for both
// wheels, the coarser one-metre road mesh and the tail of the spray sound.
const exposure=s=>smooth(8,16,max(GALLERY[0]-s,s-GALLERY[1]))
function bowl(s,side){
  const at=d=>{const r=line(d);return roadHeight(r,r.w*side*.44)}
  return (at(s-1.6)+at(s+1.6)-2*at(s))*.5
}
function survey(){
  const next=random(37832981)
  for(let i=0;i<N;i++){
    const r=line(i*step),s=r.s
    for(let k=0;k<2;k++){
      const side=k?1:-1
      const hollow=ramp(-.018,.04,bowl(s,side))
      const rim=.076+.051*r.f+.12*hollow+.056*sin(.42*s+side*2.7)+.067*cos(.86*s+side*.83)+.044*sin(1.6*s)
      channels[k][i]=clamp01(rim-side*r.bank*.33)
    }
  }
  function catchment(s,side,half,strength){
    if(!exposure(s))return
    const channel=channels[side>0?1:0]
    for(let i=Math.max(0,floor((s-2.2*half)/step));i<=Math.min(N-1,Math.ceil((s+half*2.2)/step));i++){
      const t=(i*step-s)/half
      const pulse=exp(-1.36*t*t)*(.95+.05*cos(6.7*t+.62))
      const lobe=exp(-((t-.53)**2)*8.2)*.33
      channel[i]=Math.max(channel[i],Math.min(1,strength*(pulse+lobe)+channel[i]*.32))
    }
    catchments.push({s,side,half,strength})
  }
  // Two independent small hollows in the starting chute.
  catchment(6.8,1,1.97,1.07)
  catchment(14.55,-1,1.56,.98)
  for(let base=23;base<LENGTH-3;){
    const forest=line(base).f
    const span=17+next()*18-forest*8
    let best=-1e3,s=base,side=1
    for(let d=base;d<min(base+span*.71,LENGTH-3);d+=step){
      const r=line(d)
      for(let k of [-1,1]){
        const score=bowl(d,k)*11-abs(r.gr)*1.44-r.bank*k*.94+next()*.14
        if(score>best){best=score;s=d;side=k}
      }
    }
    if(best>-.13)catchment(s,side,1.21+next()*1.62,.92+next()*.17)
    base+=span
  }
  // Short, broken patches of glazed clay outside the waterline.
  for(let at=9;at<LENGTH;at+=5+next()*8){
    const side=next()<.5?1:-1
    const channel=channels[side>0?1:0],half=.73+next()*1.57
    const v=.37+next()*.22
    for(let i=floor((at-2*half)/step);i<(at+2*half)/step;i++){
      channel[i]=max(channel[i],v*exp(-(((i*step-at)/half)**2))+.037)
    }
  }
  // Apply shelter last, after every hollow and clay patch has contributed.
  // The mesh, wheel contacts and forward visibility all sample these arrays.
  for(let i=(GALLERY[0]-16)/step;i<=(GALLERY[1]+16)/step;i++){
    const rain=exposure(i*step)
    channels[0][i]*=rain
    channels[1][i]*=rain
  }
}
survey()
export function drainage(r){
  if(onSpan(r.s))return [0,0,0]
  const index=min(N-1.001,max(0,r.s/step)),i=floor(index),f=index-i
  return [mix(channels[0][i],channels[0][i+1],f),mix(channels[1][i],channels[1][i+1],f),
    (line(r.s-4).h+line(r.s+4).h-2*r.h)*.0625]
}
export const DRY_ROUGHNESS=[.85,.95],DAMP_ROUGHNESS=[.45,.65],CLAY_ROUGHNESS=[.12,.25],POOL_ROUGHNESS=[.025,.055]
export function rutAt(lateral,moisture,grain=.5,station=0){
  const center=.44+.026*sin(station*1.73+lateral*3)+.014*cos(station*4.7+lateral*8)
  const offset=abs(lateral)-center
  const channel=exp(-offset*offset*mix(74,38,ramp(.61,1,moisture)))
  const wet=clamp01(channel*(.13+.94*moisture)+.24*(grain-.5))
  const damp=ramp(.21,.45,wet)*ramp(.07,.25,moisture)
  const clay=ramp(.45,.69,wet)*ramp(.31,.53,moisture)
  const puddle=ramp(.694,.824,moisture+.077*(grain-.5))*ramp(.565,.746,wet)
  const roughness=mix(mix(mix(.85+.10*grain,.45+.2*grain,damp),.12+.13*grain,clay),.025+.03*grain,puddle)
  return {damp,clay,puddle,wetness:wet*damp,roughness}
}
export function surfaceAt(lateral,moisture,grain=.5,station=0){
  const rut=rutAt(lateral,moisture,grain,station)
  if(!wetZone(station))return rut
  const wash=sprayRunoff(lateral,station,grain)
  const damp=max(rut.damp,wash.damp),clay=max(rut.clay,wash.clay),puddle=max(rut.puddle,wash.pool)
  const roughness=mix(mix(mix(.85+.10*grain,.45+.2*grain,damp),.12+.13*grain,clay),.025+.03*grain,puddle)
  const wetness=max(rut.wetness,.46*wash.damp+.38*wash.clay,wash.pool)
  return {damp,clay,puddle,wetness,roughness}
}
// Static survey of average moisture across a cross section. Store one
// sample every half metre, so leaning or orbiting never repeats the survey.
const widthAverage=new Float32Array(N).fill(-1)
function averageAt(index){
  if(onSpan(index*step))return 0
  if(widthAverage[index]>=0)return widthAverage[index]
  let sum=0
  for(let i=0;i<2;i++){
    const side=i?1:-1,n=channels[i][index]
    for(let k=0;k<12;k++)sum+=surfaceAt(side*(k+.5)/12,n,.5,index*step).wetness
  }
  return widthAverage[index]=sum/24
}
export function waterNear(s){
  let sum=0,pool=0,dist=100,level=0
  for(let j=0;j<40;j++){
    const d=j*.6+1.6,station=s+d
    const k=min(N-1.001,max(0,station/step)),id=floor(k)
    sum+=mix(averageAt(id),averageAt(id+1),k-id)
    if(d>=16||pool>=1)continue
    for(let i=0;i<2;i++){
      const channel=channels[i],n=mix(channel[id],channel[id+1],k-id),side=i?1:-1
      if(onSpan(station)||(n<.694&&!wetZone(station)))continue
      const w=surfaceAt(.44*side,n,.5,station).puddle
      if(w>pool){
        const r=line(station)
        pool=w;dist=d;level=roadHeight(r,side*.44*r.w)+.022
      }
    }
  }
  return {averageTrailWetness:sum/40,puddleAmount:pool,puddleRange:dist,puddleY:level}
}
