import * as T from './model-lib.js'
import {random} from '../course.js'

const {abs,min,max,sin,cos,PI,hypot,floor,atan2}=Math
const tau=2*PI
export const scale=(c,k)=>[c[0]*k,c[1]*k,c[2]*k]
export const ash=[.25,.31,.41],iron=[.34,.34,.36],moss=[.56,.84,.29]
const glass=[.16,.21,.31]
const tint=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
const clamp=t=>max(0,min(1,t))
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const unit=v=>scale(v,1/(hypot(...v)||1))

// Batches own no materials. A course can share its natural stone surface
// between these forms, the valley walls and the rest of the terrain.
export class Stone{
  xyz=[];rgb=[];uv=[];indices=[]
  point(x,y,z,c,u,v){
    const k=this.xyz.length/3
    this.xyz.push(x,y,z);this.uv.push(u,v);this.rgb.push(...c)
    return k
  }
  finish(scene,material,name,range,shadows=true){
    if(!this.indices.length)return null
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.indices);g.computeVertexNormals();g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material)
    mesh.name=name;mesh.receiveShadow=true
    mesh.userData.range=range;mesh.userData.shadows=shadows
    mesh.userData.rockForm=true
    scene.add(mesh)
    return mesh
  }
}

// Slice off corners on independent planes of weakness. Adjacent polygons
// use the identical intersection, including at the newly exposed cut.
// Keeping the cut loop convex lets each remnant retain a hard fracture
// normal and a real edge without adding vertices inside the face.
function fracture(faces,n,d,seam=false){
  const next=[],rim=[]
  for(const src of faces){
    const face=[]
    let a=src.at(-1),da=dot(a,n)-d
    for(const b of src){
      const db=dot(b,n)-d
      if((da<0)!==(db<0)){
        const p=tint(a,b,da/(da-db))
        face.push(p)
        if(da<0)rim.push(p)
      }
      if(db<0)face.push(b)
      a=b;da=db
    }
    if(face.length>2){
      if(src.seam)face.seam=true
      next.push(face)
    }
  }
  if(rim.length>=3){
    const centre=[0,0,0]
    for(const v of rim)for(let i=0;i<3;i++)centre[i]+=v[i]/rim.length
    const u=unit(sub(rim[0],centre)),v=cross(n,u)
    const angle=p=>{
      const delta=sub(p,centre)
      return atan2(dot(delta,v),dot(delta,u))
    }
    rim.sort((a,b)=>angle(a)-angle(b))
    if(seam)rim.seam=true
    next.push(rim)
  }
  return next
}

function flake(rand){
  const a=[-1,-1,-1],b=[1,-1,-1],c=[1,-1,1],d=[-1,-1,1]
  const e=[-1,1,-1],f=[1,1,-1],g=[1,1,1],h=[-1,1,1]
  let faces=[[a,b,c,d],[e,h,g,f],[a,e,f,b],[b,f,g,c],[c,g,h,d],[d,h,e,a]]
  // The inclined joints split the upper corners back from the buried foot.
  const bias=rand()*tau
  for(let i=0;i<5;i++){
    const angle=bias+tau*(i+.33*rand())/5
    faces=fracture(faces,unit([cos(angle),rand()*.84-.31,sin(angle)]),.76+rand()*.29)
  }
  const cuts=4+floor(3*rand())
  for(let i=0;i<cuts;i++){
    const angle=bias+tau*(i+rand()*.63)/cuts
    faces=fracture(faces,unit([cos(angle),.61+rand()*1.35,sin(angle)]),.72+.31*rand())
  }
  return fracture(faces,unit([rand()-.5,-1,rand()-.5]),.6+.24*rand())
}

