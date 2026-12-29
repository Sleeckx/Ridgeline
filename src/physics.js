import {collectSoil} from './tire.js'
import {steerFork} from './steering.js'
import {relaxed,balance} from './balance.js'
import {wetZone,sprayRunoff} from './runtime/index.js'
import {clamp,mix,smooth,damp,line,roadHeight,verge,LENGTH,GATES,sector,openRidge,onSpan,underRoof} from './course.js'
const {abs,sign,atan,sin,cos,max,min}=Math
export const STEP=1/120
const ratios=[0,425,305,235,194,163]
export function reset(){
  const r=line(0)
  return {s:0,fork:0,spin:0,spinRate:0,rearSpin:0,rearRate:0,u:0,velocity:0,v:0,vy:0,y:roadHeight(r,0),pitch:atan(r.gr),roll:0,steer:0,heading:r.a,
    body:relaxed(),manual:false,time:0,gear:1,rpm:1950,shift:0,throttle:0,brake:0,travel:0,sv:0,grounded:true,land:0,air:0,jump:0,mud:0,treadSoil:0,
    flight:null,drift:0,kick:0,rough:0,hopDelay:0,hopHeld:false,departure:null,resetTime:0,recoveries:0,resetAt:0,resetSpeed:0,guard:0,lastSafe:0,top:0,airtime:0,bestAir:0,splits:[],section:0,turn:0,shade:0,side:0,apex:0}
}
export function practiceAt(station){
  const p=reset(),s=clamp(station,0,LENGTH-1),r=line(s)
  return Object.assign(p,{practice:true,start:s,s,lastSafe:s,y:roadHeight(r,0),
    pitch:atan(r.gr),heading:r.a,section:sector(s)})
}
// Only the near physical surface is sampled here. The distant ring and all
// rendering detail are independent of these fixed steps.
function height(r,u){return abs(u)<=r.w?roadHeight(r,u):verge(r,u)}
function registerAir(p){
  if(p.air>.18){p.airtime+=p.air;p.bestAir=max(p.air,p.bestAir)}
  p.air=0
}
function startReturn(p){
  registerAir(p)
  p.resetTime=.76;p.recoveries++
  p.resetAt=max(GATES[p.section],p.lastSafe-2)
  p.resetSpeed=clamp(p.v*.46,6,14)
}
function returning(p,dt){
  p.time+=dt
  p.resetTime=max(0,p.resetTime-dt)
  if(p.resetTime<.42&&!p.guard){
    const r=line(p.resetAt)
    Object.assign(p,{s:p.resetAt,u:0,v:p.resetSpeed,velocity:0,vy:r.gr*p.resetSpeed,y:roadHeight(r,0),
      grounded:true,departure:null,flight:null,drift:0,air:0,jump:0,pitch:atan(r.gr),roll:0,heading:r.a,guard:.62,hopDelay:.3,
      kick:0,steer:0,sv:0,travel:0,land:.35,rough:0,side:0})
  }
  return false
}
// Leave the local road frame on take-off. Cartesian horizontal momentum stays
// continuous even when the path curves to the right underneath the rider.
function leaveRidge(p,r){
  const along=Math.sqrt(max(0,p.v*p.v-p.velocity*p.velocity))
  const lateral=min(-2.2,p.velocity)
  const vx=along*r.n+lateral*r.c,vz=-along*r.c+lateral*r.n
  p.departure={x:r.x+r.c*p.u,z:r.z+r.n*p.u,vx,vz,age:0,station:p.s,startY:p.y}
  if(p.grounded){
    // A committed departure unloads the suspension as the front clears the
    // shoulder. Ignore the first small crest at the lip on the trailing tyre.
    const lift=2.28+min(1.26,p.v*.059)
    p.vy=clamp(max(p.vy,along*r.gr+lateral*r.bank),-.18*p.v,.27*p.v)+lift
    p.grounded=false;p.air=0
  }
}
function fly(p,dt,input){
  const a=p.departure,r=line(p.s)
  p.time+=dt;p.air+=dt;a.age+=dt
  a.x+=a.vx*dt;a.z+=a.vz*dt
  p.y+=(p.vy-4.905*dt)*dt;p.vy-=9.81*dt
  const projected=(a.x-r.x)*r.n-(a.z-r.z)*r.c
  p.s=clamp(p.s+projected/clamp(1-p.u*r.k,.64,1.42),0,GATES[p.section+1]-.02)
  const q=line(p.s)
  p.u=(a.x-q.x)*q.c+(a.z-q.z)*q.n
  const terrain=height(q,p.u)
  p.jump=max(0,p.y-terrain)
  p.steer=damp(p.steer,0,6,dt);p.turn=0
  p.pitch=damp(p.pitch,atan(p.vy/max(1,p.v)),5,dt)
  p.roll=damp(p.roll,0,2.1,dt)
  p.travel=damp(p.travel,-.10,8,dt)
  p.brake=damp(p.brake,input.brake||0,5,dt)
  p.rpm=damp(p.rpm,p.brake>.6?4300:8820,3.9,dt)
  // Rejoin a returning bend if it really passes under the tyres.
  if(p.y<=terrain&&a.age>.21&&p.vy<=0){
    if(abs(p.u)<q.w*.92&&p.vy<0){
      p.departure=null;p.grounded=true;p.y=terrain;p.velocity=0;p.land=1;p.sv=-3.1
      p.v*=.86;registerAir(p)
    }else startReturn(p)
  }else if(abs(p.u)>29||a.startY-p.y>24||a.age>2.95||p.s>GATES[p.section+1]-.03)startReturn(p)
  return false
}
export function step(p,dt,input){
  p.manual=input.assist===0||input.assist===false
  const done=advance(p,dt,input)
  steerFork(p,dt,input.steer??0)
  balance(p,dt)
  return done
}
// In manual mode heading lives in world space. Project a straight wheel
// displacement back onto the curved, graded survey for contact and timing.
// Neither the upcoming bend nor distance from the centre steers the bars.
function freeSteer(p,r,dt,rate){
  if(p.grounded)p.heading+=rate*dt
  const bearing=p.heading-p.drift,delta=bearing-r.a
  const horizontal=Math.sqrt(1-r.gr*r.gr),speed=p.v*horizontal
  if(speed<.00001){p.velocity=0;return 0}
  const ds=speed*cos(delta)*dt/clamp(horizontal-p.u*r.k,.55,1.4)
  const q=line(p.s+ds)
  const x=r.x+r.c*p.u+sin(bearing)*speed*dt-q.x
  const z=r.z+r.n*p.u-cos(bearing)*speed*dt-q.z
  p.u=(x*q.c+z*q.n)/(q.c*q.c+q.n*q.n)
  p.velocity=speed*sin(bearing-q.a)
  return ds+(x*q.n-z*q.c)/clamp(Math.sqrt(1-q.gr*q.gr)-p.u*q.k,.55,1.4)
}
// Save actual velocity at tyre separation, including any sideways slip.
// The front wheel can still turn, but only tyre contact can redirect the bike.
function launch(p,r){
  const speed=p.v*Math.sqrt(max(0,1-r.gr*r.gr))
  const across=clamp(p.velocity,-speed,speed)
  const along=Math.sqrt(max(0,speed*speed-across*across))
  const bearing=p.heading-p.drift
  const vx=p.manual?speed*sin(bearing):along*r.n+across*r.c
  const vz=p.manual?-speed*cos(bearing):-along*r.c+across*r.n
  return {x:r.x+r.c*p.u,z:r.z+r.n*p.u,vx,vz,age:0,station:p.s,startY:p.y}
}

