import {SUN} from './alps.js'
import {clamp,random,smooth} from './course.js'

// World-space water density and irradiance. Each texel spans 48 x 48 x 56 m.
// X and Z repeat. No colours or images of the sky live in this volume.
export const CLOUD_GRID=256,CLOUD_LAYERS=32,CLOUD_PERIOD=12288
export const CLOUD_BASE=1450,CLOUD_DEPTH=1792
export const CLOUD_LIMIT=11600
const {floor,ceil,max,min,exp,sin,cos}=Math
const n=CLOUD_GRID,m=CLOUD_LAYERS,layer=n*n,mask=n-1
const dx=CLOUD_PERIOD/n,dy=CLOUD_DEPTH/m
const encode=v=>floor(clamp(v)*255+.5)

// Wind-sheared convective thermals with rising lobes and a common lifting
// condensation level. Work only in a lobe's bounding box during generation.
function buildCells(){
  const density=new Float32Array(layer*m)
  const rand=random(446811)
  function plume(x,z,y,w,b,h){
    const lo=max(1,floor((y-h)/dy)),hi=min(m-2,ceil((y+h)/dy))
    for(let k=lo;k<=hi;k++){
      const alt=k*dy,ds=(alt-y)/h
      const strength=1-ds*ds
      if(strength<=0)continue
      const cx=(x+.24*alt)/dx,cz=(z+.09*alt)/dx
      const u0=floor(cx-w/dx),u1=ceil(cx+w/dx),v0=floor(cz-b/dx),v1=ceil(cz+b/dx)
      for(let j=v0;j<=v1;j++){
        const d=(j-cz)*(dx/b),amp=strength-d*d
        if(amp<=0)continue
        const base=(j&mask)*n+k*layer
        for(let i=u0;i<=u1;i++){
          const s=(i-cx)*(dx/w),a=amp-s*s
          if(a<=0)continue
          const id=base+(i&mask)
          const r=density[id]
          density[id]=max(a,r)+min(a,r)*.062
        }
      }
    }
  }
  function cumulus(x,z,w,h){
    const base=rand()*109+55
    plume(x,z,base+h*.133,w,w*(.48+rand()*.32),h*.26)
    const lobes=5+floor(rand()*5)
    for(let i=0;i<lobes;i++){
      const theta=rand()*6.283185
      const distance=i===0?0:rand()*.79+.09
      const u=x+w*distance*cos(theta),v=z+w*distance*sin(theta)*.67
      const height=h*(1-.58*distance)*(.61+rand()*.42)
      const r=w*(.21+rand()*.29)*(1-.16*distance)
      plume(u,v,base+height*.409,r,r*(.78+rand()*.4),height*.579)
      // Turrets and small cauliflower edges, offset from the updraft.
      for(let t=0;t<5;t++){
        const a=t*2.399+theta,q=r*(.25+rand()*.38)
        plume(u+r*cos(a)*.69,v+r*sin(a)*.66,base+height*(.35+rand()*.39),
          q,q*(.69+rand()*.6),min(q*1.36,height*.29))
      }
    }
  }
  cumulus(-1350,-3460,1120,1390)
  cumulus(1020,-4260,915,1040)
  cumulus(-2410,-5340,705,970)
  cumulus(-1680,-1960,510,460)
  cumulus(2450,-2100,1200,1520)
  for(let i=0;i<135;i++){
    const x=(rand()-.5)*CLOUD_PERIOD,z=(rand()-.5)*CLOUD_PERIOD
    if(x>-2700&&x<3200&&z<-800)continue
    const width=210+936*rand()**1.8
    cumulus(x,z,width,(.31+rand()**2*1.04)*width)
  }
  return density
}
// Periodic 3D fBm erodes the boundaries at three scales. The finest scale
// of turbulent detail is advected at ray-march time.
function erode(data,condensed){
  const rand=random(23416565),noise=new Float32Array(layer)
  for(let i=0;i<layer;i++)noise[i]=rand()
  function fb(x,z,y,period){
    const m=period-1,i=floor(x),j=floor(z),k=floor(y)
    const a=i&m,b=(i+1)&m,c=(j&m)*n,d=((j+1)&m)*n
    const l=(k*20237)&65535,r=((k+1)*20237)&65535
    const s=x-i,t=z-j,u=y-k
    const p=s*s*(3-2*s),q=t*t*(3-2*t),v=u*u*(3-2*u)
    const sample=o=>(noise[(a+c+o)&65535]*(1-p)+noise[(b+c+o)&65535]*p)*(1-q)
      +(noise[(a+d+o)&65535]*(1-p)+noise[(b+d+o)&65535]*p)*q
    return sample(l)*(1-v)+sample(r)*v
  }
  for(let k=0,idx=0;k<m;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++,idx++){
    const f=condensed[idx]
    if(!f)continue
    const y=k*dy/dx
    const detail=fb(i/8,j/8,y/8,32)*.49+fb(i/4,j/4,y/4,64)*.32+fb(i/2,j/2,y/2,128)*.19
    const d=f+1.36*(detail-.5)-.194
    const bottom=smooth(.3,3.8,k+detail*2-1),top=smooth(0,3.3,m-k-1)
    data[idx*4]=encode(smooth(-.21,.88,d)*bottom*top)
  }
}
// Propagate optical depth from the illuminated side, from the top slice
// down. The base slice is the same light field projected onto the landscape.
export function cloudVolume(sun=SUN){
  const data=new Uint8Array(layer*m*4)
  erode(data,buildCells())
  let prev=new Float32Array(layer),next=new Float32Array(layer)
  const overhead=new Float32Array(layer)
  const step=dy/max(.03,sun[1])
  const x=step*sun[0]/dx,z=step*sun[2]/dx
  const p=floor(x),q=floor(z),s=x-p,t=z-q
  for(let k=m-1;k>=0;k--){
    for(let j=0;j<n;j++){
      const row=((j+q)&mask)*n,adj=((j+q+1)&mask)*n
      for(let i=0;i<n;i++){
        const u=(i+p)&mask,v=(i+p+1)&mask,id=j*n+i,idx=(k*layer+id)*4
        const d=data[idx]/255
        const dist=(prev[row+u]*(1-s)+prev[row+v]*s)*(1-t)+(prev[adj+u]*(1-s)+prev[adj+v]*s)*t
        next[id]=dist+d*step
        data[idx+1]=encode(exp(-(dist+d*step*.32)*.00396))
        data[idx+2]=encode(exp(-(overhead[id]+d*dy*.43)*.0042))
        overhead[id]+=d*dy
      }
    }
    const swap=prev;prev=next;next=swap
  }
  clearAir(data)
  return data
}

// A separable periodic distance transform. L1 / sqrt(3) is a conservative
// lower bound on distance to moisture. Pack it beside radiance to advance
// through clear air with one lookup, including across X and Z seams.
function clearAir(data){
  const grid=new Uint8Array(layer*m)
  for(let i=0;i<grid.length;i++)grid[i]=data[i*4]>0?0:32
  const transform=(base,step,count,wrap)=>{
    let v=32
    if(wrap)for(let i=count-32;i<count;i++)v=min(v+1,grid[base+i*step])
    for(let i=0;i<count;i++){
      const id=base+i*step
      grid[id]=v=min(grid[id],v+1)
    }
    v=32
    if(wrap)for(let i=31;i>=0;i--)v=min(v+1,grid[base+i*step])
    for(let i=count-1;i>=0;i--){
      const id=base+i*step
      grid[id]=v=min(grid[id],v+1)
    }
  }
  for(let i=0;i<grid.length;i+=n)transform(i,1,n,true)
  for(let k=0;k<m;k++)for(let i=0;i<n;i++)transform(k*layer+i,n,n,true)
  for(let i=0;i<layer;i++)transform(i,layer,m,false)
  for(let i=0;i<grid.length;i++)data[i*4+3]=min(255,grid[i]*8)
}