function plane(batch,points,base,cap,floorY,relief,uvScale,weather,seam=false){
  const normal=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])))
  if(!dot(normal,normal))return
  const side=abs(normal[1])<.77,alongX=abs(normal[0])<abs(normal[2])
  const first=batch.xyz.length/3
  const lichen=cap?clamp((normal[1]+.31)*1.13):0
  function vertex(p,ambient){
    const [x,y,z]=p
    const f=clamp((y-floorY)/relief),growth=lichen*clamp((f-.28)*1.93)
    const col=scale(growth?tint(base,cap,growth):base,(.51+.55*f)*weather*ambient)
    batch.point(x,y,z,col,(side&&!alongX?z:x)*uvScale,(side?y:z)*uvScale)
  }
  for(const p of points)vertex(p,1)
  let area=0
  const n=points.length
  for(let i=2;i<n;i++)area+=.5*hypot(...cross(sub(points[i-1],points[0]),sub(points[i],points[0])))
  // Reserve the chiseled rim for weathered surfaces. Inside a crack or
  // under the foot, retain the oblique split without the exposed flaking.
  const inside=seam||normal[1]<-.47||points.every(p=>p[1]<floorY+relief*.31)
  if(area<.89||inside&&area<2.1){
    for(let j=2;j<n;j++)batch.indices.push(first,first+j-1,first+j)
    return
  }
  // Old faces are abraded in flakes. Trace the existing outer rim exactly
  // and add a displaced inner break whose worn edge varies with exposure.
  const centre=[0,0,0]
  for(const p of points)for(let k=0;k<3;k++)centre[k]+=p[k]/n
  const r=random((centre[0]*190718+centre[2]*12517)|0)
  const scaleY=min(.63,.162*Math.sqrt(area))
  const shift=r()*2-1
  if(inside){
    for(let i=0;i<3;i++)centre[i]-=normal[i]*scaleY*.76
    vertex(centre,.5)
    for(let i=0;i<n;i++)batch.indices.push(first+i,first+(i+1)%n,first+n)
    return
  }
  const inner=[]
  for(let i=0;i<n;i++){
    const p=tint(points[i],centre,.16+r()*.43)
    const dz=(.37*shift+r()-.42)*scaleY
    for(let k=0;k<3;k++)p[k]+=normal[k]*dz
    vertex(p,.7+.32*r()+.24*dz/scaleY)
    inner.push(p)
  }
  const ridge=tint(centre,inner[floor(n*r())],.21+r()*.32)
  for(let k=0;k<3;k++)ridge[k]+=normal[k]*scaleY*(.37*shift-.41)
  const peak=first+n*2
  vertex(ridge,.71)
  for(let i=0;i<n;i++){
    const a=first+i,b=first+(i+1)%n
    batch.indices.push(a,b,b+n,a,b+n,a+n,a+n,b+n,peak)
  }
}

// A block is cut in its own joint frame, then laid on its side and sheared.
// Keep a family of neighbouring fragments on roughly the same bedding.
function block(batch,rand,root,rx,ry,rz,angle,tone,cap,lean,roll,uv=.45){
  const [x,y,z]=root,dx=cos(angle),dz=sin(angle)
  const skew=(rand()-.5)*.49
  const shape=flake(rand)
  function world([a,b,c]){
    const across=rx*(a+skew*c+lean*b)
    const along=rz*(c+roll*b)
    return [x+across*dx-along*dz,y+ry*(b-.16*a+.17*c),z+across*dz+along*dx]
  }
  // Split through the entire rock before drawing the shards. Offset
  // individual pieces across their bedding, exposing dark oblique seams.
  const local=random((x*16339+z*78397)|0)
  const parts=[shape]
  const count=rx>2.19?3:rx>1.37?2:0
  for(let i=0;i<count;i++){
    const a=angle+i*1.72+local()*.64
    const n=unit([cos(a),i===0?1.49:.19+local()*.55,sin(a)])
    const source=parts.shift(),cut=local()*.35-.17
    const left=fracture(source,n,cut-.008,true),right=fracture(source,scale(n,-1),-cut-.008,true)
    if(left.length>3&&right.length>3)parts.push(left,right)
    else parts.push(source)
  }
  // Keep the distribution independent of the number of cuts.
  for(let i=0;i<shape.length;i++)rand()
  for(const part of parts){
    const dx=count?(local()-.5)*.177:0,dz=count?(local()-.5)*.206:0
    const tilt=count?(local()-.5)*.16:0
    for(const face of part){
      const vertices=face.map(([a,b,c])=>world([a+dx+tilt*b,b+tilt*c,c+dz]))
      plane(batch,vertices,tone,cap,y-ry*.68,ry*1.62,uv,.68+local()*.54,face.seam)
    }
  }
}

