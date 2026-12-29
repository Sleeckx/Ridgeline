import {tyreContact} from '../tyre-spray.js'
import {line,mix,smooth,clamp} from '../course.js'
import {DataTexture,LinearFilter,Vector2} from './model-lib.js'
import {texture,uniform,vec3} from './shader-lib.js'

// A small world-aligned field shared by every trail material. Sample at
// fixed spacing along the actual tyre tracks so a narrow pool works even
// between two display frames. Store contacts, not screen-space history.
const spacing=.295,lifetime=.88,cell=.075,width=176,half=width/2
const {round,floor,ceil,min,max,sqrt}=Math
const neutral=0xff008080
export function tyreWake(readWater){
  const words=new Uint32Array(width*width).fill(neutral),bytes=new Uint8Array(words.buffer)
  const map=new DataTexture(bytes,width,width)
  map.minFilter=map.magFilter=LinearFilter
  map.needsUpdate=true
  const origin=uniform(new Vector2())
  const events=Array.from({length:96},()=>({end:-1}))
  const wheels=[{front:true},{front:false}]
  let last=-1,previousS,previousV,previousGround,next=0,active=false
  function deposit(station,offset,front,v,time,reduce){
    const energy=smooth(1.3,25,v)*(reduce?.52:1)
    if(!energy)return
    const row=line(station)
    if(Math.abs(offset)>=row.w) return
    const amount=readWater(station,offset).puddle*energy
    if(!(amount>.015))return
    const event=events[next]
    next=(next+1)%events.length
    event.x=row.x+offset*row.c
    event.z=row.z+offset*row.n
    event.time=time
    event.end=time+lifetime
    event.strength=amount*(front?.89:1)
  }

  // Analytic expanding crests. Store the two horizontal components of
  // the normal and an aerated crest mask. A single filtered lookup is
  // enough in the rider reflection, water glint and sky reflection passes.
  function stamp(drop,time,ox,oz){
    const age=time-drop.time,radius=.086+age*1.67
    const force=drop.strength*(1-smooth(.065,lifetime,age))/(1+age*2.7)
    const x=(drop.x-ox)/cell-.5,z=(drop.z-oz)/cell-.5,r=(radius+.195)/cell
    const left=max(1,ceil(x-r)),right=min(width-2,floor(x+r))
    for(let j=max(1,ceil(z-r)),end=min(width-2,floor(z+r));j<=end;j++){
      const dz=(j-z)*cell
      for(let i=left;i<=right;i++){
        const dx=(i-x)*cell,d=sqrt(dx*dx+dz*dz)
        const q=(d-radius)/.195
        if(q<=-1||q>=1)continue
        const wave=1-q*q,index=(j*width+i)*4
        const slope=force*q*wave*232/max(.028,d)
        bytes[index]=clamp(round(bytes[index]+dx*slope),0,255)
        bytes[index+1]=clamp(round(bytes[index+1]+dz*slope),0,255)
        bytes[index+2]=max(bytes[index+2],round(220*force*wave*wave))
      }
    }
  }
  function update(p,reduce=false){
    const time=p.time+(p.coast?.age||0),s=p.s,row=line(s)
    const dt=time-last,ds=s-previousS
    const skip=p.tour||p.resetTime||p.departure
    const cut=last<0||dt<0||dt>.51||ds<-.05||ds>23||skip
    if(cut)for(const e of events)e.end=-1
    const down=p.grounded&&!p.flight&&!skip
    if(down)for(const wheel of wheels){
      const contact=tyreContact(p,wheel.front)
      if(cut||!previousGround)deposit(contact.s,contact.u,wheel.front,p.v,time,reduce)
      else if(ds>0&&dt>0){
        const stop=floor(s/spacing)
        for(let i=floor(previousS/spacing)+1;i<=stop;i++){
          const k=(i*spacing-previousS)/ds
          deposit(mix(wheel.s,contact.s,k),mix(wheel.u,contact.u,k),wheel.front,
            mix(previousV,p.v,k),last+dt*k,reduce)
        }
      }
      wheel.s=contact.s;wheel.u=contact.u
    }
    last=time;previousS=s;previousV=p.v;previousGround=down
    const ox=(round((row.x+p.u*row.c)/cell)-half)*cell
    const oz=(round((row.z+p.u*row.n)/cell)-half)*cell
    let count=0
    for(const event of events){
      if(event.end<=time)continue
      if(!count++)words.fill(neutral)
      stamp(event,time,ox,oz)
    }
    if(count||active){
      if(!count)words.fill(neutral)
      origin.value.set(ox,oz)
      map.needsUpdate=true
    }
    active=!!count
    return count
  }
  function sample(point){
    const uv=point.xz.sub(origin).div(width*cell)
    const water=texture(map,uv).level(0)
    return vec3(water.rg.sub(128/255).mul(.43),water.b)
  }
  return {update,sample,map,origin,cell}
}
