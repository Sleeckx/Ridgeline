import {line,verge,smooth,mix,clamp,random,onSpan,underRoof,GALLERY,SPAN} from './course.js'
import {drainage,surfaceAt} from './water.js'
import {cascades,wetZone} from './basin.js'
import {falls,byRiver,isFreshet,millrace,brook,plunge,GORGE_Y,terraces,terracePool,racePoint,raceStation,streamY} from './wildwater.js'
import {anchor,lantern} from './structures.js'
import {bay} from './gallery-light.js'
import {SUN} from './alps.js'
import {needleSources} from './forest.js'
import {splashes} from './river-atlas.js'

const {sin,cos,min,max,abs,atan2,floor,hypot}=Math
export const DUST_LIMIT=384,STRIDE=12
export const HAZE=0,MOTE=1,EARTH=2,DROP=3,BEAM=4,NEEDLE=5,MUD=6,BEAD=7
const waterSources=[...cascades,...falls]
const bays=Array.from({length:(GALLERY[1]-GALLERY[0])/bay},(_,i)=>{
  const s=GALLERY[0]+bay*(i+.5)
  return {s,light:lantern(s),window:anchor(s,-1.47,2.14),beam:anchor(s,1.1,1.18)}
})
const ALIVE=212
const sortDepth=(a,b)=>b.depth-a.depth
// Optical effects have their own clock and pool. The fixed-step bike does
// not read any particle state, including the read-only moisture survey.
export function tireMoisture(s,u){
  const r=line(s)
  return surfaceAt(u/r.w,drainage(r)[u<0?0:1],.5,s)
}
// Tread velocity at the contact patch. A spinning driven wheel tears
// clumps free, whereas a skidding, locked tyre pushes material sideways.
export function roostProfile(p,wet){
  const speed=p.v,rim=(p.rearRate||0)*.334
  const slip=clamp((rim-speed)/max(3,speed),-.42,.32)
  const force=clamp(.19*p.throttle+2.35*max(0,slip)+.38*p.brake+.31*p.rough+
    .27*abs(p.steer)+.39*abs(p.velocity)/max(4,speed)+.65*p.land)
  const eject=p.grounded&&!p.departure&&!p.resetTime&&!onSpan(p.s)&&!p.tour
  const pace=eject?smooth(.8,8.5,speed)*clamp((speed+.8*rim)/65,.16,1.19):0
  const water=wet.puddle
  const clay=clamp(max(wet.clay,wet.damp*.42,p.mud*.86))*(1-water*.73)
  const lift=pace*(4.15+6.46*force+2.96*water)
  return {pace,force,clay,water,lift,
    count:pace*(50+79*force+clay*492+water*518),
    spread:pace*(3.46+3.66*water+3.43*force+1.8*p.brake)}
}
// A short fresh print follows the rear contact patch, including lateral
// slip, then blends back into the existing ruts. Only dirt accepts a print.
export function tyreTrail(p,r,visible){
  const across=clamp(p.velocity/max(3,p.v),-.82,.82)
  const heading=r.a+Math.asin(across)-r.k*1.72
  const ground=visible&&p.grounded&&!p.departure&&!p.resetTime&&!onSpan(p.s)
  return [sin(heading),cos(heading),ground?smooth(1,5,p.v):0,p.mud]
}