// Small splinters use two nonparallel broken rims, a pitched crown and
// a buried keel. A shared point at the toe gives the chip a thin end.
export function shard(batch,rand,root,rx,ry,rz,angle=rand()*tau,tone=ash){
  const [x,y,z]=root,dx=cos(angle),dz=sin(angle)
  const tip=(rand()-.5)*.8
  const p=(u,v,w)=>[x+dx*u*rx-dz*w*rz,y+v*ry,z+dz*u*rx+dx*w*rz]
  const a=p(-.93,-.62,-.51),b=p(.71,-.79,-.67),c=p(1.11,.03,.24),d=p(-.74,-.62,.73)
  const e=p(-.65,.53+rand()*.49,-.41),f=p(.52,.41+rand()*.54,-.54)
  const g=p(tip,.51+rand()*.36,.59)
  const k=batch.xyz.length/3
  for(const v of [a,b,c,d,e,f,g]){
    const u=(v[0]-x)*dx+(v[2]-z)*dz
    const w=(v[2]-z)*dx-(v[0]-x)*dz
    batch.point(...v,scale(tone,.54+.53*clamp((v[1]-y)/ry)),(x+u)*.63,(z+w+(y-v[1])*.38)*.63)
  }
  for(const i of [0,4,5,0,5,1,1,5,2,2,5,6,2,6,3,3,6,4,3,4,0,4,6,5,0,1,2,0,2,3])batch.indices.push(k+i)
}

// Small and medium clasts have an asymmetric waist and a fresh break on
// one shoulder. The fracture angles vary independently of the footprint.
function clast(batch,rand,root,rx,ry,rz,angle,tone,cap){
  const [x,y,z]=root,dx=cos(angle),dz=sin(angle),n=5+floor(rand()*3)
  const waist=[],high=[],low=[]
  const slope=.16+rand()*.51,lean=rand()*.45-.23
  const point=(u,v,h)=>[x+dx*u*rx-dz*v*rz,y+ry*h,z+dz*u*rx+dx*v*rz]
  for(let j=0;j<n;j++){
    const a=tau*(j+.41*rand())/n,r=.76+rand()*.31
    const u=cos(a)*r,v=sin(a)*r
    const h=.12+.21*sin(a-.75)+rand()*.29
    const q=.43+rand()*.38
    waist.push(point(u,v,h))
    low.push(point(u*.92,v*.9,-.85))
    high.push(point(u*q+lean,v*q,min(1.28,max(h+.09,.76+slope*u+.23*v))))
  }
  let u=x*.5
  for(let i=0;i<n;i++){
    const j=(i+1)%n,k=batch.xyz.length/3
    const width=hypot(...sub(waist[j],waist[i]))*.52
    const col=scale(tone,.78+rand()*.39)
    for(const t of [i,j]){
      const a=low[t],b=waist[t],c=high[t],w=t===i?u:u+width
      batch.point(...a,scale(col,.44),w,a[1]*.52)
      batch.point(...b,col,w,b[1]*.52)
      batch.point(...c,scale(col,1.18),w,c[1]*.52)
    }
    batch.indices.push(k,k+1,k+4,k,k+4,k+3,k+1,k+2,k+5,k+1,k+5,k+4)
    u+=width
  }
  plane(batch,high.reverse(),tone,cap,y-ry*.6,ry*1.47,.5,1.09)
}

