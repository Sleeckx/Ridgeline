import {clamp,line,mix,random,smooth,verge} from './course.js'

const {abs,atan2,ceil,cos,hypot,max,min,sin,sqrt}=Math
const forkZ=.416/hypot(.91,.416)
const swingRadius2=.639**2+.061**2

// Same loaded wheelbase as flyingRig. A recorded sample without suspension
// travel uses the neutral fork and swing-arm lengths.
export function tyreContact(p,front){
  const yaw=p.heading-line(p.s).a
  const offset=front?.726-forkZ*(p.body?.forkTravel??0)
    :-.076-sqrt(swingRadius2-((p.body?.shockTravel??0)-.061)**2)
  return {s:p.s+offset*cos(yaw),u:p.u+offset*sin(yaw)}
}

const touching=p=>p.grounded&&!p.flight&&!p.departure&&!p.resetTime&&!p.tour
const capacity=256

// The displaced water has its own ring so that a dense patch of mud or a
// camera change can't evict the airborne fan. Both renderers use the same
// depth-tested droplet and mist primitives.
export function tyreSpray(sample,light){
  const pool=Array.from({length:capacity},()=>({end:-1}))
  const front={front:true},rear={front:false}
  let head=0,until=-1,down=false
  function remember(w,p){
    const contact=tyreContact(p,w.front)
    w.s=contact.s
    w.u=contact.u
    w.yaw=p.heading+(w.front?p.fork:0)
  }
  function reset(p){
    for(const q of pool)q.end=-1
    head=0
    until=-1
    down=touching(p)
    for(const w of [front,rear]){
      remember(w,p)
      w.rand=random(w.front?110329:731235)
      w.carry=0
      w.side=1
    }
  }
  function launch(w,s,u,yaw,speed,depth,slip,stamp){
    const r=w.rand,row=line(s),q=pool[head]
    head=(head+1)%capacity
    const side=w.side=-w.side
    const right=cos(yaw),forward=sin(yaw),edge=side*(.04+.037*r())
    const energy=(.7+.3*depth)*(.85+.23*speed)
    // The front tyre parts the water in two advancing bow waves. Some of
    // the rear jet follows the rotating tread up in a narrower, taller arc.
    const rooster=!w.front&&r()<.4
    const along=speed*(w.front?.88+.39*r():.26+.43*r()-.11*slip)
    const across=side*energy*(rooster?.13+.28*r():.43+.75*r())
    const lift=energy*(rooster?.9+.31*r()+.16*slip:.43+.6*r())
    q.s=s
    q.u=u+edge
    q.x=row.x+row.c*q.u
    q.z=row.z+row.n*q.u
    q.y=verge(row,u)+.049
    q.vx=forward*along+right*across
    q.vz=-right*along+forward*across
    q.grade=row.gr*(q.vx*row.n-q.vz*row.c)+row.bank*(q.vx*row.c+q.vz*row.n)
    q.lift=lift
    q.seed=r()
    q.mist=q.seed<.19
    const jet=q.seed>.8
    q.drag=q.mist?2.36:.77+r()*.74
    q.duration=min(2*lift/9.81,(q.mist?.2:.37)+.19*r())
    q.start=stamp
    q.end=stamp+q.duration
    until=max(until,q.end)
    q.radius=q.mist?.086+.055*r():jet?.019+.015*r():.006+.014*r()**2
    q.alpha=(.56+.44*depth)*(q.mist?.205:jet?.53:.84)
    q.tint=(.58+.42*light(s,u))*(.79+.41*r())
  }

  function sweep(w,p,dt,time,density){
    const s=w.s,u=w.u,yaw=w.yaw
    remember(w,p)
    const distance=hypot(w.s-s,w.u-u)
    if(!down||p.v<1.6||distance<1e-6||distance>dt*56+.35)return 0
    // Integrate water displaced per metre, even if both endpoints are dry.
    // Bound the lookup and emission costs for a long frame or a replay cut.
    const n=min(128,ceil(distance/.16)),speed=min(38,p.v)
    const slip=clamp(((p.rearRate||0)*.334-speed)/max(speed,3)*5)
    const rate=(w.front?7:8+slip)*smooth(1.6,9,speed)*(.62+.38*speed/32)
    const volume=min(capacity/2,rate*distance*density)/n
    const turn=atan2(sin(w.yaw-yaw),cos(w.yaw-yaw))
    let peak=0
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,at=mix(s,w.s,t),cross=mix(u,w.u,t)
      const water=sample(at,cross).puddle
      if(water<=.01)continue
      peak=max(peak,water)
      const depth=sqrt(water)
      w.carry+=volume*depth
      while(w.carry>=1){
        w.carry--
        launch(w,at,cross,yaw+turn*t,speed,depth,slip,time-dt*(1-t))
      }
    }
    return peak
  }
  function advance(p,dt,time,density){
    const contact=touching(p)
    down=down&&contact
    const peak=sweep(front,p,dt,time,density)
    sweep(rear,p,dt,time,density)
    down=contact
    return peak
  }

  function draw(time,view,add){
    if(time>=until)return
    for(const q of pool){
      if(q.end<=time)continue
      const t=time-q.start,age=t/q.duration,drag=1/(1+q.drag*t),travel=t*drag
      const x=q.x+q.vx*travel,z=q.z+q.vz*travel
      const y=q.y+q.grade*travel+t*(q.lift-4.905*t)
      if(t>.06&&y<q.y+.35){
        const row=line(q.s)
        const s=q.s+(x-q.x)*row.n-(z-q.z)*row.c,u=q.u+(x-q.x)*row.c+(z-q.z)*row.n
        if(y<verge(line(s),u)){q.end=-1;continue}
      }
      // Orient streaks along their projected ballistic tangent for each
      // lens, including reverse and side-on replay shots.
      const vx=q.vx*drag*drag,vy=q.lift-9.81*t+q.grade*drag*drag,vz=q.vz*drag*drag
      const dx=vx*view[0]+vy*view[4]+vz*view[8],dy=vx*view[1]+vy*view[5]+vz*view[9]
      const width=q.mist?q.radius+t*.79:q.radius
      const length=q.mist?width*1.24:width+min(width*2.7,.0034*hypot(dx,dy))
      const alpha=q.alpha*smooth(0,.026,age)*(1-smooth(q.mist?.18:.47,1,age))
      add(x,y,z,width,length,atan2(-dx,dy),alpha,q.mist,q.tint,q.seed)
    }
  }
  return {reset,advance,draw}
}