// Recover survey coordinates from the world trajectory solely to test
// terrain contact, boundaries and timing gates. The track does no steering.
function locateFlight(p,a){
  let r=line(p.s)
  for(let i=0;i<5;i++){
    const error=(a.x-r.x)*r.n-(a.z-r.z)*r.c
    if(abs(error)<1e-8)break
    const u=(a.x-r.x)*r.c+(a.z-r.z)*r.n
    p.s+=error/clamp(Math.sqrt(1-r.gr*r.gr)-u*r.k,.5,1.5)
    r=line(p.s)
  }
  p.u=((a.x-r.x)*r.c+(a.z-r.z)*r.n)/(r.c*r.c+r.n*r.n)
  p.velocity=a.vx*r.c+a.vz*r.n
  return r
}

function airborne(p,dt,input){
  const a=p.flight??launch(p,line(p.s)),prev=p.s
  p.flight=a
  a.x+=a.vx*dt;a.z+=a.vz*dt;a.age+=dt
  p.y+=(p.vy-4.905*dt)*dt;p.vy-=9.81*dt
  p.air+=dt
  const q=locateFlight(p,a)
  p.time+=dt*(p.s>LENGTH?clamp((LENGTH-prev)/(p.s-prev)):1)
  p.steer=damp(p.steer,0,8,dt)
  p.turn=0;p.land=max(0,p.land-dt*4);p.kick=max(0,p.kick-dt*3)
  p.throttle=damp(p.throttle,clamp(input.throttle??1),7,dt)
  p.brake=damp(p.brake,input.brake||0,12,dt)
  p.shift=max(0,p.shift-dt)
  p.rpm=damp(p.rpm,1900+p.throttle*7200,5,dt)
  p.roll=damp(p.roll,0,2.1,dt)
  p.pitch=damp(p.pitch,atan(p.vy/max(1,p.v)),5.9,dt)
  p.sv+=((-.11-p.travel)*175-18*p.sv)*dt;p.travel+=p.sv*dt
  const floor=height(q,p.u)
  p.jump=max(0,p.y-floor)
  // Preserve the actual launch momentum if a normal jump clears the ridge.
  if(p.u < -q.w-.21 && p.velocity<-.6 && openRidge(q)){
    p.departure=a;p.flight=null
    return false
  }
  const wall=onSpan(p.s)?3.12:underRoof(p.s)?4.08:Infinity
  if(abs(p.u)>wall && p.jump<1.17){
    const side=sign(p.u),hit=max(0,p.velocity*side)
    p.u=wall*side
    a.x=q.x+q.c*p.u;a.z=q.z+q.n*p.u
    a.vx-=1.24*hit*side*q.c;a.vz-=1.24*hit*side*q.n
    p.velocity=-.24*hit*side;p.v*=1-min(.15,hit*.017)
  }
  if(p.y<=floor && p.air>.066){
    const grade=(height(line(p.s+.73),p.u)-height(line(p.s-.73),p.u))/1.46
    const vy=(a.vx*q.n-a.vz*q.c)*grade+q.bank*p.velocity
    const impact=clamp((vy-p.vy)/8)
    p.land=impact;p.sv-=impact*3.1;p.v*=1-impact*.03
    p.y=floor;p.vy=vy;p.grounded=true;p.flight=null;p.jump=0
    registerAir(p)
    if(abs(p.u)>q.w+3.45){startReturn(p);return false}
  }
  if(p.s>=LENGTH){p.s=LENGTH;return true}
  if(p.s>=GATES[p.section+1]){p.splits.push(p.time);p.section=sector(p.s)}
  return false
}
function advance(p,dt,input){
  if(p.resetTime>0)return returning(p,dt)
  if(p.departure)return fly(p,dt,input)
  p.guard=max(0,p.guard-dt)
  p.hopDelay=max(0,p.hopDelay-dt)
  const hop=input.jump&&!p.hopHeld&&p.grounded&&p.hopDelay===0
  p.hopHeld=!!input.jump
  if(!p.grounded)return airborne(p,dt,input)
  if(p.guard>0&&!p.manual)input={...input,steer:0}
  const r=line(p.s),v=p.v,off=abs(p.u)/r.w,edge=smooth(.84,1.34,off)
  const preview=line(min(LENGTH,p.s+v*.54+3)),next=line(min(LENGTH,p.s+v*1.2+5))
  const course=r.k*.58+preview.k*.42
  const assist=input.assist??.55
  p.steer=damp(p.steer,clamp(input.steer??0,-1,1),p.grounded?14.4:5,dt)
  const yawRate=p.steer*min(v*.17,1.64,41/max(1,v)+.29)*(1-.24*edge-.14*p.mud)
  const k=p.manual?yawRate/max(1,v):course,corner=clamp(k*39,-1,1)
  p.brake=damp(p.brake,input.brake||0,12,dt)
  p.rough=damp(p.rough,edge,9,dt)
  // Friction budget is shared by cornering and braking. On an outside line the bank adds grip.
  const inside=clamp(sign(corner)*p.u/r.w,-1,1)
  const demand=v*v*abs(k)
  // Sample the crossing independently of rendering. Retain the same
  // surveyed wheel heights and let the tread shed mud over a few metres.
  const wash=p.grounded&&wetZone(p.s)>0?sprayRunoff(p.u/r.w,p.s):null
  const wet=wash?.pool||0
  const targetMud=wash?clamp(.31*wash.damp+.56*wash.clay+.2*wet):0
  p.mud=damp(p.mud,targetMud,targetMud>p.mud?18:4,dt)
  collectSoil(p,dt)
  const grip=(wash?.grip??1)*(10.6+abs(r.bank)*10)*(1-edge*.37)*(1-p.brake*.28)*(1-.13*p.mud-.06*wet)
  const slip=clamp((demand-grip)*.08)
  // Scrub outwards as lateral demand saturates the contact patch. The
  // tyre hooks up progressively again when the rider straightens the bars.
  const skew=sign(k)*smooth(6,19,v)*smooth(.55,1.95,demand/grip)*(.041+.028*p.mud+.018*edge)
  p.drift=damp(p.drift,skew,abs(skew)>abs(p.drift)?7:10,dt)
  const autoLift=smooth(.011,.037,max(abs(course),abs(next.k)*.86))*(1-.5*assist)
  const gas=clamp(input.throttle??1)
  p.throttle=damp(p.throttle,gas*(1-p.brake)*(1-autoLift*.62),7,dt)
  p.shift=max(0,p.shift-dt)
  const shaft=ratios[p.gear]*v
  if(!p.shift&&p.grounded){
    if(shaft>7810&&p.gear<5){p.gear++;p.shift=.16}
    else if(shaft<4680&&p.gear>1){p.gear--;p.shift=.12}
  }
  p.rpm=damp(p.rpm,p.grounded?clamp(max(1900+p.throttle*1350,v*ratios[p.gear]),1800,9200):min(9100,p.rpm+500*p.throttle),14,dt)
  const torque=(1-.047*(p.gear-1))*(1-.51*smooth(6700,8950,p.rpm))
  const power=(p.shift?.13:1)*p.throttle*torque*8.15
  const drag=.0047*v*v
  const scrub=edge*(2.5+v*.27)+slip*(3+v*.14)+autoLift*1.66+clamp(v/11)*(.56*p.mud+.95*wet)
  let accel=p.grounded?power-drag-p.brake*13.8-scrub-9.81*sin(atan(r.gr))-.56:-drag*.27
  // Closed throttle engages engine braking. Hold the bike on the downhill
  // grid until the rider applies power, including after a complete stop.
  if(!gas&&p.grounded)accel=v?min(accel-1.6,-.6):0
  else if(gas&&v<5&&p.brake<.15)accel=max(2.4,accel)
  p.v=clamp(v+accel*dt,0,42)
  const centrifugal=k*v*v
  let travel
  if(p.manual){
    travel=freeSteer(p,r,dt,yawRate)
    if(travel<0){startReturn(p);return false}
  }else{
    const correction=clamp(centrifugal*(.43-.16*assist),-2.85,2.85)
    const control=smooth(.26,.94,abs(p.steer))
    const steer=p.steer*min(10.65,v*.67)*(.62+.38*control)
    const restoring=p.u*(.79+assist*1.19)*(1-.91*control)
    const target=steer-p.drift*v*.51-correction*(.68+.26*slip)*(1-control*.91)-restoring
    p.velocity=damp(p.velocity,clamp(target,-.76*p.v,.76*p.v),7.4-edge*1.35-1.6*p.mud,dt)
    p.u+=p.velocity*dt
  }
  // The new barriers are solid. A glancing hit scrubs speed once and
  // guides the rider down the deck. Other exposed shoulders stay launchable.
  const limit=onSpan(p.s)?3.12:underRoof(p.s)?4.08:Infinity
  if(abs(p.u)>limit){
    const side=sign(p.u),hit=max(0,p.velocity*side)
    p.u=limit*side
    p.velocity=-.24*hit*side
    if(hit>1.7){p.v*=1-min(.15,hit*.017);p.kick=.15}
    if(p.manual&&hit>0)p.heading=r.a+Math.asin(clamp(p.velocity/max(1,p.v),-.7,.7))
  }
  if(off<.84&&p.grounded)p.lastSafe=p.s
  p.kick=max(0,p.kick-dt*3)
  // The left shoulder drops away on the open ridge. Nothing clamps lateral
  // movement at the edge marker. On the high side riders can climb the bank.
  if(p.u < -r.w-.21&&p.velocity<-.6&&p.v>4.5&&openRidge(r)){
    leaveRidge(p,r);return fly(p,dt,input)
  }
  if(abs(p.u)>r.w+3.45){startReturn(p);return false}
  const along=Math.sqrt(max(0,p.v*p.v-p.velocity*p.velocity))
  const ds=travel??along*dt/clamp(1-p.u*r.k,.86,1.14)
  const prev=p.s
  p.s=min(LENGTH,p.s+ds)
  p.time+=dt*(prev+ds>LENGTH?(LENGTH-prev)/ds:1)
  p.top=max(p.top,p.v)
  const q=line(p.s),floor=height(q,p.u)
  const back=height(line(p.s-.73),p.u),front=height(line(p.s+.73),p.u)
  const grade=(front-back)/1.46,vy=along*grade+q.bank*p.velocity
  p.land=max(0,p.land-dt*4)
  // Contact follows the wheelbase. A crest can unload both wheels into ballistic flight.
  const curvature=(line(p.s+1.35).h+line(p.s-1.35).h-2*q.h)/1.8225
  if(hop&&p.v>2.1&&!p.guard){
    const impulse=2.76+min(1.86,p.v*.059)+clamp(grade,0,.24)*3.1
    p.grounded=false;p.air=0;p.vy=vy+impulse
    p.hopDelay=.86;p.sv=-1.24;p.kick=.18
  }else if(p.grounded && p.v>12 && curvature*p.v*p.v < -14 && q.gr>.025 && p.land===0){
    // Ruts and tread noise move the suspension. Only the surveyed ramp
    // and the rider's velocity across the bank launch the whole bike.
    p.grounded=false;p.air=0;p.vy=along*q.gr+q.bank*p.velocity
  }
  if(!p.grounded){
    p.flight=launch(p,q)
    p.y+=(p.vy-4.905*dt)*dt;p.vy-=9.81*dt;p.air=dt
    p.turn=0
  }
  if(p.grounded){p.y=floor;p.vy=vy}
  p.jump=max(0,p.y-floor)
  const bump=p.grounded?clamp(curvature*v*v*.003,-.07,.08)+sin(p.s*3.2)*.018*(1+edge*2)*clamp(v*.1):-.11
  p.sv+=((bump-p.travel)*175-18*p.sv)*dt
  p.travel+=p.sv*dt
  const lean=atan(centrifugal/16)*.69+p.steer*.244+(p.manual?0:p.velocity*.021)
  if(p.grounded)p.roll=damp(p.roll,clamp(lean,-.86,.86),5,dt)
  p.pitch=damp(p.pitch,atan(p.grounded?grade:p.vy/max(1,p.v))+.007*accel,5.9,dt)
  if(p.grounded&&!p.manual)p.heading=damp(p.heading,mix(q.a,line(p.s+4+v*.2).a,.44)+atan(p.velocity/max(9,p.v))*.71+p.drift,12.5,dt)
  p.side=damp(p.side,p.velocity,6,dt)
  p.turn=p.grounded?corner:0
  p.apex=inside
  if(p.s>=GATES[p.section+1]&&p.s<LENGTH){p.splits.push(p.time);p.section=sector(p.s)}
  return p.s>=LENGTH
}