export function createDust(groundLight,sections=[]){
  const particles=Array.from({length:ALIVE},()=>({end:-1}))
  const crowns=needleSources(sections)
  const cells=new Map(),rand=random(0xd231631)
  const buffer=new Float32Array(DUST_LIMIT*STRIDE)
  const descriptors=Array.from({length:DUST_LIMIT},()=>({}))
  const visible=[]
  let head=0,last=-1,previous=0,priorImpact=0,rate=0,cloudRate=0,rearRate=0
  let view,zoom,aspect,level,clock,stamp
  const scene={buffer,count:0,update}
  const jitter=()=>rand()*2-1
  const stats={dust:0,drift:0,dirt:0,spray:0,shafts:0,needles:0,mud:0,visor:0}
  const keys=Object.keys(stats)

  function add(x,y,z,rx,ry,angle,alpha,kind,r,g,b,seed,far=51){
    if(alpha<.001||visible.length>=DUST_LIMIT)return
    const depth=-(x*view[2]+y*view[6]+z*view[10]+view[14])
    if(depth<.27||depth>far)return
    const d=depth*zoom
    const pad=max(rx,ry)
    if(abs(x*view[0]+y*view[4]+z*view[8]+view[12])>d*aspect+pad||
       abs(x*view[1]+y*view[5]+z*view[9]+view[13])>d+pad)return
    // Fade before the lens. A stray fleck never fills the rider's screen.
    if(kind!==BEAD)alpha*=smooth(.31,kind===HAZE?2.45:kind===BEAM?8:kind===NEEDLE?2.1:1.04,depth)
    if(kind===HAZE||kind===BEAM){
      // Bound overdraw in the overlapping plumes, especially when the
      // camera is sitting inside the spray. Preserve each ellipse's aspect.
      const k=min(1,d*Math.sqrt(aspect*(kind===BEAM?.54:level<.55?.115:.27)/max(.001,rx*ry)))
      rx*=k;ry*=k
      alpha*=smooth(.2,.8,k)
    }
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
    const station=id*4+2
    const f=onSpan(station)?.035:line(station).f*(1-wetZone(station))
    const count=Math.floor(3+f*21)
    for(let i=0;i<count;i++){
      const s=id*4+4*rng(),u=(rng()*2-1)*5.35,r=line(s)
      const height=.18+3.89*rng()**1.25
      const x=r.x+u*r.c,y=verge(r,u)+height,z=r.z+u*r.n
      const sun=groundLight(s+height*SUN[2]/SUN[1],u-height*SUN[0]/SUN[1])
      items.push({x,y,z,seed:rng(),sun,phase:rng()*6.28,size:.005+.013*rng()**2})
    }
    if(f>.15&&!underRoof(station)){
      const s=id*4+rng()*4,r=line(s),u=(rng()*2-1)*3.5
      const x=r.x+u*r.c,z=r.z+u*r.n,y=verge(r,u)
      const sun=groundLight(s,u)
      items.push({mist:true,x,y:y+.43,z,sun,seed:rng(),phase:rng()*6.28,size:1.08+1.25*rng()})
      if(sun>.47&&rng()>.19){
        const span=5.1+rng()*4.25
        items.push({beam:true,x:x+SUN[0]*span,y:y+SUN[1]*span,z:z+SUN[2]*span,sun,seed:rng(),span})
      }
    }
    const crown=crowns.get(id)
    if(crown){
      const {x,y,z,s,u,gold}=crown
      // Larches shed short golden needles. Evergreens lose an occasional
      // longer, muted brown needle. Air over a clearing has no source.
      const count=floor(.14+gold*1.86+rng())
      for(let j=0;j<count;j++){
        const height=y-verge(line(s),u)
        if(height<.8)break
        items.push({needle:true,x,y,z,gold,height,seed:rng(),sun:groundLight(s,u),
          phase:rng()*6.28,cycle:rng(),size:(.025+.015*rng())*(1-.46*gold)})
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
        if(q.needle){
          if(seed>level||steady)continue
          const t=q.phase+clock*(2.3+seed),gold=q.gold
          const flight=(q.cycle+clock*(.82+.58*seed)/(q.height+1.6))%1
          const weight=smooth(0,.12,flight)*(1-smooth(.76,1,flight))
          const drift=min(3,q.height*.68)*flight
          const tilt=abs(sin(t*1.19)),light=(.36+.64*sun)*(.78+.36*tilt)
          add(x+drift*(.46+.33*wind[0])+.21*sin(t),y-q.height*flight+.06*cos(2*t),
            z+drift*wind[1]+.26*cos(.71*t),size*(.6+.4*tilt),size*.077,
            t*.84+.49*sin(1.7*t),band*weight*.76,NEEDLE,
            (.18+.64*gold)*light,(.115+.22*gold)*light,.028*light,seed,21)
          continue
        }
        if(q.beam){
          if(level<.5||f<.1||p.tour&&byRiver(p.s))continue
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
        add(x+drift,y+.26*cos(t*.85)+.093*sin(t*3),z+.34*cos(t),size,size*1.12,q.phase+t*.58,alpha,MOTE,1,.84,.61,seed)
      }
    }
  }

  function shafts(s){
    if(s<GALLERY[0]-79||s>GALLERY[1]+24)return
    const dx=SUN[0]*view[0]+SUN[1]*view[4]+SUN[2]*view[8]
    const dy=SUN[0]*view[1]+SUN[1]*view[5]+SUN[2]*view[9]
    const theta=atan2(dy,dx),span=hypot(dx,dy)
    for(const q of bays){
      const gap=abs(s-q.s)
      if(gap>78)continue
      const [x,y,z]=q.light,f=1-smooth(56,78,gap)
      const k=.94+.06*sin(clock*1.7+q.s)
      // Depth-tested halation centres sit just inside each brass cage.
      add(x-.22,y,z,.94,1.02,0,.24*f*k,MOTE,2.41,.63,.084,.51,81)
      add(x-.22,y,z,.42,.49,0,.68*f,MOTE,4.38,1.93,.36,.19,81)
      if(gap>43)continue
      const ray=(1-smooth(29,43,gap))*span
      add(...q.window,5.75*span,.85,theta,.185*ray,BEAM,1.31,.86,.51,q.s*.033)
      if(level>.51)add(...q.beam,4.17*span,.25,theta,.128*ray,BEAM,1.79,1.16,.65,q.s*.105)
    }
  }
  // Analytic jets and mist from individual impact points. Their motion
  // uses absolute age. Nothing needs to spawn when the rider rounds a bend.
  const spraySeed=random(0x171259)
  const plume=Array.from({length:112},()=>({
    seed:spraySeed(),across:spraySeed()*2-1,spin:spraySeed()*6.28,cycle:spraySeed(),radius:spraySeed()
  }))
  const millSpray=plume.slice(51,90).map(({seed,across,spin},j)=>{
    const mouth=j%3===0,ford=j%3===1,u=mouth?-5.18:ford?4.71:6.63
    const life=(mouth?.67:ford?.38:.47)*(.76+.38*seed)
    const [x,y,z]=racePoint(u,across*.9)
    return {life,x,y:mouth?streamY(raceStation(u))+.061:y,z,k:cos(spin)}
  })
  // Only release small droplets at mapped hydraulic jumps. Sample a
  // ballistic arc analytically, including after a jump in the tour.
  function whitecaps(p){
    if(p.s<2070||p.s>2310)return
    for(let i=0;i<splashes.length;i++){
      const [s,x,y,z,vx,vz,force]=splashes[i],d=abs(s-p.s)
      if(d>=43||s<p.s-10)continue
      const power=force*(1-smooth(24,43,d))*smooth(-10,-5,s-p.s)
      if(power<.02)continue
      const n=(p.tour?13:5)*level*power
      for(let j=0;j<n;j++){
        const {cycle,across,spin,seed,radius}=plume[(i*13+j)%plume.length]
        const up=(1.03+seed*1.95)*power
        const life=2*up/9.81
        const age=(clock+cycle*3)%life
        const t=age/life
        const rise=up*age-4.905*age*age
        const r=.003+.012*radius*power
        const side=across*(.117+.63*age)
        const opacity=power*smooth(0,.17,t)*(1-smooth(.53,1,t))
        add(x+side+age*vx*.46,y+.084+rise,z+side*cos(spin)+age*vz*.46,
          r,r*(1.17+.77*abs(2*t-1)),across*(1-2*t),opacity*.71,DROP,.73,.92,1.12,seed,44)
      }
    }
  }
  function spray(p){
    if(p.s<382||p.s>2327)return
    for(const f of waterSources){
      const sheet=f===cascades[0]||isFreshet(f),small=f===millrace||f===brook
      const scale=small?.32:f===terraces?.78:min(2.2,f.width/4.15)
      const fade=p.tour?1-smooth(101,177,abs(p.s-f.s))
        :smooth(f.s-207,f.s-129,p.s)*(1-smooth(f.s+22,f.s+54,p.s))
      if(fade<.001)continue
      const cost=level<.55?3:abs(p.s-f.s)>72?2:1
      for(let j=0;j<(small?44:sheet?112:f===terraces?89:57);j+=cost){
        const {cycle,across,spin,seed,radius}=plume[j]
        const shelf=f.steps.length>1&&(f===terraces?j%4!==0:j%5===1),drop=small?j>14:j>61
        const [progress,depth]=f.steps[shelf?j%(f.steps.length-1):f.steps.length-1]
        let u=cycle+clock*(.35+.49*seed)*(drop?1.64:1)
        u-=floor(u)
        const width=shelf?2.54:3.47
        const lift=drop?u*(1-u)*7.5:u*(2.2+radius*2.7)
        const pool=f===terraces&&!shelf
        const slide=f.reach*progress+(u*(drop?3.14:3.85+1.9*seed)+.48*cos(spin+u*5))*(small?.39:shelf?.46:pool?.78:1)
        const fork=f.form==='fork'&&!shelf
        const band=f===terraces?8.89:fork?1.58:scale*width
        const offset=across*(band+2.06*u*scale)+.73*scale*sin(5*u+spin)+(fork?Math.sign(across)*3.94:0)
        const x=f.x+f.nx*slide+f.nz*offset
        const z=f.z+f.nz*slide-f.nx*offset
        const surface=pool?terracePool(offset):f===plunge?GORGE_Y:f.y-f.h*depth
        const y=surface+lift*scale+.04
        const extent=drop?.016+.035*radius:(shelf?.73:.91)*(.83+1.86*u+.82*radius)*min(1.62,scale)
        const strength=smooth(0,.14,u)*(1-smooth(.34,1,u))*fade*(cost===1?1:cost===2?1.43:2.17)
        const alpha=drop?.66:shelf?.138:sheet?.117:f===plunge?.197:.149
        add(x,y,z,extent*1.21,extent*(drop?2.11:1),spin+.72*u,strength*alpha,drop?DROP:HAZE,.71,.88,1.02,seed,246)
      }
      if(f===millrace){
        // Splash under the loaded buckets, over the rocky lip and where
        // the jet hits the river. Reuse the same bounded particle pool.
        for(let j=0;j<39;j+=cost){
          const {cycle,spin,seed,radius}=plume[j+51]
          const {life,x,y,z,k}=millSpray[j]
          const t=(cycle+clock/life)%1,age=t*life
          const a=4.905*age*(life-age)
          const size=(.011+.028*radius)*(j%3===0?1.26:1)
          const strength=smooth(0,.15,t)*(1-smooth(.61,1,t))*fade
          add(x+f.nx*age*1.67,y+a,z+f.nz*age*1.67+age*k,
            size,size*(1.27+abs(t-.5)*2),spin,strength*.83,DROP,.73,.92,1.12,seed,85)
        }
      }
    }
  }

  function throwFrom(p,s,u,front,kind,wet,force,age,roost){
    const r=line(s)
    const q=particles[head]
    head=(head+1)%particles.length
    const side=rand()<.5?-1:1,cloud=kind===HAZE,water=kind===DROP,mud=kind===MUD
    const spread=side*(.025+rand()*(roost?.055:.093))
    const heading=p.heading+(front?p.fork:0)
    const x=r.x+r.c*u,y=verge(r,u),z=r.z+r.n*u
    const v=p.v
    // The rear tread ejects loose material backwards. The leading edge
    // throws occasional faster specks forward and out, past the fender.
    const forward=roost?v*(.46-rand()*(.39+.32*force)):front?v*(.92+rand()*.45)+1.4:cloud?v*.28:-rand()*(1.24+.19*v)
    const lateral=roost?side*(.38+rand()*roost.spread)-.27*p.velocity-.57*p.steer:
      side*(.44+rand()*(water?5.8:cloud?1.66:3.64))-.98*p.steer
    q.s=s;q.u=u+spread
    q.x=x+spread*r.c;q.y=y+(front?.17:.064);q.z=z+spread*r.n
    q.vx=sin(heading)*forward+cos(heading)*lateral
    q.vz=-cos(heading)*forward+sin(heading)*lateral
    q.vy=roost?.89+roost.lift*(.6+1.11*rand())+r.gr*forward:
      cloud?.69+1.26*rand():(front?3.29:1.23)+rand()*(1.4+3.62*force)+r.gr*forward
    q.kind=kind;q.start=stamp-age;q.seed=rand()
    q.duration=roost?.28+.26*rand():cloud?.68+.52*rand():.37+.52*rand()
    q.end=q.start+q.duration
    q.size=mud?.006+.036*rand()**2.21:cloud?.19+.218*rand():water?.005+(roost?.017:.014)*rand():.008+.026*rand()**1.77
    if(mud)q.vy*=1.43-15.5*q.size
    q.spin=jitter()*18
    q.angle=rand()*6.28
    q.alpha=cloud?(.33+.4*force)*(1-wet.wetness)*(.68+.32*rand()):water?.72:.98
    const light=groundLight(s,u),shade=(.4+.6*light)*(.77+.47*rand())
    if(mud){
      const tone=(.46+rand()*.82)*shade*(1-wet.wetness*.48)
      q.r=.235*tone;q.g=.083*tone;q.b=.028*tone
    }else if(water){q.r=.43*shade;q.g=.57*shade;q.b=.72*shade}
    else if(cloud){q.r=.52*shade;q.g=.262*shade;q.b=.113*shade}
    else{
      const tone=(1-.63*wet.wetness)*shade*(.31+rand())
      q.r=.123*tone;q.g=.056*tone;q.b=.024*tone
    }
  }
  // A few droplets stick to the edges of the visor as the front tyre
  // parts the water. Use a separate random stream to leave roost unchanged.
  const splashRand=random(157621)
  const beads=Array.from({length:14},()=>({end:-1}))
  let lastCatch=-1,dropHead=0
  function wetVisor(p,front,step){
    if(p.v<12||stamp-lastCatch<.19)return
    let pool=front.puddle
    // Sample along the path as well, so a short stream isn't missed at
    // low frame rates and high speed.
    if(pool<.32&&step>.66&&wetZone(p.s))pool=tireMoisture(p.s+.72-step*.5,p.u).puddle
    if(pool<.32)return
    lastCatch=stamp
    const strength=smooth(12,34,p.v)*pool
    for(let i=0;i<Math.round(strength*10*level);i++){
      const b=beads[dropHead]
      dropHead=(dropHead+1)%beads.length
      b.seed=splashRand()
      b.x=(splashRand()<.5?-1:1)*(.51+.45*splashRand())
      b.y=-.55+.97*splashRand()
      b.radius=.006+.015*splashRand()**2
      b.start=stamp+.035+splashRand()*.085
      b.life=.4+.54*splashRand()
      b.end=b.start+b.life
    }
  }
  function visor(camera,p){
    const m=camera.matrixWorld.elements,d=.36*zoom
    for(const b of beads){
      if(b.end<=stamp||stamp<b.start)continue
      const t=(stamp-b.start)/b.life,lift=t*t*(.051+.16*b.seed)*clamp(p.v/31)
      const dx=b.x*(1+lift)*aspect*d,dy=(b.y+lift*.48-t*t*b.radius*4)*d
      const x=m[12]+dx*m[0]+dy*m[4]-.36*m[8],y=m[13]+dx*m[1]+dy*m[5]-.36*m[9]
      const z=m[14]+dx*m[2]+dy*m[6]-.36*m[10]
      const r=b.radius*d*(1-.38*t)
      const opacity=.73*smooth(0,.045,t)*(1-smooth(.39,1,t))
      add(x,y,z,r,r*(1.12+.32*t),-.23*b.x,opacity,BEAD,.43,.58,.72,b.seed,1)
    }
  }
  function emit(p,dt,steady,helmet){
    if(!p.grounded||p.departure||p.resetTime||p.v<1.6||onSpan(p.s)||p.tour)return
    const step=p.s-previous
    const strength=clamp(.15*p.throttle+.32*abs(p.roll)+.45*abs(p.steer)+.38*p.brake+.35*p.rough+p.land*.86)
    const kick=p.land>priorImpact+.088
    const pace=smooth(1.6,14,p.v)
    const budget=(steady?.38:1)*level*pace
    const front=tireMoisture(p.s+.72,p.u)
    const rear=tireMoisture(p.s-.72,p.u)
    const splash=max(front.puddle,rear.puddle)
    if(!steady&&helmet)wetVisor(p,front,step)
    if(p.chase){
      const trail=roostProfile(p,rear)
      rearRate+=(steady?.36:1)*level*(dt*trail.count+(kick?21*p.land:0))
      const count=min(72,floor(rearRate))
      rearRate-=floor(rearRate)
      const gap=p.heading-line(p.s).a
      // Distribute births across the path travelled since the last
      // completed frame so a slower phone still draws a continuous fan.
      for(let i=0;i<count;i++){
        const t=(i+rand())/count,s=p.s-step*t-.78*cos(gap),u=p.u-p.velocity*dt*t-.78*sin(gap)
        if(onSpan(s))continue
        const wet=tireMoisture(s,u),r=rand()
        const clay=max(wet.clay,.42*wet.damp,p.mud*.86)
        const kind=r<.82*wet.puddle?DROP:r<.82*wet.puddle+clay?MUD:EARTH
        throwFrom(p,s,u,false,kind,wet,trail.force,dt*t,trail)
        if(i%4===0&&wet.wetness>.38){
          // A short-lived veil of fine slurry under the ballistic clods.
          const fine=particles[head]
          throwFrom(p,s,u,false,HAZE,wet,trail.force,dt*t,trail)
          fine.size=.12+.21*rand()
          fine.duration=.21;fine.end=fine.start+fine.duration
          fine.vy*=.57
          fine.alpha=.56*wet.wetness
          fine.r=.17+.27*wet.puddle;fine.g=.08+.46*wet.puddle;fine.b=.041+.66*wet.puddle
        }
      }
    }
    rate+=budget*((45+strength*97+splash*131)*dt+(kick?19*p.land:0))
    cloudRate+=budget*(1-rear.wetness)*((27+strength*24)*dt+(kick?4*p.land:0))
    const n=min(58,floor(rate)),m=min(14,floor(cloudRate))
    rate-=floor(rate);cloudRate-=floor(cloudRate)
    for(let i=0;i<n+m;i++){
      const t=rand(),f=i<n&&rand()<(front.puddle>.3?.69:.29)
      const s=p.s-step*t+(f?.72:-.72),u=p.u-p.velocity*dt*t
      if(onSpan(s)||p.chase&&!f&&i<n)continue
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
    level=frame.quality==='Speed'?.48:frame.quality==='High'?1:.86-.37*(frame.pressure||0)
    clock=steady?0:frame.time
    stamp=p.time+(p.coast?.age||0)
    let dt=stamp-last
    if(home||p.tour||last<0||dt<0||dt>.51||previous-p.s>1||p.resetTime){
      for(const q of particles)q.end=-1
      for(const b of beads)b.end=-1
      lastCatch=-1
      dt=0;previous=p.s;rate=cloudRate=rearRate=0;priorImpact=p.land
    }
    if(!home){
      const helmet=frame.cameraView==='helmet'&&!p.chase&&!p.tour&&!p.coast
      if(dt>0)emit(p,dt,steady,helmet)
      if(helmet&&!steady)visor(camera,p)
      if(!p.departure&&!p.resetTime){
        const soaked=wetZone(p.s)
        const deck=smooth(SPAN[0]-22,SPAN[0],p.s)*(1-smooth(SPAN[1]-9,SPAN[1],p.s))
        drifting(p,frame.forest*(1-soaked)*(1-deck),frame.wind,steady)
        shafts(p.s)
        spray(p)
        if(!steady)whitecaps(p)
      }
      for(const q of particles){
        if(q.end<=stamp)continue
        const {kind,size,seed}=q
        const cloud=kind===HAZE,drop=kind===DROP
        const age=stamp-q.start,t=age/q.duration
        const k=age/(1+age*(cloud?2.2:drop?1.9:kind===MUD?.52:.97))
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
