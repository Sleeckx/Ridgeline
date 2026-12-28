import {SPAN,GALLERY,line,pos,mix,smooth,roadHeight} from './course.js'
import {SUN} from './alps.js'
import {spanPoint,terminal,wireHeight} from './ropeway.js'
import {shoulder} from './shoulders.js'
const {cos,sin,abs,PI,max,min,hypot}=Math
const paint=[.77,.091,.018],orange=[1.29,.21,.019],slate=[.071,.095,.134],steel=[.29,.37,.45]
const lead=[.045,.055,.064],gold=[1.44,.75,.19],chalk=[.91,.893,.73]
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i])
const scale=(a,k)=>a.map(v=>v*k),unit=a=>scale(a,1/max(1e-8,hypot(...a)))
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const dot=([a,b,c],[x,y,z])=>a*x+b*y+c*z
export function anchor(s,u,y){
  const r=line(s)
  return pos(r,u,r.h+r.bank*u+y)
}
function face(b,a,c,d,e,tint,uv){
  const n=unit(cross(sub(c,a),sub(e,a)))
  const sun=max(0,dot(n,SUN)),bounce=.40+n[1]*.19
  b.quad(a,c,d,e,[tint[0]*(bounce+sun*1.41),tint[1]*(bounce+.075+sun*1.01),tint[2]*(bounce+.2+sun*.7)],uv)
}
// Extrude beams into the section batch. No object or draw call per post.
export function beam(b,a,c,width,height,tint,sides=4,repeat=1,caps=true){
  const delta=sub(c,a),axis=unit(delta)
  const x=unit(cross(abs(axis[1])>.96?[0,0,1]:[0,1,0],axis)),y=cross(axis,x)
  const point=i=>{
    const f=2*PI*(i+.5)/sides,k=sides===4?.70710678:.5
    return add(scale(x,k*width*cos(f)),scale(y,k*height*sin(f)))
  }
  let u=point(0)
  for(let i=0;i<sides;i++){
    const v=point(i+1)
    let uv=[0,i*.125+.001,repeat,i*.125+.124]
    if(b.stone){
      // Square mineral scale on the end piers and their side faces.
      uv=[i*.22,0,hypot(...delta)*.36+i*.22,hypot(...sub(v,u))*.36]
    }else if(b.steel){
      const length=hypot(...delta)
      uv[2]=max(1,Math.round(length/max(1.7,min(3.84,width*8))))
    }
    face(b,add(a,v),add(c,v),add(c,u),add(a,u),tint,uv)
    u=v
  }
  if(caps&&sides===4){
    const q=[0,1,2,3].map(point)
    face(b,...q.map(o=>add(c,o)),tint)
    face(b,...q.reverse().map(o=>add(a,o)),tint)
  }
}
function cableHeight(s){
  const t=(s-526)/116
  if(t<0||t>1)return max(.63,15.2-abs(t<0?t:t-1)*67)
  return 2.63+12.57*(2*t-1)**2
}
const deckTop=(s,u)=>pos(line(s),u,roadHeight(line(s),u)+.002)
// Ambient contact and far cable shade are sampled in deck coordinates. The
// sun-facing rail and hangers cast stripes over the tyre paths.
function deckLight(s,u){
  const side=smooth(2.56,3.8,abs(u))
  const wear=(1-smooth(.16,.62,abs(abs(u)-1.34+.084*sin(s*.42))))
  const rail=u+3.71
  const post=abs((s-rail*.03+2)%4-2)
  const stripe=.86*(1-smooth(.081,.32,abs(rail-3.33)))+.76*(1-smooth(.08,.31,abs(rail-1.48)))
  const tower=min(abs(s-526-rail*.03),abs(s-642-rail*.03))
  const shade=max(.035,1-stripe-.92*(1-smooth(.065,.34,post))*(1-smooth(3.1,3.8,rail))
    -.93*(1-smooth(.48,.78,tower)))
  const m=(1-side*.66-wear*.23)*(.79+.073*sin(s*9.85))
  return [m*(.218+.94*shade),m*(.34+.78*shade),m*(.55+.51*shade)]
}
function crossing(o,at,end,portable){
  const [a,b]=SPAN
  if(at>end||end<=a-24||at>=b+24)return
  const metal=o.iron,wood=o.timber
  const bar=(s,u,h,t,v,k,w,d,c,n=4,caps=false)=>beam(metal,anchor(s,u,h),anchor(t,v,k),w,d,c,n,1,caps)
  const from=max(a,at),to=min(b,end)
  for(const s of SPAN){
    if(s<at||s>=end)continue
    // Recessed transition plates cover both the joint and the vertical
    // headwall. They overlap the road and do not leave a slit at the lip.
    const delta=s===a?-1:1
    const edge=(u,k,h)=>anchor(s+k*delta,u,h-.033*(u/3.54)**2)
    for(let i=0;i<8;i++){
      const u=(i-4)*.97,v=u+.97
      metal.quad(edge(u,1.35,.028),edge(v,1.35,.028),edge(v,-.25,.027),edge(u,-.25,.027),slate)
      metal.quad(edge(u,0,-1),edge(v,0,-1),edge(v,0,.022),edge(u,0,.022),lead)
      for(const k of [.08,.95])metal.quad(edge(u,k,.034),edge(v,k,.034),edge(v,k+.1,.036),edge(u,k+.1,.036),gold)
    }
  }
  const lanes=[-3.85,-3.39,-2.58,-2.31,-2.16,-1.89,-1.34,-.71,-.45,-.31,-.061,0,1.34,2.52,3.39,3.85]
  const step=.25
  const cols=lanes.length
  for(let s=from;s<=to;s+=step){
    for(let i=0;i<cols;i++){
      const u=lanes[i]
      const k=wood.point(deckTop(s,u),u/3.85+1,(s-a)/2.56,deckLight(s,u))
      if(i&&s>from)wood.idx.push(k-cols-1,k-cols,k,k-cols-1,k,k-1)
    }
  }
  for(const sign of [-1,1]){
    const rail=sign*3.71,cable=sign*4.06
    for(let s=max(at,a-20);s<min(end,b+20);s+=2){
      const h=cableHeight(s),k=cableHeight(s+2)
      bar(s,cable,h,s+2,cable,k,.17,.17,slate,portable?4:6)
      if(s>=528&&s<=640&&s%4===0){
        bar(s,cable,-.29,s,cable,h,.057,.057,steel,4)
        bar(s,cable,h-.17,s,cable,h+.16,.23,.23,lead)
      }
    }
    for(let s=from;s<to;s+=4){
      bar(s,rail,-.46,s,rail,1.11,.149,.17,slate,4,true)
      bar(s,rail,.74,s,rail,.965,.164,.183,s%8?chalk:orange)
      bar(s,sign*3.72,-.34,s+4,sign*3.72,-.34,.57,.60,paint)
      bar(s,sign*3.813,.095,s+4,sign*3.813,.095,.21,.22,lead)
      bar(s,sign*3.61,.12,s+4,sign*3.61,.12,.17,.213,s%8?chalk:orange)
      for(const h of [.47,1.055])bar(s,rail,h,s+4,rail,h,.094,.1,h>1?steel:slate)
      bar(s,sign*3.32,.006,s+3.13,sign*3.32,.006,.102,.017,gold)
      bar(s,sign*3.75,-1.21,s+4,sign*3.75,-1.21,.19,.225,lead)
      bar(s,sign*3.75,s%8?-.54:-1.22,s+4,sign*3.75,s%8?-1.22:-.54,.12,.12,paint)
      if(sign===1)bar(s,-4.21,-.57,s,4.21,-.57,.22,.29,lead)
    }
    for(const s of [526,642]){
      if(s<at||s>=end)continue
      const u=4.46*sign
      bar(s,u,-19,s,u,16.3,1.06,1.19,paint,4,true)
      bar(s,u,-19,s,u,.36,1.77,1.83,slate,4,true)
      for(const du of [-.49,.49])bar(s-.58,u+du,.33,s-.58,u+du,15.91,.114,.12,orange)
      bar(s-.61,u,.34,s-.61,u,8.48,.61,.087,[.29,.038,.012])
      for(const h of [.66,1.04,1.42,1.8,2.18])
        bar(s-.68,u-.37,h-.16,s-.68,u+.37,h+.16,.14,.123,gold)
      for(const h of [3.42,8.5,12.4,15.21,16.12])bar(s,u,h-.112,s,u,h+.112,1.28,1.48,h===16.12?steel:lead,4,true)
      bar(s,u,16.3,s,u,16.77,.26,.26,[2.6,.18,.018],4,true)
      bar(s,u,6.27,s,sign*1.48,9.37,.46,.54,paint)
      bar(s,u,10.06,s,-u,14.18,.27,.25,paint)
      if(sign>0){
        for(const h of [9.44,14.56])bar(s,-4.7,h,s,4.7,h,.97,.85,paint,4,true)
        for(const h of [9.01,9.88,14.99])bar(s,-4.85,h,s,4.85,h,1.05,.085,lead)
        bar(s-.54,-1.75,9.44,s-.54,1.75,9.44,.088,.73,slate)
        for(const k of [-.68,0,.68])bar(s-.604,k-.165,9.15,s-.604,k+.165,9.73,.11,.364,orange)
      }
    }
  }
}

