import {line,verge,smooth,mix,clamp,random} from './course.js'
import {drainage,surfaceAt} from './water.js'
import {cascades,wetZone} from './basin.js'
import {SUN} from './alps.js'

const {sin,cos,min,max,abs,atan2,floor,hypot}=Math
export const DUST_LIMIT=384,STRIDE=12
export const HAZE=0,MOTE=1,EARTH=2,DROP=3,BEAM=4
const ALIVE=144
const sortDepth=(a,b)=>b.depth-a.depth
// Optical effects have their own clock and pool. The fixed-step bike does
// not read any particle state, including the read-only moisture survey.
export function tireMoisture(s,u){
  const r=line(s)
  return surfaceAt(u/r.w,drainage(r)[u<0?0:1],.5,s)
}

export function createDust(groundLight){
  const particles=Array.from({length:ALIVE},()=>({end:-1}))
  const cells=new Map(),rand=random(0xd231631)
  const buffer=new Float32Array(DUST_LIMIT*STRIDE)
  const descriptors=Array.from({length:DUST_LIMIT},()=>({}))
  const visible=[]
  let head=0,last=-1,previous=0,priorImpact=0,rate=0,cloudRate=0
  let view,zoom,aspect,level,clock,stamp
  const scene={buffer,count:0,update}
  const jitter=()=>rand()*2-1
  const stats={dust:0,drift:0,dirt:0,spray:0,shafts:0}
  const keys=['dust','drift','dirt','spray','shafts']

  function add(x,y,z,rx,ry,angle,alpha,kind,r,g,b,seed,far=51){
    if(alpha<.001||visible.length>=DUST_LIMIT)return
    const depth=-(x*view[2]+y*view[6]+z*view[10]+view[14])
    if(depth<.27||depth>far)return
    const d=depth*zoom
    const pad=max(rx,ry)
    if(abs(x*view[0]+y*view[4]+z*view[8]+view[12])>d*aspect+pad||
       abs(x*view[1]+y*view[5]+z*view[9]+view[13])>d+pad)return
    // Fade before the lens. A stray fleck never fills the rider's screen.
    alpha*=smooth(.31,kind===HAZE?2.45:kind===BEAM?8:1.04,depth)
    if(alpha<.001)return
    const t=descriptors[visible.length]
    t.x=x;t.y=y;t.z=z;t.depth=depth;t.rx=rx;t.ry=ry;t.angle=angle
    t.alpha=alpha;t.kind=kind;t.r=r;t.g=g;t.b=b;t.seed=seed
    visible.push(t)
    stats[keys[kind]]++
  }
  // Place air in metre cells along the trail. Advancing through a cell creates
  // true parallax, even if the rider stops or switches between the two cameras.
  function airCell(id){
    if(cells.has(id))return cells.get(id)
    const rng=random(Math.imul(0x9e3779b9,id+1139)),items=[]
    const f=line(id*4+2).f*(1-wetZone(id*4+2))
    const count=Math.floor(3+f*21)
    for(let i=0;i<count;i++){
      const s=id*4+4*rng(),u=(rng()*2-1)*5.35,r=line(s)
      const height=.18+3.89*rng()**1.25
      const x=r.x+u*r.c,y=verge(r,u)+height,z=r.z+u*r.n
      const sun=groundLight(s+height*SUN[2]/SUN[1],u-height*SUN[0]/SUN[1])
      items.push({x,y,z,seed:rng(),sun,phase:rng()*6.28,size:.009+.029*rng()**2})
    }
    if(f>.15){
      const s=id*4+rng()*4,r=line(s),u=(rng()*2-1)*3.5
      const x=r.x+u*r.c,z=r.z+u*r.n,y=verge(r,u)
      const sun=groundLight(s,u)
      items.push({mist:true,x,y:y+.43,z,sun,seed:rng(),phase:rng()*6.28,size:1.08+1.25*rng()})
      if(sun>.47&&rng()>.19){
        const span=5.1+rng()*4.25
        items.push({beam:true,x:x+SUN[0]*span,y:y+SUN[1]*span,z:z+SUN[2]*span,sun,seed:rng(),span})
      }
    }
    cells.set(id,items)
    return items
  }
  function drifting(p,f,wind,steady){
    const base=floor(p.s/4)
    for(const id of cells.keys())if(id<base-4||id>base+14)cells.delete(id)
    const shaftX=SUN[0]*view[0]+SUN[1]*view[4]+SUN[2]*view[8]
    const shaftY=SUN[0]*view[1]+SUN[1]*view[5]+SUN[2]*view[9]
    const slope=atan2(shaftY,shaftX),span=hypot(shaftX,shaftY)
    for(let id=base-3;id<=base+12;id++){
      if(id<0||id>600)continue
      const band=(1-smooth(24,43,id*4-p.s))*smooth(-11,-5,id*4-p.s)
      if(!band)continue
      for(const q of airCell(id)){
        const {x,y,z,seed,sun,size}=q
        if(q.beam){
          if(level<.5||f<.1)continue
          const a=f*band*.14*sun*(.86+.14*sin(clock*.63+seed*8))
          add(x,y,z,span*q.span,.26+seed*.53,slope,a,BEAM,1.4,.91,.49,seed)
          continue
        }
        const t=q.phase+clock*(.42+.4*seed)
        const drift=.6*sin(t)+.18*wind[0]
        if(q.mist){
          add(x+drift,y+.16*sin(.7*t),z+wind[1],size*1.41,size*.43,.21*sin(t),
            band*f*(.052+.051*sun),HAZE,.53+sun*.37,.35+sun*.23,.17+sun*.20,seed)
          continue
        }
        if(seed>level||(steady&&seed>.25))continue
        const flare=.45+.55*sin(2.4*t)**2
        const light=.43+.57*sun
        const alpha=band*light*flare*(.41+.34*f)
        add(x+drift,y+.26*cos(t*.85)+.093*sin(t*3),z+.34*cos(t),size,size*(1.15+.65*seed),q.phase+t*.58,alpha,MOTE,1.17,.77,.39,seed)
      }
    }
  }

  // Analytic jets and mist from both shelves of each cascade. Their motion
  // uses absolute age. Nothing needs to spawn when the rider rounds a bend.
  const spraySeed=random(0x171259)
  const plume=Array.from({length:112},()=>({
    seed:spraySeed(),across:spraySeed()*2-1,spin:spraySeed()*6.28,cycle:spraySeed(),radius:spraySeed()
  }))
  function spray(p){
    if(p.s<1080||p.s>1438)return
    for(const f of cascades){
      const sheet=f===cascades[0],scale=f.width/4.15
      const fade=smooth(f.s-221,f.s-145,p.s)*(1-smooth(f.s+22,f.s+49,p.s))
      if(fade<.001)continue
      const cost=level<.55?2:1
      for(let j=0;j<(sheet?112:64);j+=cost){
        const {cycle,across,spin,seed,radius}=plume[j]
        const shelf=j%5===1,drop=j>69
        let u=cycle+clock*(.35+.49*seed)*(drop?1.64:1)
        u-=floor(u)
        const width=shelf?2.54:4.22
        const lift=drop?u*(1-u)*7.5:u*(2.2+radius*2.7)
        const slide=f.reach*(shelf?.435:1)+u*(drop?3.14:3.85+1.9*seed)+.48*cos(spin+u*5)
        const offset=across*(width+2.06*u)+.73*sin(5*u+spin)
        const x=f.x+f.nx*slide+scale*f.nz*offset
        const z=f.z+f.nz*slide-scale*f.nx*offset
        const y=f.y-f.h*(shelf?.376:1)+lift*scale+.04
        const extent=drop?.016+.035*radius:(shelf?.73:1.04)*(.83+1.96*u+.86*radius)*scale
        const strength=smooth(0,.14,u)*(1-smooth(.34,1,u))*fade*(cost===1?1:1.43)
        const alpha=drop?.66:shelf?.20:.32
        add(x,y,z,extent*1.21,extent*(drop?2.11:1),spin+.72*u,strength*alpha,drop?DROP:HAZE,.71,.88,1.02,seed,246)
      }
    }
  }

  function throwFrom(p,s,u,front,kind,wet,force,age){
    const r=line(s)
    const q=particles[head]
    head=(head+1)%particles.length
    const side=rand()<.5?-1:1,cloud=kind===HAZE,water=kind===DROP
    const spread=side*(.05+rand()*.093)
    const heading=p.heading+(front?p.fork:0)
    const x=r.x+r.c*u,y=verge(r,u),z=r.z+r.n*u
    const v=p.v
    // The rear tread ejects loose material backwards. The leading edge
    // throws occasional faster specks forward and out, past the fender.
    const forward=front?v*(.92+rand()*.45)+1.4:cloud?v*.28:-rand()*(1.24+.19*v)
    const lateral=side*(.44+rand()*(water?5.8:cloud?1.66:3.64))-.98*p.steer
    q.s=s;q.u=u+spread
    q.x=x+spread*r.c;q.y=y+(front?.17:.064);q.z=z+spread*r.n
    q.vx=sin(heading)*forward+cos(heading)*lateral
    q.vz=-cos(heading)*forward+sin(heading)*lateral
    q.vy=cloud?.69+1.26*rand():(front?3.29:1.23)+rand()*(1.4+3.62*force)+r.gr*forward
    q.kind=kind;q.start=stamp-age;q.seed=rand()
    q.duration=cloud?.68+.52*rand():.37+.52*rand()
    q.end=q.start+q.duration
    q.size=cloud?.19+.218*rand():water?.005+.014*rand():.008+.026*rand()**1.77
    q.spin=jitter()*18
    q.angle=rand()*6.28
    q.alpha=cloud?(.33+.4*force)*(1-wet.wetness)*(.68+.32*rand()):water?.72:.98
    const light=groundLight(s,u),shade=(.4+.6*light)*(.77+.47*rand())
    if(water){q.r=.43*shade;q.g=.57*shade;q.b=.72*shade}
    else if(cloud){q.r=.52*shade;q.g=.262*shade;q.b=.113*shade}
    else{
      const tone=(1-.63*wet.wetness)*shade*(.31+rand())
      q.r=.123*tone;q.g=.056*tone;q.b=.024*tone
    }
  }
  function emit(p,dt,steady){
    if(!p.grounded||p.departure||p.resetTime||p.v<1.6)return
    const step=p.s-previous
    const strength=clamp(.15*p.throttle+.32*abs(p.roll)+.45*abs(p.steer)+.38*p.brake+.35*p.rough+p.land*.86)
    const kick=p.land>priorImpact+.088
    const pace=smooth(1.6,14,p.v)
    const budget=(steady?.38:1)*level*pace
    const front=tireMoisture(p.s+.72,p.u)
    const rear=tireMoisture(p.s-.72,p.u)
    const splash=max(front.puddle,rear.puddle)
    rate+=budget*((45+strength*97+splash*131)*dt+(kick?19*p.land:0))
    cloudRate+=budget*(1-rear.wetness)*((27+strength*24)*dt+(kick?4*p.land:0))
    const n=min(58,floor(rate)),m=min(14,floor(cloudRate))
    rate-=floor(rate);cloudRate-=floor(cloudRate)
    for(let i=0;i<n+m;i++){
      const t=rand(),f=i<n&&rand()<(front.puddle>.3?.69:.29)
      const s=p.s-step*t+(f?.72:-.72),u=p.u-p.velocity*dt*t
      const moisture=tireMoisture(s,u)
      const mist=wetZone(s)*moisture.wetness
      const kind=i>=n?(mist>.25?DROP:HAZE):rand()<moisture.puddle*.95+mist*.22?DROP:EARTH
      throwFrom(p,s,u,f,kind,moisture,strength,dt*t)
    }
  }
  function update(p,camera,frame,steady=false,home=false){
    visible.length=0
    for(const name of keys)stats[name]=0
    view=camera.matrixWorldInverse.elements
    zoom=1/camera.projectionMatrix.elements[5];aspect=camera.aspect
    level=frame.quality==='Speed'?.48:frame.quality==='High'?1:.86
    clock=steady?0:frame.time
    stamp=p.time+(p.coast?.age||0)
    let dt=stamp-last
    if(home||last<0||dt<0||dt>.51||previous-p.s>1||p.resetTime){
      for(const q of particles)q.end=-1
      dt=0;previous=p.s;rate=cloudRate=0;priorImpact=p.land
    }
    if(!home){
      if(dt>0)emit(p,dt,steady)
      if(!p.departure&&!p.resetTime){
        const soaked=wetZone(p.s)
        drifting(p,frame.forest*(1-soaked),frame.wind,steady)
        spray(p)
      }
      for(const q of particles){
        if(q.end<=stamp)continue
        const {kind,size,seed}=q
        const cloud=kind===HAZE,drop=kind===DROP
        const age=stamp-q.start,t=age/q.duration
        const k=age/(1+age*(cloud?2.2:drop?1.9:.97))
        const x=q.x+q.vx*k+(cloud?age*frame.wind[0]*.78:0)
        const y=q.y+age*(q.vy-(cloud?0:4.905*age))
        const z=q.z+q.vz*k+(cloud?age*frame.wind[1]*.83:0)
        const height=y-q.y
        if(!cloud&&height<.35&&age>.06){
          const r=line(q.s),dx=x-q.x,dz=z-q.z
          const under=verge(line(q.s+dx*r.n-dz*r.c),q.u+dx*r.c+dz*r.n)
          if(y<under){q.end=-1;continue}
        }
        const w=cloud?size+age*(1.62+seed*1.21):size
        const h=cloud?w*.78:drop?w*2.13:w*(.56+.61*seed)
        const angle=cloud?q.angle+q.spin*age*.047:drop?sin(q.angle)*.52:q.angle+q.spin*age
        const alpha=q.alpha*(1-smooth(cloud?.13:.61,1,t))*smooth(0,.026,t)
        add(x,y,z,w,h,angle,alpha,kind,q.r,q.g,q.b,seed)
      }
    }
    priorImpact=p.land;previous=p.s;last=stamp
    visible.sort(sortDepth)
    scene.count=visible.length
    for(let i=0;i<visible.length;i++){
      const t=visible[i],k=i*STRIDE
      buffer[k]=t.x;buffer[k+1]=t.y;buffer[k+2]=t.z;buffer[k+3]=t.seed
      buffer[k+4]=t.rx;buffer[k+5]=t.ry;buffer[k+6]=t.angle;buffer[k+7]=t.kind
      buffer[k+8]=t.r;buffer[k+9]=t.g;buffer[k+10]=t.b;buffer[k+11]=t.alpha
    }
    frame.airDebris={...stats}
    return scene
  }
  return scene
}
