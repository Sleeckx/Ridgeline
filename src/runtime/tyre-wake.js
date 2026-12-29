import {tyreContact} from '../tyre-spray.js'
import {line,mix,smooth,clamp,onSpan} from '../course.js'
import {DataTexture,LinearFilter,Vector2} from './model-lib.js'
import {texture,uniform,vec4} from './shader-lib.js'

// A small world-aligned field shared by every trail material. Sample at
// fixed spacing along the actual tyre tracks so a narrow pool works even
// between two display frames. Store contacts, not screen-space history.
const spacing=.295,lifetime=.88,cell=.075,width=176,half=width/2
const {round,floor,ceil,min,max,sqrt}=Math
const neutral=0x00008080

// Keep the grooves fixed to the dirt as the texture window moves. A soft
// strip connects successive contacts, with alternating lugs on each side.
function imprint(bytes,a,b,s,ox,oz){
  if(!a.pressure||!b.pressure||!b.join||s-b.s>10.25)return
  const x=(a.x-ox)/cell-.5,z=(a.z-oz)/cell-.5
  const dx=(b.x-a.x)/cell,dz=(b.z-a.z)/cell,length2=dx*dx+dz*dz
  if(length2<1e-8)return
  const left=max(1,ceil(min(x,x+dx)-2)),right=min(width-2,floor(max(x,x+dx)+2))
  const top=max(1,ceil(min(z,z+dz)-2)),bottom=min(width-2,floor(max(z,z+dz)+2))
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
    const u=i-x,v=j-z,t=clamp((u*dx+v*dz)/length2)
    const du=u-t*dx,dv=v-t*dz,d2=du*du+dv*dv
    if(d2>4)continue
    const d=cell*sqrt(d2)
    const at=mix(a.s,b.s,t),side=u*dz<v*dx?1:-1
    const lug=Math.cos(at*26.7+d*15+side*.84)
    const track=(.58+.42*smooth(-.62,.65,lug))*(1-smooth(.047,.14+.01*lug,d))
    const ink=track*mix(a.pressure,b.pressure,t)*(1-smooth(6.7,10.25,s-at))
    const index=4*(j*width+i)+3
    bytes[index]=max(bytes[index],round(255*ink))
  }
}

export function tyreWake(readWater,soft=false){
  const words=new Uint32Array(width*width).fill(neutral),bytes=new Uint8Array(words.buffer)
  const map=new DataTexture(bytes,width,width)
  map.minFilter=map.magFilter=LinearFilter
  map.needsUpdate=true
  const origin=uniform(new Vector2())
  const events=Array.from({length:96},()=>({end:-1}))
  const wheels=[{front:true},{front:false}]
  const marks=soft?Array.from({length:48},()=>({})):null,tip={}
  let head=0,size=0,previousU
  let last=-1,previousS,previousV,previousGround,next=0,active=false
  function record(mark,row,u,surface,join){
    mark.x=row.x+row.c*u;mark.z=row.z+row.n*u
    mark.s=row.s;mark.join=join
    const clay=surface?.clay||0
    mark.pressure=onSpan(row.s)?0:smooth(.015,.19,clay)*(.48+.52*clay)*(1-.55*(surface?.puddle||0))
  }
  function deposit(station,offset,front,v,time,reduce,join=false){
    const energy=smooth(1.3,25,v)*(reduce?.52:1)
    if(!energy&&(!soft||front))return
    const row=line(station)
    const surface=Math.abs(offset)<row.w?readWater(station,offset):null
    if(soft&&!front){
      record(marks[head],row,offset,surface,join)
      head=(head+1)%marks.length
      size=min(size+1,marks.length)
    }
    if(!surface||!energy)return
    const amount=surface.puddle*energy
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
    const gap=soft&&!cut&&Math.hypot(ds,p.u-previousU)>.42+1.35*max(previousV,p.v)*dt
    if(cut)size=0
    const down=p.grounded&&!p.flight&&!skip
    if(down)for(const wheel of wheels){
      const contact=tyreContact(p,wheel.front)
      if(cut||!previousGround)deposit(contact.s,contact.u,wheel.front,p.v,time,reduce)
      else if(ds>0&&dt>0){
        const stop=floor(s/spacing)
        for(let i=floor(previousS/spacing)+1;i<=stop;i++){
          const k=(i*spacing-previousS)/ds
          deposit(mix(wheel.s,contact.s,k),mix(wheel.u,contact.u,k),wheel.front,
            mix(previousV,p.v,k),last+dt*k,reduce,true)
        }
      }
      wheel.s=contact.s;wheel.u=contact.u
    }
    // Drop any interpolated mud samples across a replay cut, without
    // changing the emitter or decay clock for water.
    if(gap)size=0
    last=time;previousS=s;previousU=p.u;previousV=p.v;previousGround=down
    const behind=soft?4:0
    const ox=(round((row.x+p.u*row.c-behind*row.n)/cell)-half)*cell
    const oz=(round((row.z+p.u*row.n+behind*row.c)/cell)-half)*cell
    let count=0
    for(const event of events){
      if(event.end<=time)continue
      if(!count++)words.fill(neutral)
      stamp(event,time,ox,oz)
    }
    // Let dry ground and concrete go idle, with no texture uploads.
    let tracks=false
    for(let i=1;i<=size;i++){
      const m=marks[(head-i+marks.length)%marks.length]
      if(s-m.s>10.25)break
      if(m.pressure){tracks=true;break}
    }
    if(!count&&(tracks||active))words.fill(neutral)
    if(tracks){
      let a=marks[(head-size+marks.length)%marks.length]
      for(let i=size-1;i>0;i--){
        const b=marks[(head-i+marks.length)%marks.length]
        imprint(bytes,a,b,s,ox,oz)
        a=b
      }
      // Fill the last fraction of a sample up to the loaded rear tyre.
      const rear=wheels[1]
      if(down&&rear.s>a.s){
        const row=line(rear.s)
        record(tip,row,rear.u,Math.abs(rear.u)<row.w?readWater(rear.s,rear.u):null,true)
        imprint(bytes,a,tip,s,ox,oz)
      }
    }
    if(count||tracks||active){
      origin.value.set(ox,oz)
      map.needsUpdate=true
    }
    active=!!count||tracks
    return count
  }
  function sample(point){
    const uv=point.xz.sub(origin).div(width*cell)
    const water=texture(map,uv).level(0)
    return vec4(water.rg.sub(128/255).mul(.43),water.b,water.a)
  }
  return {update,sample,map,origin,cell}
}