// Timing ends at the gate. The same 120 Hz clock keeps the suspension, tyres,
// downshifts and cockpit moving on the untimed approach to the overlook.
export function beginCoast(p){
  if(p.coast)return
  const speed=p.v
  const finishAir=p.air>.18?p.air:0
  p.airtime+=finishAir;p.bestAir=max(p.bestAir,finishAir)
  p.coast={speed,duration:min(234/max(1,speed),clamp(6.25*speed/38,2.1,6.25)),age:0,progress:0,startU:p.u,
    yaw:0,look:0,targetYaw:0,targetLook:0}
}
export function coastStep(p,dt){
  const c=p.coast
  if(!c||c.progress===1)return true
  // Crossing the finish gate freezes the clock, even during a jump.
  // Wait for contact before starting the automatic slowdown and centering.
  if(p.flight&&!p.grounded){
    const a=p.flight
    a.x+=a.vx*dt;a.z+=a.vz*dt;a.age+=dt
    const q=locateFlight(p,a),floor=height(q,p.u)
    p.y+=(p.vy-4.905*dt)*dt;p.vy-=9.81*dt
    p.jump=max(0,p.y-floor);p.air+=dt
    p.pitch=damp(p.pitch,atan(p.vy/max(1,p.v)),5.9,dt)
    if(p.y<=floor){
      p.land=clamp((q.gr*p.v-p.vy)/9)
      p.sv-=p.land*2.7;p.grounded=true;p.y=floor;p.vy=q.gr*p.v
      p.flight=null;p.air=0;c.startU=p.u
      c.duration=min(c.duration,2*max(1,LENGTH+117-p.s)/max(1,p.v))
    }
    steerFork(p,dt,0)
    balance(p,dt)
    return false
  }
  const was=p.v
  c.age+=dt
  c.progress=clamp(c.age/c.duration)
  p.v=c.speed*.5*(1+cos(Math.PI*c.progress))
  p.s+=(p.v+was)*.5*dt
  const r=line(p.s)
  p.u=c.startU*(1-smooth(0,.82,c.progress))
  p.velocity=damp(p.velocity,0,9,dt)
  const terrain=height(r,p.u)
  const slow=(was-p.v)/dt
  p.land=max(0,p.land-dt*4)
  if(!p.grounded){
    p.y+=(p.vy-4.905*dt)*dt;p.vy-=9.81*dt
    if(p.y<=terrain){
      p.land=clamp((r.gr*p.v-p.vy)/9)
      p.sv-=p.land*2.7;p.grounded=true
    }
  }
  if(p.grounded){p.y=terrain;p.vy=r.gr*p.v}
  p.jump=max(0,p.y-terrain)
  p.air=0
  const bump=p.grounded?clamp(p.v*.08)*sin(p.s*3.2)*.013-slow*.0065:-.08
  p.sv+=((bump-p.travel)*175-18*p.sv)*dt
  p.travel+=p.sv*dt
  p.steer=damp(p.steer,0,7,dt)
  p.rough=damp(p.rough,0,5,dt)
  p.turn=clamp(r.k*39,-1,1)
  p.roll=damp(p.roll,atan(r.k*p.v*p.v/16)*.69,5,dt)
  p.pitch=damp(p.pitch,atan(r.gr)-.006*slow,7,dt)
  p.heading=damp(p.heading,mix(r.a,line(p.s+4+p.v*.2).a,.44),12.5,dt)
  p.throttle=damp(p.throttle,0,7,dt)
  p.brake=damp(p.brake,clamp(slow*.084),12,dt)
  p.shift=max(0,p.shift-dt)
  if(!p.shift&&p.v*ratios[p.gear]<4350&&p.gear>1){p.gear--;p.shift=.11}
  p.rpm=damp(p.rpm,max(1830,ratios[p.gear]*p.v),12,dt)
  p.kick=max(0,p.kick-dt*3)
  steerFork(p,dt)
  balance(p,dt)
  return c.progress===1
}