// A nineteenth-century rock gallery. The west side is open in alternating
// bays. The same pier coordinates are used to bake the slanted sun bars.
import {bay} from './gallery-light.js'
export function lantern(s){
  const u=4.72,y=3.63
  return anchor(s,u,y)
}
function gallery(o,at,end,portable){
  const [a,b]=GALLERY,lo=max(a,at),hi=min(b,end)
  if(lo>=hi)return
  const stone=o.masonry,iron=o.iron,wood=o.timber
  stone.stone=true
  const cut=[[-5.58,4.76],[-4.94,6.52],[-3.63,7.61],[-1.88,8.16],[0,8.37],[1.88,8.16],[3.63,7.61],[4.94,6.52],[5.58,4.76],[5.58,3.8],[5.58,2.1],[5.58,-.54]]
  const arch=(s,[u,y],outer=0)=>{
    const x=outer?Math.sign(u)*min(6.78,abs(u)*1.23):u
    const h=outer?y+1.6*smooth(0,6,y):y
    return anchor(s,x,h)
  }
  function shade(s,i){
    const t=abs(((s-a)%bay)-4.5)
    const lamp=(1-smooth(.1,3.63,t))*(1-smooth(0,2.7,abs(i-9)))
    const glow=Math.exp(-.093*i*i)
    const end=smooth(0,11,min(s-a,b-s))
    const window=.28+.72*smooth(.031,2.3,bay*.5-t)
    const sky=(.27*glow*window+.37*(1-end)+.034+.015*cos(s*.76))*(.48+.52*smooth(0,1.2,bay*.5-t))
    return [sky+3.64*lamp,sky*1.146+1.23*lamp,sky*1.54+.216*lamp]
  }
  const pitch=portable?1:.5
  let previous
  for(let s=lo;s<=hi;s+=pitch){
    const row=stone.xyz.length/3
    for(let i=0;i<cut.length;i++){
      const p=arch(s,cut[i])
      const k=stone.point(p,s*.246,i*.44,shade(s,i))
      if(s>lo&&i)stone.idx.push(previous+i-1,previous+i,k,previous+i-1,k,k-1)
    }
    previous=row
    if(s===hi)continue
    for(const u of [-5.62,5.74]){
      const h=u<0?.46:1.04
      const path=(t,y)=>anchor(t,u,y),q=(t,y)=>anchor(t,u*.91,y)
      stone.quad(q(s,-.5),q(s+pitch,-.5),q(s+pitch,h),q(s,h),[.25,.28,.34],[s*.31,0,(s+pitch)*.31,.45])
      stone.quad(q(s,h),q(s+pitch,h),path(s+pitch,h),path(s,h),[.56,.55,.49],[s*.31,0,(s+pitch)*.31,.24])
    }
    // Outer stone shell with a rubble crown. Join it to the cut hillside.
    const shell=[[-5.58,4.76],[-6.74,4.48],[-6.73,7.82],[-3,9.43],[3,10.31],[9,9.5],[16,5.2],[17,-3]]
    const cap=(u,v,t)=>anchor(t,u,v+(u<-5?0:.53*sin(.37*t+u)+.25*cos(1.4*t-u)))
    for(let i=0;i<shell.length-1;i++){
      const [x,y]=shell[i],[v,w]=shell[i+1]
      stone.quad(cap(x,y,s),cap(x,y,s+pitch),cap(v,w,s+pitch),cap(v,w,s),[.81,.85,.86],[s*.16,i*.61,(s+pitch)*.16,(i+1)*.61])
    }
  }
  for(let s=a;s<=b;s+=bay){
    if(s<at||s>=end)continue
    const portal=s===a||s===b
    const post=(u,h,k,w,d,mat,tint)=>beam(mat,anchor(s,u,h),anchor(s,u,k),w,d,tint,4,2)
    for(const side of [-1,1]){
      const u=side*5.61
      post(u,-.76,5.22,1.22,1.46,stone,portal?[1.09,1,.97]:side<0?[.46,.52,.67]:[.105,.096,.11])
      post(u,-.5,1.11,1.49,1.73,stone,side<0?[.27,.34,.47]:[.09,.1,.13])
      post(u,4.18,4.85,1.47,1.82,iron,[.132,.148,.175])
      post(u*.866,.57,4.77,.27,.54,wood,[.28,.27,.31])
      for(const h of [1.01,3.98])post(u*.866,h,h+.15,.322,.633,iron,lead)
      post(u*.843,.94,1.37,.13,.21,iron,orange)
      post(u*.843,1.43,1.61,.14,.22,iron,chalk)
      if(portal){
        post(6.8*side,-1.23,7.78,2.29,1.68,stone,[.82,.81,.77])
        beam(wood,anchor(s,side*4.86,3.93),anchor(s,side*2.35,7.6),.54,.56,[.79,.73,.68],4,1.2)
      }
    }
    for(let i=0;i<8;i++){
      const v=cut[i],w=cut[i+1]
      beam(wood,arch(s,v),arch(s,w),.56,.46,portal?[1.12,1.07,1.04]:[.19,.16,.154],4,.56)
      if(portal){
        const edge=([u,y])=>anchor(s,u*1.26,9.04+u*.16)
        stone.quad(arch(s,v),arch(s,w),edge(w),edge(v),[.98,.97,.99],[i*.72,0,(i+1)*.72,1.04])
      }
    }
    if(s===b)continue
    const next=s+bay
    const lamps=s+4.5
    for(const [u,y] of [[-4.9,4.62],[4.9,4.62],[-2.2,7.91],[2.2,7.91]]){
      beam(wood,anchor(s,u,y),anchor(next,u,y),.25,.31,[.162,.148,.134],4,2.7,false)
    }
    for(const t of [s+.64,next-.64]){
      const top=t<lamps?t+1.31:t-1.31
      beam(wood,anchor(t,-5.5,2.73),anchor(top,-5.5,4.65),.37,.37,[.79,.73,.68])
    }
    beam(iron,anchor(lamps,5.63,3.91),anchor(lamps,4.72,3.91),.11,.14,lead)
    beam(iron,anchor(lamps,4.72,3.46),anchor(lamps,4.72,3.96),.32,.32,slate)
    beam(iron,anchor(lamps,4.72,3.56),anchor(lamps,4.72,3.84),.36,.36,[9.8,3.72,.56],6)
    // Clip the feed to the arch truss, with a service loop dropping to
    // each fixture. One line strip in the same static opaque batch.
    const wire=t=>anchor(s+bay*t,4.62,4.52-1.42*t*(1-t))
    for(let i=0;i<6;i++)beam(iron,wire(i/6),wire((i+1)/6),.036,.036,lead,4,1,false)
    beam(iron,wire(.5),anchor(lamps,4.72,3.91),.038,.038,lead,4,1,false)
    for(const dir of [-1,1]){
      beam(iron,anchor(lamps+dir*.148,4.58,3.46),anchor(lamps+dir*.148,4.58,3.97),.042,.042,lead)
    }
    beam(iron,anchor(lamps,4.72,3.932),anchor(lamps,4.72,4.02),.56,.52,lead)
    beam(iron,anchor(lamps,4.72,3.43),anchor(lamps,4.72,3.52),.45,.42,lead)
    for(const h of [2.26,2.51])beam(iron,anchor(s,5.07,h),anchor(next,5.07,h),.062,.062,slate,4,1,false)
  }
}
export function buildLandmarks(batches,station,slab,portable){
  batches.iron.steel=true
  crossing(batches,station,station+slab,portable)
  gallery(batches,station,station+slab,portable)
  if(terminal>=station&&terminal<station+slab)ropeway(batches.iron,portable)
}

