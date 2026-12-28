import {landing} from './basin.js'
import {millrace,racePoint} from './wildwater.js'
import {line,random} from './course.js'
import {beam} from './structures.js'

const {sin,cos,PI,abs}=Math
const black=[.09,.1,.115],cream=[1.49,1.34,.99],amber=[3.03,1.23,.29]
const copper=[.98,.125,.043],dark=[.48,.37,.31],oak=[.88,.75,.66],wood=[1.12,.94,.79]
const scale=(a,k)=>a.map(v=>v*k)
const yard=(b,origin)=>(start,end,w,h,tint=oak,n=4,caps=true)=>beam(b,origin(...start),origin(...end),w,h,tint,n,1,caps)
const panel=(b,p)=>(a,c,d,e,tint,repeat=1)=>b.quad(p(...a),p(...c),p(...d),p(...e),tint,[0,0,repeat,1])

// The timber walls, iron roof, jetty and moorings are baked into the
// existing track batches. All faces participate in the clipped lake view.
function boathouse(o,portable){
  const p=landing,plank=yard(o.timber,p),trim=yard(o.iron,p)
  const wall=panel(o.timber,p),roof=panel(o.iron,p)
  const randomPlank=random(46772)
  const extent=4.64,front=3.65,back=-6.85
  for(const z of [-5.7,-2.61,.63,3.54,5.44]){
    plank([-5.27,.39,z],[6.06,.39,z],.41,.4,dark)
    for(const x of [-4.84,-1.85,1.76,5.72]){
      plank([x,-4.88,z],[x,.68,z],.38,.38,dark,6,false)
      trim([x,.11,z],[x,.26,z],.448,.448,black,6,false)
    }
  }
  // Mooring deck is L-shaped. Water shows through the plank ends.
  for(let j=0;j<52;j++){
    const z=back+j*.37,x=z<5.55?-5.25:4.36
    wall([x,.66,z],[x,.66,z+.363],[6.27,.66,z+.363],[6.27,.66,z],scale(wood,.76+.24*randomPlank()),3)
  }
  for(const x of [4.51,6.08]){
    plank([x,.39,5.39],[x,.39,12.41],.23,.38,dark)
    for(const z of [6.61,9.58,12.23]){
      plank([x,-4,z],[x,1.31,z],.29,.29,oak,6,false)
      trim([x,1.07,z],[x,1.27,z],.31,.31,cream,6,false)
    }
  }
  plank([-5.27,.51,5.57],[4.57,.51,5.57],.31,.3,oak)
  for(const side of [-1,1]){
    const x=extent*side
    for(let i=0;i<14;i++){
      const h=.68+.28*i,k=h+.278
      const color=scale(wood,.57+randomPlank()*.32)
      wall([x,h,back],[x,h,front],[x,k,front],[x,k,back],color,2.1)
    }
    for(const z of [back,-3.18,.27,front]){
      plank([x,.59,z],[x,4.71,z],.29,.27,dark)
      plank([x,.67,z],[x,1.17,z],.37,.37,oak)
    }
    // Deep blue windows and reflected sunset on the glazed upper panes.
    for(const z of [-4.89,-1.4,1.97]){
      const u=x+side*.11
      roof([u,2.12,z-1.11],[u,2.12,z+1.11],[u,3.67,z+1.11],[u,3.67,z-1.11],[.036,.13,.22])
      for(const h of [2.12,3.04,3.67])trim([u,h,z-1.16],[u,h,z+1.16],.103,.1,cream)
      for(const offset of [-1.1,0,1.1])trim([u,2.11,z+offset],[u,3.68,z+offset],.104,.106,cream)
    }
    // Overhanging standing-seam roof, raised ridge and pale barge boards.
    const tip=5.56*side
    roof([0,7.88,back-.93],[tip,4.13,back-.93],[tip,4.13,4.69],[0,7.88,4.69],copper,2)
    for(let j=0;j<=16;j+=portable?2:1){
      const z=back-.92+j*.77
      trim([0,7.89,z],[tip,4.14,z],.061,.074,[.49,.089,.036],4,false)
    }
    trim([tip,4.14,back-1],[tip,4.14,4.72],.18,.24,black)
    for(const z of [back-.96,4.71])trim([0,7.89,z],[tip,4.12,z],.21,.26,cream)
  }
  trim([0,7.9,back-1],[0,7.9,4.78],.29,.22,[1.34,.29,.081])
  for(const z of [front,back]){
    wall([-4.65,.67,z],[4.65,.67,z],[4.65,4.76,z],[-4.65,4.76,z],dark,2)
    for(let i=0;i<13;i++){
      const x=-4.65+i*9.3/13,k=x+9.3/13
      wall([x,4.6,z],[k,4.6,z],[k,7.88-.67*abs(k),z],[x,7.88-.67*abs(x),z],scale(oak,.68+.31*randomPlank()))
    }
  }
  for(const side of [-1,1]){
    const x=3.06*side
    wall([0,.66,3.74],[x,.66,3.74],[x,4.31,3.74],[0,4.31,3.74],[.21,.51,.55])
    for(const u of [0,x])plank([u,.59,3.84],[u,4.53,3.84],.17,.23,wood)
    plank([.08*side,1,3.87],[x,3.81,3.87],.17,.19,wood)
    for(const h of [1,3.83])plank([0,h,3.84],[x,h,3.84],.18,.18,wood)
    for(const h of [1.32,3.51])trim([x,h,3.89],[x*.74,h,3.89],.083,.13,black)
    const lamp=side*3.86
    trim([lamp,2.99,3.94],[lamp,3.81,3.94],.42,.37,black)
    trim([lamp,3.11,4.16],[lamp,3.64,4.16],.31,.19,amber)
  }
  plank([-4.81,4.62,3.89],[4.81,4.62,3.89],.34,.36,dark)
  roof([-.92,5.03,3.73],[.92,5.03,3.73],[.92,6.44,3.73],[-.92,6.44,3.73],amber)
  for(const h of [5.04,5.75,6.44])plank([-.98,h,3.83],[.98,h,3.83],.136,.14,dark)
  for(const x of [-.92,0,.92])plank([x,5.03,3.82],[x,6.5,3.82],.15,.14,dark)
  // Lifebuoy, oar pegs, two gunwales and three leather thwarts.
  plank([-4.61,.58,5.41],[-4.61,2.28,5.41],.19,.24,dark)
  const buoy=t=>[-4.61+.52*cos(t),1.71+.52*sin(t),5.63]
  for(let i=0;i<16;i++)trim(buoy(i*PI/8),buoy((i+1)*PI/8),.185,.18,i%4===0?cream:copper,5,false)
  const keel=(i,side,k=1)=>{
    const t=i*.25-1
    return [3.21+.17*t+side*.69*k*(1-t*t),.304+.31*t*t-(1-k)*1.37,9.22+3.16*t]
  }
  for(const sign of [-1,1])for(let i=0;i<8;i++){
    const a=keel(i,sign),b=keel(i+1,sign)
    roof(a,b,keel(i+1,sign,.59),keel(i,sign,.59),[2.2,.51,.026])
    if(sign>0)roof(a,b,keel(i+1,-sign),keel(i,-sign),[.158,.059,.021])
    trim(a,b,.055,.089,cream,4,false)
    if(sign>0&&i%2===0&&i)plank(keel(i,-1),keel(i,1),.26,.105,wood)
  }
  trim(keel(8,1),[4.51,1.04,12.23],.039,.044,cream,4,false)
}

