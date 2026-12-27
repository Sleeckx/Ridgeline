import * as T from 'three/webgpu'
import {random,clamp,mix,smooth} from './course.js'
const {abs,sin,cos,min,max,sqrt,PI}=Math
const TAU=2*PI

// Each shape is authored in metres for a 12 m tree. One bank is shared by
// every station. The 3 LODs keep the same taper, limb angles and crown line.
class Surface {
  constructor(){this.xyz=[];this.st=[];this.color=[];this.bend=[];this.idx=[];this.tier=0;this.layers=[]}
  point(x,y,z,u,v,light,bend=0){
    this.xyz.push(x,y,z);this.st.push(u,v);this.color.push(...light);this.layers.push(this.tier)
    return this.bend.push(bend)-1
  }
  finish(){
    const g=new T.BufferGeometry()
    for(const [name,arr,size] of [['position',this.xyz,3],['uv',this.st,2],['color',this.color,3],['bend',this.bend,1],['branchTier',this.layers,1]]){
      g.setAttribute(name,new T.Float32BufferAttribute(arr,size))
    }
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere()
    return g
  }
}
function taperedLimb(wood,from,to,r0,r1,sides,luma){
  const axis=new T.Vector3().subVectors(to,from),length=axis.length()
  axis.normalize()
  const e=new T.Vector3(0,0,1).cross(axis).normalize()
  const f=new T.Vector3().crossVectors(axis,e).normalize()
  const p=new T.Vector3()
  for(let i=0;i<=sides;i++){
    const a=TAU*i/sides
    for(let j=0;j<2;j++){
      const radius=j?r1:r0
      p.copy(j?to:from).addScaledVector(e,radius*cos(a)).addScaledVector(f,radius*sin(a))
      const q=wood.point(p.x,p.y,p.z,i/sides,j*length*1.12,[luma,luma*.93,luma*.86])
      if(j&&i)wood.idx.push(q-3,q-1,q,q-3,q,q-2)
    }
  }
}

