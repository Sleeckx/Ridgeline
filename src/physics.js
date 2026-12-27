import {clamp,mix,smooth,damp,line,roadHeight,LENGTH,GATES,sector} from './course.js'
const {abs,sign,atan,sin,cos,max,min}=Math
export const STEP=1/120
const ratios=[0,425,305,235,194,163]
export function reset(){
  const r=line(0)
  return {s:0,u:0,velocity:0,v:0,vy:0,y:roadHeight(r,0),pitch:atan(r.gr),roll:0,steer:0,heading:r.a,
    time:0,gear:1,rpm:1950,shift:0,throttle:0,brake:0,travel:0,sv:0,grounded:true,land:0,air:0,jump:0,
    kick:0,rough:0,top:0,airtime:0,bestAir:0,splits:[],section:0,turn:0,shade:0,side:0,apex:0}
}
export function step(p,dt,input){
  const r=line(p.s),v=p.v,off=abs(p.u)/r.w,edge=smooth(.74,1.045,off)
  const preview=line(p.s+v*.54+3),next=line(p.s+v*1.2+5)
  const k=r.k*.58+preview.k*.42, corner=clamp(k*39,-1,1)
  const assist=input.assist??.55
  p.steer=damp(p.steer,clamp(input.steer,-1,1),p.grounded?9:4,dt)
  p.brake=damp(p.brake,input.brake||0,12,dt)
  p.rough=damp(p.rough,edge,9,dt)
  // Friction budget is shared by cornering and braking. On an outside line the bank adds grip.
  const inside=clamp(sign(corner)*p.u/r.w,-1,1)
  const demand=v*v*abs(k)
  const grip=(10.6+abs(r.bank)*10)*(1-edge*.37)*(1-p.brake*.28)
  const slip=clamp((demand-grip)*.08)
  const autoLift=smooth(.011,.037,max(abs(k),abs(next.k)*.86))*(1-.5*assist)
  p.throttle=damp(p.throttle,(1-p.brake)*(1-autoLift*.62),7,dt)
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
  const scrub=edge*(3+v*.49)+slip*(3+v*.14)+autoLift*1.66
  let accel=p.grounded?power-drag-p.brake*13.8-scrub-9.81*sin(atan(r.gr))-.56:-drag*.27
  if(v<5&&p.brake<.15)accel=max(2.4,accel)
  p.v=clamp(v+accel*dt,0,42)
  // A damped steering assist leaves the rider in charge of the racing line.
  const centrifugal=k*v*v,correction=centrifugal*(.43-.16*assist)
  const target=p.steer*min(8.5,v*.49)-correction*(.68+.32*slip)-p.u*(.67+assist*1.07)
  p.velocity=damp(p.velocity,target,p.grounded?5.8-edge*1.8:.42,dt)
  p.u+=p.velocity*dt
  const stop=r.w*1.055
  p.kick=max(0,p.kick-dt*3)
  if(abs(p.u)>stop){
    if(abs(p.velocity)>1.18){p.kick=.48;p.v*=.89}
    p.u=sign(p.u)*stop
    p.velocity*=-.22
  }
  const along=Math.sqrt(max(0,p.v*p.v-p.velocity*p.velocity))
  const ds=along*dt/clamp(1-p.u*r.k,.86,1.14)
  const prev=p.s
  p.s=min(LENGTH,p.s+ds)
  p.time+=dt*(prev+ds>LENGTH?(LENGTH-prev)/ds:1)
  p.top=max(p.top,p.v)
  const q=line(p.s),floor=roadHeight(q,p.u)
  const back=roadHeight(line(p.s-.73),p.u),front=roadHeight(line(p.s+.73),p.u)
  const grade=(front-back)/1.46,vy=along*grade+q.bank*p.velocity
  p.land=max(0,p.land-dt*4)
  // Contact follows the wheelbase. A crest can unload both wheels into ballistic flight.
  const curvature=(line(p.s+1.35).h+line(p.s-1.35).h-2*q.h)/1.8225
  if(p.grounded && p.v>12 && curvature*p.v*p.v < -14 && grade>.025 && p.land===0){
    p.grounded=false;p.air=0;p.vy=vy
  }
  if(!p.grounded){
    p.vy-=9.81*dt;p.y+=p.vy*dt;p.air+=dt
    if(p.y<=floor&&p.air>.066){
      const impact=clamp((vy-p.vy)/8)
      p.land=impact;p.sv-=impact*3.1;p.grounded=true;p.v*=1-impact*.03
      if(p.air>.18){p.airtime+=p.air;p.bestAir=max(p.air,p.bestAir)}
      p.air=0
    }
  }
  if(p.grounded){p.y=floor;p.vy=vy}
  p.jump=max(0,p.y-floor)
  const bump=p.grounded?clamp(curvature*v*v*.003,-.07,.08)+sin(p.s*3.2)*.018*(1+edge*2)*clamp(v*.1):-.11
  p.sv+=((bump-p.travel)*175-18*p.sv)*dt
  p.travel+=p.sv*dt
  const lean=atan(centrifugal/16)*.69+p.steer*.16+p.velocity*.02
  p.roll=damp(p.roll,clamp(lean,-.86,.86),5,dt)
  p.pitch=damp(p.pitch,atan(p.grounded?grade:p.vy/max(1,p.v))+.007*accel,5.9,dt)
  p.heading=damp(p.heading,mix(q.a,line(p.s+4+v*.2).a,.44)+p.velocity*.017,11,dt)
  p.side=damp(p.side,p.velocity,6,dt)
  p.turn=corner
  p.apex=inside
  if(p.s>=GATES[p.section+1]&&p.s<LENGTH){p.splits.push(p.time);p.section=sector(p.s)}
  return p.s>=LENGTH
}