export const millRow=line(millrace.s)
export function millPoint(u,y,z){
  const r=millRow
  return [r.x+r.c*u-r.n*z,r.h+y,r.z+r.n*u+r.c*z]
}
export const axle=millPoint(9.88,3.54,0)
function flume(o,portable){
  const post=yard(o.timber,millPoint),strap=yard(o.iron,millPoint)
  const age=tint=>[tint[0]*.47,tint[1]*.61,tint[2]*.73]
  const woodwork=(a,b,w,h,tint)=>post(a,b,w,h,age(tint))
  const stone=yard(o.masonry,millPoint)
  // Braced trestle. The stream enters from a cutting in the uphill bank.
  for(const side of [-1,1]){
    const z=side*1.41
    // The foundation has dark mortar, alternating bed joints and a
    // projecting cap. Reuse the masonry batch for every stone.
    stone([9.88,-1.7,z],[9.88,1.29,z],2.86,.94,[.15,.17,.19])
    const walls=portable?1:3
    for(let i=0;i<walls;i++){
      const y=.11+(i+.5)*1.02/walls
      const cuts=i%2?[8.4,8.94,9.97,10.94,11.36]:[8.4,9.45,10.32,11.36]
      for(let j=1;j<cuts.length;j++){
        const k=.29+.13*(.5+.5*cos(i*8+j*4+side))
        stone([cuts[j-1]+.014,y,z],[cuts[j]-.014,y,z],1.034,1.02/walls-.025,[k,k*1.03,k*1.14])
      }
    }
    stone([8.33,1.23,z],[11.43,1.23,z],1.13,.217,[.57,.57,.53])
    woodwork([9.88,.8,z],[9.88,3.56,z],.41,.4,dark)
    for(const dir of [-1,1]){
      const x=9.88+dir*1.33
      woodwork([x,1.26,z],[9.88,3.44,z],.29,.34,oak)
      strap([x-.17,1.29,z],[x+.17,1.29,z],.38,.22,black)
    }
    woodwork([8.46,3.34,z],[11.3,3.34,z],.43,.34,wood)
    strap([9.88,3.1,z],[9.88,3.91,z],.67,.51,black)
    for(const u of [13.67,16.52,20.31]){
      woodwork([u,-1,z],[u,6.51+.08*(u-11),z],.35,.35,dark)
      woodwork([u,4.24,z],[u-2.47,6.41+.08*(u-11),z],.25,.25,oak)
      woodwork([u,6.3+.08*(u-11),z],[u,6.3+.08*(u-11),-z],.26,.32,wood)
    }
    for(let i=0;i<3;i++){
      const h=6.53+i*.28
      woodwork([10.71,h,.63*side],[25,h+1.14,.63*side],.16,.286,wood)
    }
    for(let j=0;j<9;j++){
      const x=10.93+j*1.52,h=6.37+.08*(x-10.72)
      strap([x,h,.73*side],[x,h+.91,.73*side],.083,.076,black)
    }
    // Splayed wooden sides contain the turbulent outflow until it
    // reaches the shallow gravel channel beside the riding line.
    const rim=x=>{
      const p=racePoint(x,side*1.16)
      p[1]+=.087+.067*(x-4.18)
      return p
    }
    for(const [a,b] of [[4.18,5.42],[5.42,6.83],[6.83,8.35]]){
      beam(o.timber,rim(a),rim(b),.18,.304,age(oak),4,1,true)
      const p=rim(a)
      beam(o.iron,[p[0],p[1]-.31,p[2]],[p[0],p[1]+.186,p[2]],.205,.122,black,4,1,true)
    }
  }
  woodwork([10.79,6.44,0],[24.99,7.58,0],1.39,.22,dark)
  strap([9.88,3.54,-1.94],[9.88,3.54,1.94],.57,.57,black,8,false)
  for(const z of [-1.94,1.94])strap([9.88,3.54,z],[9.88,3.54,z*1.07],.43,.43,copper)
}

export function buildBanks(batches,s,slab,portable){
  const contains=at=>s<=at&&at<s+slab
  if(contains(1375))boathouse(batches,portable)
  if(contains(millrace.s))batches.masonry.stone=true
  if(contains(millrace.s))flume(batches,portable)
}