export function chunk(batch,rand,root,rx,ry,rz,growth){
  const tone=scale(tint(ash,iron,rand()*.86),.56+.83*rand())
  const cap=rand()<growth?scale(moss,.45+.64*rand()):null
  const angle=rand()*tau
  const thin=rand()<.22
  const height=ry*(thin?.51:.91+rand()*.23)
  if(rx<.245)return shard(batch,rand,root,rx,height,rz,angle,tone)
  if(rx<.93)return clast(batch,rand,root,rx,height,rz,angle,tone,cap)
  const lean=(rand()-.5)*.55,roll=(rand()-.5)*.48
  const mass=rx>2.29?.707:rx>1.43?.85:.964
  block(batch,rand,root,rx*mass,height*mass,rz*mass*.77,angle,tone,cap,lean,roll)
  if(rx>1.65){
    const local=random((root[0]*35201+root[2]*17778)|0)
    const n=rx>2.53?4:2
    for(let i=0;i<n;i++){
      const a=angle+tau*(i+local()*.58)/n
      const d=(.5+.32*local())*rx
      const base=[root[0]+cos(a)*d,root[1]-.17*height,root[2]+sin(a)*d]
      const r=rx*(.21+local()*.23)
      clast(batch,local,base,r,height*(.36+.44*local()),r*.69,angle+.49*local(),tone,cap)
    }
  }
  if(rx>1.49&&rand()<.65){
    const span=rx*(.47+rand()*.29),h=height*(.45+rand()*.33)
    const offset=rx*(.59+rand()*.31)*(rand()>.5?1:-1)
    const base=[root[0]+offset*cos(angle),root[1]-.14*height,root[2]+offset*sin(angle)]
    clast(batch,rand,base,span,h,rz*.55,angle+.33*rand(),scale(tone,.83),cap)
  }
}

// Wind, frost and wave action hollow out the broad exposed scarps.
// Break long faces locally, retaining shared contours with their neighbours.
// Only the large cores of spurs and sea stacks need this second scale.
function scour(batch,start,burial,spacing){
  const {indices,xyz,rgb,uv}=batch
  const p=i=>[xyz[3*i],xyz[3*i+1],xyz[3*i+2]]
  const rand=random((xyz[indices[start]*3]*17389+xyz[indices[start]*3+2]*31999)|0)
  function chip(i,depth){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    if(max(xyz[3*a+1],xyz[3*b+1],xyz[3*c+1])<burial)return
    const A=p(a),B=p(b),C=p(c)
    const normal=cross(sub(B,A),sub(C,A))
    const area2=hypot(...normal)
    if(area2<13*spacing*spacing)return
    const v=.23+.17*rand(),w=.24+.16*rand(),u=1-v-w
    const bend=(rand()<.61?-1:1)*(.106+.108*rand())*min(.68,4.6/Math.sqrt(area2))
    const shade=bend<0?.55+rand()*.32:.89+rand()*.32
    function blend(data,stride,k){return data[a*stride+k]*u+data[b*stride+k]*v+data[c*stride+k]*w}
    const at=k=>blend(xyz,3,k)+normal[k]*bend/Math.sqrt(area2)
    const n=batch.point(at(0),at(1),at(2),[0,1,2].map(k=>blend(rgb,3,k)*shade),blend(uv,2,0),blend(uv,2,1))
    indices[i+2]=n
    const offset=indices.length
    indices.push(b,c,n,c,a,n)
    if(depth>0&&area2>27*spacing*spacing){
      chip(i,depth-1)
      chip(offset,depth-1)
      chip(offset+3,depth-1)
    }
  }
  const end=indices.length
  for(let i=start;i<end;i+=3)chip(i,2)
}

