import {line,verge,pos,clamp,smooth,mix,random,LENGTH,GATES} from './course.js'
const {abs,PI,cos,sin}=Math
export const SLAB=80
// Stable placement also feeds the offline soft shadow bake.
export function setDress(start){
  const rand=random(98115+start),sample=(a,b)=>a+(b-a)*rand()
  const trees=[],stones=[],plants=[],signs=[]
  for(let i=0;i<165;i++){
    const r=line(start+rand()*SLAB)
    const side=rand()<.52?-1:1,depth=rand()**1.26
    const u=side*(r.w+1.65+depth*24)
    const exposed=smooth(.15,.83,cos(r.s*.024+.83))
    const f=r.f
    const view=side===-1?(.19+.15*exposed)*(.6+.58*sin(r.s*.041+1.82)): .32+.17*cos(r.s*.054)
    if(rand()>mix(view,.95,f))continue
    let h=sample(4.2,12.5)+f*sample(4.5,10)
    if(r.s<38&&side===-1&&depth<.5)h*=.66
    const species=rand()<.63?(rand()<.58?0:1):(rand()<.74?2:3)
    const w=h*[.39,.31,.324,.30][species]*sample(.88,1.14)
    const yaw=r.a+sample(-.58,.58),light=sample(.64,1.27)*(1-.24*f)
    trees.push({r,u,w,h,species,yaw,light,offset:-.72})
    if(depth>.83&&f<.85&&r.s>120){
      trees.push({r,u:side*(r.w+depth*24+1),w:w*.79,h:h*1.28,species:1,yaw:yaw+.33,light:light*.79,offset:-1})
    }
  }
  // Hero trees mark the edge of the ridge and the last straight.
  for(const [s,u,h,sp] of [[8,-6.8,11,0],[16,6.45,12,2],[36,-7.3,9.1,1],[57,-6.8,5.1,0],[66,-5.7,8,2],[115,-7,7,0],[132,6.4,15,2],[213,-6.4,14,0],[401,-8,14,0],[559,-8,11,1],[695,-5.87,8.5,0],[878,7,11,1],[1305,-6,9,2],[2382,-8,17,0],[2398,8,16,2],[2405,-9,16,0]]){
    if(s>=start&&s<start+SLAB)trees.push({r:line(s),u,w:.356*h,h,species:sp,yaw:line(s).a*.7,light:1.04,offset:-.35})
  }
  for(let i=0;i<635;i++){
    const r=line(start+rand()*SLAB),side=rand()<.5?-1:1
    const u=side*(r.w+(rand()**2)*7.6-.19)
    const dice=rand(),type=r.f>.45?(dice<.5?1:dice<.88?3:2):dice<.66?0:dice<.8?2:3
    const h=(.19+.7*rand()**1.66)*(type===3?1.2:1)*(abs(u)<r.w+.2?.56:1)
    const light=sample(.66,1.24)*(1-.41*r.f)
    plants.push({r,u,w:h*sample(1.7,2.48),h,type,light,yaw:r.a+sample(-1.32,1.32)})
  }
  function block(r,u,w,h,d){
    stones.push({r,u,w,h,d,yaw:rand()*PI*2,tone:(.63+rand()*.65)*(1-.36*r.f)})
  }
  for(let i=0;i<74;i++){
    const r=line(start+rand()*SLAB),side=rand()<.55?-1:1
    const w=.08+rand()**2*1.69
    block(r,side*(r.w+.21+w+3.99*rand()),w,w*sample(.43,1.18),w*sample(.8,1.5))
  }
  // Broken bands of tilted gneiss rather than isolated pillars. Each face
  // has an eroded foot, one offset cap, and talus below the exposed joint.
  for(let i=0;i<9;i++){
    const s=start+rand()*SLAB,r=line(s)
    if(r.f<.65&&sin(s*.031+.38)>.012){
      const w=2.3+rand()*3.6,height=sample(2.1,6.26)
      const yaw=r.a+sample(-.37,.37),depth=w*sample(.86,1.48)
      for(let j=0;j<3;j++){
        const station=line(s+j*sample(1.85,4.7))
        const size=w*(1-.18*j),u=station.w+size+sample(1.93,2.68)+j*.66
        stones.push({r:station,u,w:size,h:height*(1.02-.21*j),d:depth*(1-.17*j),yaw:yaw+sample(-.25,.25),tone:sample(.71,1.02)})
      }
      for(let j=0;j<5;j++){
        const station=line(s+sample(-4.6,6)),a=sample(.26,.9)
        block(station,station.w+sample(.9,2.1)+a,a,a*sample(.59,.86),a*sample(.69,1.43))
      }
    }
  }
  for(let i=0;i<105;i++){
    const r=line(start+rand()*SLAB),side=rand()<.5?-1:1
    const a=sample(.024,.102),u=side*(r.w+sample(-.46,.81))
    block(r,u,a,a*sample(.36,.72),a*sample(.71,1.53))
  }
  for(let d=start;d<start+SLAB;d++){
    if(d<0||d>LENGTH)continue
    const r=line(d)
    if(d===13||d===86||d===155||d%141===58||d%141===70||d%141===82){
      if(d<85&&d!==13)continue
      for(let side of [-1,1]){
        if(d>160&&d%141!==58&&side===Math.sign(r.k))continue
        signs.push({type:'flag',r,u:(r.w+.64)*side,side,h:d===13?3.86:3.37})
      }
    }
    if(d%13===0&&abs(r.k)>.022)signs.push({type:'board',r,u:-(r.w+.9)*Math.sign(r.k),side:Math.sign(r.k)})
    if(d%11===0&&d>15){
      for(let side of [-1,1])signs.push({type:'post',r,u:(r.w+.31)*side,side})
    }
    if(GATES.includes(d)&&d>0)signs.push({type:'gate',r,u:0})
  }
  return {trees,stones,plants,signs}
}
// Each 80 m strip occupies a 192x656 tile, with eight texels of end padding.
export function shadeUV(slab,station,offset){
  const id=1+slab/SLAB,tx=id%8,ty=Math.floor(id/8)
  const d=abs(offset)
  const u=(96+Math.sign(offset)*(d<=8.25?d*8:66+Math.min(29.5,(d-8.25)*30/27.75)))/192
  return [(tx+u)/8,1-(ty+(1+station-slab)/82)/4]
}
export function lightAt(lightMap,s,u){
  const [x,y]=shadeUV(Math.floor(s/SLAB)*SLAB,s,u)
  const col=Math.floor(x*384),row=Math.floor((1-y)*656)
  return lightMap[(col+384*row)*4]/255
}
