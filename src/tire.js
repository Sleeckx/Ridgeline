import {route} from './tracks.js'
const sediment=route?.weather.soil||[.248,.129,.058]
export const REAR_TEETH=44
// Amount of soil still trapped between the knobs. Integrate with wheel travel
// on the physics clock. This is separate from the wet-grip model.
export function collectSoil(bike,dt){
  if(!bike.grounded || bike.departure || bike.v<=0)return
  const dirt=bike.treadSoil||0
  const packed=route?bike.s>=route.span[0]&&bike.s<=route.span[1]:bike.s>520 && bike.s<648
  const target=packed?0:Math.min(1,.26+.29*bike.rough+1.12*bike.mud)
  const distance=target>dirt ? (bike.mud>.1 ? 2.3 : 32) : (packed ? 70 : 102)
  bike.treadSoil=target+(dirt-target)*Math.exp(-bike.v*dt/distance)
}

// Wheel coordinates are metres. Sections run around the X axle, with tread
// and trapped soil in the same rotating frame as the rim.
export function knobbyWheel(g,r,rear,portable){
  const {sin,cos,hypot,PI}=Math, tau=2*PI
  const half=rear?.063:.047, pitch=tau/(rear?38:44), rim=rear?.226:.265
  const ribs=portable?88:144
  let seed=rear?3791:7549
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const soil=[]
  function point(x,y,z,nx,ny,nz,value,hold){
    const i=g.st.length/2, grit=random(),k=1/hypot(nx,ny,nz)
    g.xyz.push(x,y,z)
    g.normal.push(nx*k,ny*k,nz*k)
    const v=value*(.86+.25*grit)
    g.color.push(v*1.04,v,v*.97)
    g.st.push(.759+.09*grit,.008)
    soil.push(hold*(.74+.46*grit),.53+random()*.72)
    return i
  }
  // Rounded carcass and rolled bead, shoulder ridges and protective lips.
  const profile=[[0,r-.016], [.28,r-.017],[.59,r-.022],[.81,r-.032],
    [.95,r-.043],[1,r-.055],[.988,r-.06],[1.007,r-.0615],[1,r-.063],
    [.973,r-.065],[.87,rim+.008],[.79,rim+.007],[.74,rim-.005],[.49,rim-.006]]
  for(const sign of [-1,1]){
    for(let i=0;i<profile.length;i++){
      const [x,y]=profile[i],a=profile[Math.max(0,i-1)],b=profile[Math.min(profile.length-1,i+1)]
      const nx=(a[1]-b[1])*sign,ny=(b[0]-a[0])*half
      for(let j=0;j<ribs;j++){
        const c=cos(tau*j/ribs),s=sin(tau*j/ribs)
        const v=point(x*half*sign,c*y,s*y,nx,ny*c,ny*s,i<4?.019:i===7?.06:.031,i<4?1.18:.35)
        if(i){
          const u=j===ribs-1?v+1-ribs:v+1
          if(sign>0)g.indices.push(v-ribs,u-ribs,u,v-ribs,u,v)
          else g.indices.push(v-ribs,u,u-ribs,v-ribs,v,u)
        }
      }
    }
  }
  // Each chamfered knob has a flared foot, sloped walls and a separate
  // worn contact surface. The two halves of the chevron are split by a sipe.
  const polygon=[[-.69,-1],[.69,-1],[1,-.63],[1,.68],[.7,1],[-.7,1],[-1,.68],[-1,-.63]]
  function block(angle,x,outer,width,length,tilt,sweep,wear){
    const c=cos(angle),s=sin(angle),ct=cos(tilt),st=sin(tilt)
    const shade=.88+random()*.27, base=rear?.024:.022
    const bands=[[-base,1.22,.96,.024,1.2],[-.003,1,.85,.042,.82],[-.0005,.81,.21,.062,.5],[0,.68,0,.039,.41]]
    let start
    for(let l=0;l<bands.length;l++){
      const [h,size,edge,value,retention]=bands[l]
      for(let j=0;j<8;j++){
        const [u,v]=polygon[j],du=u*size*width*.5,dz=(v+sweep*u)*size*length*.5
        const dx=du*ct-h*st,dy=outer+du*st+h*ct
        const nx=u*edge*ct-st,ny=ct+u*edge*st,nz=v*edge
        const k=point(x+dx,dy*c-dz*s,dy*s+dz*c,nx,ny*c-nz*s,ny*s+nz*c,value*shade,retention*wear)
        if(!j)start=k
        if(l){
          const next=j===7?start:k+1
          g.indices.push(k-8,k,next,k-8,next,next-8)
        }
      }
    }
    const hub=point(x,outer*c,outer*s,-st,ct*c,ct*s,.037*shade,.29*wear)
    for(let j=0;j<8;j++)g.indices.push(hub,start+(j+1)%8,start+j)
  }
  for(let i=0;i<(rear?38:44);i++){
    const t=i*pitch, wide=i%2===0
    const stain=.73+.52*random()
    for(const side of [-1,1]){
      const head=half*(wide?.54:.42)
      block(t,side*(head*.5+.002),r-.001,head,.027,-side*.095,side*(wide?.29:-.16),stain)
      block(t+pitch*.5,half*.74*side,r-.011,half*.49,.025,-side*.66,side*-.27,.87+random()*.45)
      if(!portable && wide)block(t+.07*pitch,half*.96*side,r-.03,half*.31,.018,-side*1.08,side*.13,.72)
    }
  }
  const clean=new Float32Array(g.color), finish=new Float32Array(g.st)
  for(const sign of [-1,1]){
    const x=sign*half*.69
    g.ring([x,0,0],rim,.009,0x41444b,.33,.79,72,8)
    g.ring([x*1.21,0,0],rim+.005,.0028,0xf26418,.34,.47,80,5)
    g.ring([x*.83,0,0],rim-.006,.0033,0x92979a,.25,.78,64,5)
    g.rod([0,0,0],[.049*sign,0,0],.028,0xdd4e0b,.036,.34,.63,18)
    g.rod([.034*sign,0,0],[.043*sign,0,0],.048,0x42464a,.048,.3,.76,24)
  }
  for(let i=0;i<36;i++){
    const angle=i*tau/36,side=i%2?1:-1,b=angle+(i%4<2?1:-1)*.52
    const link=k=>[side*half*.35,k*cos(angle),k*sin(angle)]
    g.rod([side*.039,.043*cos(b),.043*sin(b)],link(rim),.00195,0xb9bec1,.00168,.27,.76,portable?5:8)
    g.rod(link(rim-.014),link(rim-.004),.0035,0x45474c,.0038,.32,.71,6)
  }
  g.rod([-.081,0,0],[.081,0,0],.017,0x868993,.017,.26,.88,16)
  const brake=rear?.105:.126
  // Radial webs tie the two discs into the hub. The floating brake has
  // open ventilation slots and a scalloped edge that passes the caliper.
  function band(x,inner,outer,depth,segments,tint,teeth=0){
    const facets=segments*(teeth?4:1)
    for(let i=0;i<facets;i++){
      const a=i*tau/facets,b=(i+1)*tau/facets
      const outerRadius=k=>outer+(teeth?(k%4===1||k%4===2?teeth:0):.0014*cos(tau*12*k/facets))
      const innerRadius=k=>inner-.0025*cos(tau*6*k/facets)
      const point=(d,r,t)=>[x+d,r*cos(t),r*sin(t)]
      const corners=(t,k)=>[point(-depth,innerRadius(k),t),point(depth,innerRadius(k),t),
        point(depth,outerRadius(k),t),point(-depth,outerRadius(k),t)]
      const l=corners(a,i),r=corners(b,i+1)
      for(let j=0;j<4;j++){
        const k=(j+1)%4,v=g.st.length/2,o=l[j]
        const [u,h,w]=l[k].map((p,i)=>p-o[i]),[f,m,n]=r[j].map((p,i)=>p-o[i])
        const nx=h*n-w*m,ny=w*f-u*n,nz=u*m-h*f,len=hypot(nx,ny,nz)
        const light=j===2?1.22:j===0?.52:1
        for(const vertex of [l[j],l[k],r[k],r[j]]){
          g.xyz.push(...vertex);g.normal.push(nx/len,ny/len,nz/len)
          g.color.push(tint[0]*light,tint[1]*light,tint[2]*light);g.st.push(.32,.84)
        }
        g.indices.push(v,v+1,v+2,v,v+2,v+3)
      }
    }
  }
  band(-.054,brake-.016,brake+.004,.0026,96,[.455,.477,.499])
  for(let i=0;i<6;i++){
    const a=i*tau/6,arm=(x,r,theta=0)=>[x,r*cos(a+theta),r*sin(a+theta)]
    for(const s of [-1,1])g.rod(arm(-.053,.043),arm(-.053,brake-.011,.17+s*.165),.0075,0x64666a,.005,.34,.81,6)
    g.rod(arm(-.038,.042),arm(-.061,.042),.008,0xb7b9ba,.007,.26,.88,8)
    if(!rear)continue
    for(const s of [-1,1])g.rod(arm(.064,.046),arm(.067,.098,-.2+s*.145),.009,0x95816b,.006,.34,.78,6)
    g.rod(arm(.033,.043),arm(.069,.043),.011,0x494549,.008,.38,.72,8)
    g.rod(arm(.068,.043),arm(.074,.043),.006,0xdedbc8,.005,.28,.8,6)
  }
  if(rear)band(.067,.093,.108,.003,REAR_TEETH,[.34,.265,.182],.006)
  const geometry=g.build()
  geometry.userData.tread={clean,finish,soil:new Float32Array(soil),key:-1}
  return geometry
}

// Update diffuse and roughness only when an amount changes. Soil stays in
// the recesses much longer than on the working tips of the knobs.
export function soilWheel(geometry,bike){
  const tread=geometry.userData.tread
  const wet=Math.round(64*(bike.mud||0)),dirt=Math.round(64*(bike.treadSoil||0))
  const key=dirt*100+wet
  if(key===tread.key)return
  tread.key=key
  const {clean,finish,soil}=tread,{color,uv}=geometry.attributes
  for(let i=0,j=0;i<clean.length;i+=3,j+=2){
    const load=Math.min(1,soil[j]*(dirt+.44*wet)/64)
    const grain=soil[j+1]*(1-wet*.0097)
    color.array[i]=clean[i]*(1-load)+sediment[0]*grain*load
    color.array[i+1]=clean[i+1]*(1-load)+sediment[1]*grain*load
    color.array[i+2]=clean[i+2]*(1-load)+sediment[2]*grain*load
    uv.array[j]=finish[j]-.0081*wet*(.50+.50*load)
  }
  color.needsUpdate=uv.needsUpdate=true
}