function ropeway(iron,portable){
  const linework=(a,b,w,shade=lead,d=w,n=4)=>beam(iron,a,b,w,d,shade,n,1,false)
  for(const sign of [-1,1]){
    const u=sign*44,top=wireHeight(u),depth=shoulder(line(terminal),u)[1]-line(terminal).h-4
    const x=(h,lane)=>spanPoint(u,h,lane)
    const width=h=>1.47+.086*(top-h)
    linework(x(top-.61,-4.42),x(top-.61,4.42),.63,paint,.74)
    linework(x(top-.15,-4.58),x(top-.15,4.58),.42,steel,.23)
    for(let i=0;i<2;i++){
      const side=i*2-1
      linework(x(depth,width(depth)*side),x(top-.85,width(top)*side),.51,slate)
      linework(x(top-3,1.58*side),x(top-.82,3.98*side),.28,orange)
      for(let j=1;j<=6;j++){
        const a=mix(top-1,depth,(j-1)/6),b=mix(top-1,depth,j/6)
        linework(x(a,width(a)*side),x(b,-width(b)*side),.17,steel)
      }
    }
    const lane=3.22*sign
    for(let v=-44;v<44;v+=2){
      linework(spanPoint(v,wireHeight(v),lane),spanPoint(v+2,wireHeight(v+2),lane),.094,lead)
      if(!portable)linework(spanPoint(v,wireHeight(v)+.23,lane),spanPoint(v+2,wireHeight(v+2)+.23,lane),.051,steel)
    }
    for(const dir of [-1,1]){
      linework(spanPoint(dir*44,wireHeight(dir*44),lane),spanPoint(dir*139,wireHeight(dir*44)-18,lane),.084,lead)
    }
  }
}