// Cooling produces a polygonal cross section, with a second family of
// cracks running across it. Each transverse joint has two freshly broken
// lips and its own inset, sloping floor. No line artwork or coplanar caps.
export function column(batch,rand,x,z,base,top,radius,tilt,cap,options={}){
  const h=top-base,start=batch.indices.length
  if(h<.14)return
  const {sides=6,angle=0,broken=false,ceiling=false,close=false,burial=base,spacing=1}=options
  const n=max(5,sides+(rand()<.33?rand()>.42?1:-1:0))
  const heading=angle+(rand()-.5)*(broken?1.07:.43)
  const dx=cos(angle),dz=sin(angle),shape=rand(),axis=rand()*tau
  const lean=radius*(broken?.34:.145)*(rand()-.5)
  const taper=broken?.124+rand()*.43:.064+.136*rand()
  const tone=scale(tint(ash,iron,rand()*.8),.68+.56*rand())
  const rot=(rand()-.5)*(broken?.73:.24)
  const bend=radius*(rand()-.5)*(broken?1.06:.42)
  const bevel=min(.165*h,radius*(.147+rand()*(broken?.34:.25)))
  const slope=min(.18*h,radius*(.093+rand()*(broken?.85:.41)))
  const edges=[]
  const notch=floor(rand()*n)
  for(let i=0;i<n;i++){
    const a=heading+tau*(i+rand()*(broken?.39:.18))/n
    const width=radius*(broken?.72+.45*rand():.894+.193*rand())
    const joint=slope*(sin(a+axis)+.37*(rand()-.51))
    const chip=bevel*(i===notch?.56+rand()*.97:.28*rand())
    edges.push({a,width,joint,chip,phase:rand()*tau,tone:.84+.29*rand()})
  }
  const rings=[]
  function band(y,factor,weather,kind,split=0,q=0){
    const t=(y-base)/h,arc=sin(PI*t),r=[]
    const cx=x+(dx*tilt-dz*lean)*t+dz*bend*arc
    const cz=z+(dz*tilt+dx*lean)*t-dx*bend*arc
    const envelope=1+(broken?.17*(1-t):.054)-taper*t*t
    for(let i=0;i<n;i++){
      const e=edges[i],theta=e.a+rot*t
      const rough=sin(e.phase+t*7.1)*(broken?.116:.072)+sin(e.phase*2+t*18.31)*(broken?.062:.047)
      let py=y,rad=e.width*envelope*factor*(1+rough)
      if(kind===1||kind===2){
        py+=e.joint-e.chip*(kind===1?.59:1)
        if(kind===2)rad*=1-.19*e.chip/bevel
      }else if(kind===-1){
        py+=e.joint*.68+e.chip*.37
      }else if(kind===3){
        py+=split*(sin(e.a+q)+.32*sin(e.phase+q))
      }else if(kind===4){
        py+=e.joint*.42
      }
      r.push([cx+cos(theta)*rad,py,cz+sin(theta)*rad])
    }
    rings.push({r,weather,kind})
  }

  band(base,ceiling?.722+.12*rand():.89,.44,ceiling?-1:0)
  band(base+bevel*1.35,1.016,.71,ceiling?-1:0)
  const joints=close?(h>10?2+floor(rand()*2):h>4?1:0):
    (!broken&&!ceiling&&h>7||broken&&h>radius*3&&rand()<.53?1:0)
  if(joints){
    const depth=min(.021*h,radius*(.043+.097*rand()))
    for(let i=0;i<joints;i++){
      const t=.14+.67*(i+.33+.38*rand())/joints
      const y=base+h*t
      const rake=min(h*.056,radius*(.13+.34*rand()))
      const angle=axis+.53*i
      const lip=.95+rand()*.102
      band(y-depth,lip,1.04,3,rake,angle)
      band(y,lip*(.745+rand()*.155),.32,3,rake,angle)
      band(y+depth,lip*(.91+.14*rand()),.8,3,rake,angle)
    }
  }else if(h>bevel*5){
    band(base+h*(.37+.24*rand()),.93+.19*rand(),.88,4)
  }
  band(top-bevel,1,1.08,1)
  band(top,broken?.59+.29*rand():.69+.22*rand(),1.19,2)
  const last=rings.length-1
  for(let i=0;i<n;i++){
    const next=(i+1)%n,u0=rand()
    const width=hypot(rings[1].r[i][0]-rings[1].r[next][0],rings[1].r[i][2]-rings[1].r[next][2])
    const frost=rand()*rand()
    const coat=scale(tone,edges[i].tone)
    let k
    for(let j=0;j<=last;j++){
      const {r,weather}=rings[j]
      const a=r[i],b=r[next]
      const salt=ceiling?0:1-clamp((a[1]+.5)*.51)
      let paint=scale(coat,weather)
      if(salt>0)paint=tint(paint,scale(glass,.63),salt)
      if(j===last&&cap)paint=tint(paint,cap,.28+.66*frost)
      if(j===last-1&&cap&&frost>.15)paint=tint(paint,cap,(frost-.15)*.98)
      if(cap&&j>0&&j<last-1&&weather>.5){
        const patches=sin(a[0]*2.33+a[1]*.83+a[2]*1.51)+.43*sin(a[0]*6.24-a[1]*2.12)
        paint=tint(paint,cap,clamp((patches-.39)*.71))
      }
      const idx=batch.point(...a,paint,u0,a[1]*.328)
      batch.point(...b,paint,u0+width*.328,b[1]*.328)
      if(j){
        const prev=rings[j-1].r
        const base=prev[i],end=prev[next]
        const rise=(a[1]+b[1]-base[1]-end[1])*.5
        // Uneven joint faces flake along oblique seams. Two anchors
        // displaced in opposite directions produce a raised lip with a
        // shadowed hollow, retaining a watertight outline on all sides.
        const rough=abs(sin(edges[i].phase*45.9+j*73.1+z*.37))
        if(max(a[1],b[1])>burial&&(rise>radius*1.08&&(close||broken||rough>.34)||rise*width>11)){
          const dx=base[2]-end[2],dz=end[0]-base[0]
          const depth=radius*(broken?.243:.174)/max(.01,hypot(dx,dz))
          const at=(u,v,d,t)=>{
            const p=tint(tint(base,end,u),tint(a,b,u),v)
            p[0]+=dx*depth*d;p[2]+=dz*depth*d
            return batch.point(...p,scale(paint,t),u0+u*width*.328,p[1]*.328)
          }
          const drift=.32*sin(edges[i].phase*4.1+j*.88)
          const u=.5+drift*.95,v=.5+drift*.79
          const lo=at(u,.16+.23*rough,-.71,.56)
          const hi=at(v,.87-.19*rough,.76,1.05)
          batch.indices.push(k,idx,hi,k,hi,lo,k,lo,k+1,k+1,lo,hi,k+1,hi,idx+1,idx,idx+1,hi)
        }else batch.indices.push(k,idx,idx+1,k,idx+1,k+1)
      }
      k=idx
    }
  }
  // The crown is a fan of uneven plates meeting at an offset high point.
  // Some sections extend below the road as the broken ceiling of a cave.
  function cover(r,up){
    const p=[0,0,0]
    for(const v of r)for(let i=0;i<3;i++)p[i]+=v[i]/n
    const c=tint(p,r[notch],.06+.23*rand())
    const colour=up?(cap||scale(tone,1.19)):scale(tone,.53)
    c[1]+=bevel*(.08+shape*.47)*(up?1:-1)
    const first=batch.point(...c,colour,c[0]*.37,c[2]*.37)
    for(const v of r)batch.point(...v,scale(colour,.72+rand()*.31),v[0]*.37,v[2]*.37)
    for(let i=0;i<n;i++){
      const a=first+i+1,b=first+(i+1)%n+1
      if(up)batch.indices.push(first,b,a)
      else batch.indices.push(first,a,b)
    }
  }
  cover(rings[last].r,true)
  if(ceiling)cover(rings[0].r,false)
  if(radius>1.41||h>12)scour(batch,start,burial,spacing)
}