export function conifer(variant,lod){
  const rand=random(36168+variant*793),jitter=()=>rand()*2-1
  const bark=new Surface(),crown=new Surface()
  const low=[1.92,3.2,1.35,6.34][variant],sections=[17,15,20,14][variant]
  const leanX=.21*jitter(),leanZ=.37*jitter(),R=[.216,.177,.235,.21][variant]
  const stem=(y)=>new T.Vector3(leanX*(y/12)**1.14+.047*sin(.52*y),y,leanZ*(y/12)**1.4+.081*sin(.65*y))
  // Every resolution contains identical trunk rings and silhouette branches.
  // Near geometry only adds detail. At a transition its new faces begin as
  // zero-area lines on the trunk, then unfold gradually over metres of travel.
  const rings=[-1.6,.01,.69,3.8,7.88,11.86],sides=7
  for(let j=0;j<rings.length;j++){
    const y=rings[j],p=stem(max(0,y)),t=max(0,y)/12
    const radius=R*(1-.966*t**1.25)*(1+.92*(1-smooth(-.21,.68,y)))
    for(let i=0;i<=sides;i++){
      const a=i*TAU/sides+sin(y*.45)*.13,flare=sin(a*5+variant)
      const r=radius*(1+.064*cos(a*3+y*2)+flare*(.059+.21*(1-smooth(-.15,.82,y))))
      const l=(.13+.84*smooth(-.15,.58,y))*(.84+.16*flare)*(.96-.34*smooth(low,8,y))
      const k=bark.point(p.x+r*cos(a),y,p.z+r*sin(a),i/sides,y*.673+.053*sin(a*3),[l,l*.92,l*.88])
      if(i&&j)bark.idx.push(k-sides-2,k-1,k,k-sides-2,k,k-sides-1)
    }
  }
  bark.tier=2
  if(lod===0)for(let i=0;i<7;i++){
    const a=i*2.39+variant*.73
    taperedLimb(bark,new T.Vector3(0,.27,0),new T.Vector3(.84*cos(a),-.21,.84*sin(a)),R*.67,.014,5,.46)
  }
  const dead=random(871+variant)
  if(lod<2)for(let i=0;i<(lod===0?15:6);i++){
    bark.tier=i<6?1:2
    const y=.9+dead()*max(1.4,low),a=2.4*i,r=.28+dead()*.8,origin=stem(y)
    const end=origin.clone().add(new T.Vector3(cos(a)*r,-.15+dead()*.24,sin(a)*r))
    taperedLimb(bark,origin,end,.032,.006,4,.63)
  }
  const rotation=rand()*TAU
  for(let j=0;j<sections;j++){
    const t=j/sections,h=mix(low,11.7,t)
    const cluster=variant===3?1.22-.26*t:variant===1?.93:1
    const span=(.21+2.54*(1-t)**.89)*cluster*(1+.178*jitter())
    const arms=5+(j%3===0?1:0)
    const base=rotation+j*2.399
    for(let k=0;k<arms;k++){
      const a=base+(k+.25*jitter())*TAU/arms
      const len=span*(.94+.17*jitter()),y=h+(.1+.072*(1-t))*jitter()
      const draw=rand(),type=draw<.19?0:draw<.55?1:draw<.73?2:3
      const droop=mix(-.205,.223,t)+.125*jitter()
      const twist=.53*jitter(),incline=(.56+rand()*1.14)*(rand()>.5?-1:1)
      const light=(.68+.54*rand())*mix(.51,1.14,t)
      const layer=(j%2===0&&k<3||j>=sections-2)?0:k<4?1:2
      if(layer>2-lod)continue
      crown.tier=layer
      bark.tier=2
      const axis=stem(y),dx=cos(a),dz=sin(a)
      if(lod===0&&j<7&&k%2===0){
        const p=axis.clone().add(new T.Vector3(dx*len*.69,droop*len*.69,dz*len*.69))
        taperedLimb(bark,axis,p,.041,.009,3,.6)
      }
      const cols=layer===2?3:layer===1?2:1,rows=layer===2?2:1
      const width=(.139+len*.318)*(layer===0?1.35:layer===1?1.12:1)
      for(let u=0;u<=cols;u++)for(let v=0;v<=rows;v++){
        const s=u/cols,q=v/rows
        const reach=s*len-.08,fall=(q-.58)*width
        const bend=incline*fall*(.68+.21*s)+twist*len*s*s*.43
        const x=axis.x+dx*reach-dz*bend,z=axis.z+dz*reach+dx*bend
        const dy=fall*.91+len*(s*droop-.083*sin(s*PI))-.054*abs(q-.6)
        const exposure=light*(.24+.74*s+.41*q)
        const l=[exposure*.64,exposure*.63,exposure*1.14]
        const id=crown.point(x,y+dy,z,(type%2+s*.982+.009)*.5,(1-(type>>1)+.01+q*.98)*.5,l,(.09+.91*s)*(.38+.54*t))
        if(u&&v)crown.idx.push(id-rows-2,id-1,id,id-rows-2,id,id-rows-1)
      }
    }
  }
  crown.tier=0
  // Narrow upper sprays give each spruce a soft, pointed silhouette.
  for(let i=0;i<4;i++){
    const a=i*2.39,dx=.17*cos(a),dz=.17*sin(a),base=stem(11.25)
    for(let j=0;j<4;j++){
      const y=(j===1||j===2)?1:0,sgn=j<2?-1:1
      const k=crown.point(base.x+dx*sgn*(1-y*.67),11.2+y*.84,base.z+dz*sgn*(1-y*.67),.508+y*.482,j<2?.509:.99,[.68,.74,.96],.86)
      if(j===3)crown.idx.push(k-3,k-2,k-1,k-3,k-1,k)
    }
  }
  return {bark:bark.finish(),bough:crown.finish()}
}
