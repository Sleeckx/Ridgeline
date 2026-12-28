import {clamp,smooth,damp,line} from './course.js'

const {sin,cos,min,max,abs}=Math
export function relaxed(){
  return {lean:0,hips:0,rise:0,dip:0,twist:0,chin:0,look:0,brace:0,spread:0,foot:0,
    riseSpeed:0,leanSpeed:0,hipSpeed:0,dipSpeed:0,compression:0,lastSpeed:0,lastImpact:0,
    forkTravel:0,shockTravel:0,forkSpeed:0,shockSpeed:0}
}
function spring(b,value,velocity,target,hz,damping,dt){
  const k=hz*6.28318530718
  b[velocity]+=((target-b[value])*k*k-2*damping*k*b[velocity])*dt
  b[value]+=b[velocity]*dt
}

// One-way passenger of the 120 Hz clock. Rider animation cannot write any
// suspension, steering, collision or timing quantity. It runs with either view.
export function balance(p,dt){
  const b=p.body
  if(p.resetTime){Object.assign(b,relaxed());b.lastSpeed=p.v;return}
  const v=p.v,t=p.time+(p.coast?.age||0),r=line(p.s)
  const speed=smooth(1,21,v)
  const next=line(p.s+v*.39+1),exit=line(p.s+v*.72+2.6)
  const yaw=p.manual?p.steer:clamp((exit.a-r.a)*1.6,-1,1)
  const drive=clamp((v-b.lastSpeed)/dt/10,-1,1)
  const corner=clamp(.65*p.roll+(p.manual?0:.61*next.k*36*speed)+.53*p.steer,-1,1)
  const turn=abs(corner),air=smooth(0,.27,p.air)
  const ridge=p.departure?smooth(0,.49,p.departure.age):0
  const forward=r.gr-next.gr
  const crest=clamp((forward-.029)*4)*speed
  const bend=clamp((next.gr-r.gr-.064)*3.9)*speed
  const fork=clamp(p.sv*.15+p.travel*2.7,-.43,.37)
  const landing=p.land
  const brake=p.brake*.97+.12*max(0,-drive)
  const traction=p.throttle*(.63+.37*max(0,drive))
  // Independent compression relative to loaded sag, positive towards the
  // chassis. Load transfer, wheelbase-delayed trail bumps and the measured
  // impact impulse feed only the draw rig. All distances are metres.
  const load=clamp(brake+.36*max(0,-drive)-.56*max(0,drive),-.59,1)
  const bump=s=>.014*sin(s*3.2)+.007*sin(s*6.37+.73)
  const roughness=smooth(2,10,v)*(1+1.6*p.rough)
  const inertia=clamp(-p.sv*.029-p.travel*.34,-.033,.051)
  const front=p.grounded?.084*load+.054*landing+inertia+roughness*bump(p.s+.72):-.094
  const rear=p.grounded?-.055*load+.071*landing+inertia*.73+roughness*bump(p.s-.72):-.108
  if(landing>b.lastImpact+.051){
    b.forkSpeed+=landing*(p.pitch<0?3.92:2.86)
    b.shockSpeed+=landing*(p.pitch<0?2.45:3.78)
  }
  spring(b,'forkTravel','forkSpeed',front,3.98,.49,dt)
  spring(b,'shockTravel','shockSpeed',rear,3.34,.5,dt)
  b.forkTravel=clamp(b.forkTravel,-.104,.151)
  b.shockTravel=clamp(b.shockTravel,-.117,.174)
  // Anticipate the exit with the eyes and shoulders. The pelvis shifts outside
  // the bike while the upper body comes forward over the inside grip.
  const sight=clamp(.42*yaw+.21*p.steer+.14*p.turn,-.58,.58)
  const twist=clamp(.21*corner+.19*yaw+.18*p.steer,-.44,.44)
  const lean=clamp(.285*corner+.075*p.steer-.087*p.roll,-.32,.32)
  const hips=clamp(-.086*corner-.047*p.roll+.02*p.velocity*.1,-.114,.114)
  const onBike=1-ridge
  spring(b,'lean','leanSpeed',lean*onBike+p.steer*.245*ridge,2.52,.62,dt)
  spring(b,'hips','hipSpeed',hips*onBike-.059*p.steer*ridge,2.03,.68,dt)
  b.twist=damp(b.twist,twist*onBike+.23*p.steer*ridge,10.6,dt)
  b.look=damp(b.look,sight*onBike+.37*p.steer*ridge,13.8,dt)
  // Toe up and load the outside foot on tight hairpins. An airborne rider
  // re-centres the inside boot before contact, including on manual jumps.
  const foot=corner*smooth(.42,.91,turn)*smooth(5,14,v)*(1-.8*smooth(25,40,v))
  b.foot=damp(b.foot,p.grounded?foot:0,9.1,dt)
  // The knees absorb short bumps while the torso resists the fork movement.
  const rough=speed*(.012*sin(p.s*.93)+.0065*sin(p.s*1.83)+.013*sin(t*6.1))
  const upright=speed*(.063+.026*cos(p.s*.217)-.074*turn+.066*bend+.11*crest+.086*p.rough)
  const unweight=air*(.157+.04*sin(p.air*6.6))+.048*clamp(-p.vy/12)*air
  const stand=clamp(upright*(1-air)+unweight+.062*brake+rough+.094*fork-.18*landing,-.019,.206)
  if(landing>b.lastImpact+.051){b.riseSpeed-=1.39*landing;b.dipSpeed+=2.42*landing}
  spring(b,'rise','riseSpeed',stand,3.54,.48,dt)
  b.rise=clamp(b.rise,-.028,.208)
  const lift=clamp(b.rise/.18)
  const dip=clamp(.159*traction+.113*turn+.18*lift+.155*crest-.21*brake+.155*landing+.057*air-.39*fork,-.24,.49)
  spring(b,'dip','dipSpeed',dip,2.75,.65,dt)
  b.chin=damp(b.chin,clamp(-.46*p.pitch+.16*(exit.gr-r.gr)-.1*traction+.12*brake-.18*landing,-.33,.28),8.1,dt)
  b.brace=damp(b.brace,clamp(.56*brake+.24*turn+.48*air+.78*landing+.4*crest+.18*lift),10,dt)
  b.spread=damp(b.spread,clamp(.27*turn+.21*brake+.38*air+.27*crest+.49*landing+.17*p.rough),8.5,dt)
  b.compression=damp(b.compression,clamp(landing-.82*fork+.39*p.kick,0,1.1),16,dt)
  b.lastSpeed=v;b.lastImpact=landing
}
