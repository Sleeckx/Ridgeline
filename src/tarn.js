import * as T from 'three/webgpu'
import {GORGE_Y,falls,streamY,riverWidth,bankXZ,plunge,horsetail,millrace,brook,terraces,rapids,larches} from './wildwater.js'
import {line,random,clamp,smooth,mix,SPAN,RIVER} from './course.js'
import {shoulder} from './shoulders.js'
import {LAKE_Y,cascades,landing,glacier,lakeRim} from './basin.js'

const {sin,cos,abs,min,max,sqrt,PI}=Math
class MeshBuilder{
  constructor(){this.xyz=[];this.st=[];this.data=[];this.ix=[]}
  write(point,u,v,r,g,b){
    this.xyz.push(...point);this.st.push(u,v);this.data.push(r,g,b)
    return this.xyz.length/3-1
  }
  grid(w,h,create,flip=false){
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const k=create(i/w,j/h)
      if(i&&j){
        const a=k-w-2,b=k-w-1,d=k-1
        if(flip)this.ix.push(a,k,b,a,d,k)
        else this.ix.push(a,b,k,a,k,d)
      }
    }
  }
  mesh(material){
    const g=new T.BufferGeometry()
    for(const [name,array,size] of [['position',this.xyz,3],['uv',this.st,2],['color',this.data,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,size))
    g.setIndex(this.ix);g.computeVertexNormals();g.computeBoundingSphere()
    return new T.Mesh(g,material)
  }
}

export function waterPlane(material,portable){
  const lake=new MeshBuilder(),[a,,b]=landing(1,0,3)
  lake.grid(portable?42:77,portable?65:104,(i,j)=>{
    const s=1158+j*246
    const start=lakeRim(s)
    const d=mix(start,238,i*(.34+.66*i))
    const [x,y,z]=shoulder(line(s),-d)
    const shade=(1-smooth(4.5,9,abs(x-a)))*(1-smooth(6,11,abs(z-b)))
    return lake.write([x,LAKE_Y,z],x*.054,z*.054,clamp((LAKE_Y-y)/7,0,1.25),shade,0)
  },true)
  const lakeMesh=lake.mesh(material)
  lakeMesh.geometry.userData.columns=portable?43:78
  lakeMesh.renderOrder=90
  return lakeMesh
}
// Positive advance is outwards from the cliff face. Width is along its rim.
export function lipPoint(f,u,drop,advance){
  return [f.x+advance*f.nx+u*f.nz,f.y-drop,f.z+advance*f.nz-u*f.nx]
}
// Build the water as one indexed mesh per site. The UV clock measures
// seconds in free fall. It continues across successive lips and braids.
function curtain(f,material,portable){
  const sheet=new MeshBuilder(),next=random(128+f.s)
  const long=f===plunge,short=f===brook||f===millrace
  const stairs=f===terraces,split=f===horsetail
  let base=0,from=0,time=0
  for(const [to,depth] of f.steps){
    const length=f.h*(depth-base),life=sqrt(2*length/9.81)
    const stage=f.reach*(to-from),ribbonCount=portable?4:8
    function ribbon(origin,dest,w,endWidth,main=true){
      const seed=next(),wave=next()*6.28,lag=main?.036:next()*.33
      const speed=main?1:.84+next()*.26
      const rows=long?(portable?22:34):short?(portable?6:9):stairs?(portable?7:11):portable?14:22
      const cols=main?max(3,Math.ceil(w*(portable?2.36:3.74))):2
      sheet.grid(cols,rows,(u,t)=>{
        const plume=smooth(.55,1,t)
        const drift=long?1.7*t*t+.92*sin(7*t)*t:0
        const stripe=mix(origin,dest,t)+drift
        const fan=mix(w,endWidth,t*t)*(1+.114*sin(wave+14*t)+.06*seed*cos(t*27+seed*3))
        const across=stripe+(u-.5)*fan+min(w,.39)*sin(11*t+wave)*t*t*.61
        const ripple=.31*sin(across*4.9+wave+t*7)+.123*cos(across*12.7+t*16)+.09*t*cos(31*t+wave)
        let drop=f.h*base-.045+(length+min(.097*length,.41))*t*t
        let travel=f.reach*from-.14+stage*speed*t+ripple*(long?1.73:short?.37:.87)
        if(f===millrace){
          // The overshot wheel receives the lip tangentially. The film
          // sheds from the buckets just below the axle into the race.
          const angle=1.44*min(1,t/.68)
          travel=t<.68?.04+.84*smooth(0,.18,t)+2.96*sin(angle):3.81+(t-.68)*1.32
          drop=.096+3.01*(1-cos(angle))+smooth(.046,.37,t)*.43+max(0,t-.68)*(8.32+8.94*(t-.68))
          travel+=.27*ripple
        }
        const p=lipPoint(f,across,drop,travel)
        const edge=sin(u*PI)
        const white=main?(long?.77:stairs?.96:short?.63:.9):.52
        return sheet.write(p,across*(short?1.6:.83)+seed,time+life*t+lag,
          clamp(edge*(main?1.31:.68)),plume,white)
      })
    }
    function jet(a,b,w,end,n){
      ribbon(a,b,w,end)
      for(let j=0;j<n;j++){
        const side=next()-.5
        const cord=(.031+next()*.094)*min(6,w)
        ribbon(a+side*w*1.41,b+side*end*1.65,cord,cord*(1.07+next()*1.46),false)
      }
    }
    if(long){
      // A single wind-sheared drop. The isolated side ribbon separates
      // at the brink then disintegrates into spray above the plunge pool.
      jet(-2.04,-2.61,7.63,9.12,ribbonCount+2)
      jet(4.26,5.51,1.78,1.16,4)
    }else if(split){
      if(!base)jet(0,.12,3.8,5.46,ribbonCount)
      else{
        jet(-1.36,-4.58,2.56,4.11,ribbonCount)
        jet(1.47,3.61,1.48,2.79,ribbonCount)
      }
    }else if(stairs){
      const bias=sin(14.5*base)
      jet(-5.71+.77*bias,-6.8+.65*bias,3.17+bias,5.38,3)
      jet(.074-bias,1.35*bias,5.88-.91*bias,8.14,4)
      jet(6.11+.71*bias,6.6+bias,2.39+.74*bias,4.13,3)
    }else if(f===millrace)jet(0,0,.98,1.62,4)
    else if(f===brook){
      jet(.65*cos(8*base),.73*sin(9*depth),1.83+base*2,3.37,3)
    }else if(f===glacier){
      jet(0,0,base?3.66:2.55,base?6.31:4.23,portable?8:13)
    }
    time+=life;from=to;base=depth
  }
  const mesh=sheet.mesh(material)
  mesh.renderOrder=84;mesh.layers.enable(1)
  return mesh
}
export function createTarn(scene,materials,portable){
  const meshes=[waterPlane(materials.lake,portable)]
  for(const f of cascades)meshes.push(curtain(f,materials.spill,portable))
  for(const m of meshes){m.visible=false;m.userData.watercourse=true;scene.add(m)}
  const frustum=new T.Frustum(),vp=new T.Matrix4()
  return (s,camera)=>{
    const show=s>740&&s<1580
    if(show)frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem)
    let drawn=false
    for(const m of meshes){
      m.visible=show&&frustum.intersectsSphere(m.geometry.boundingSphere)
      drawn||=m.visible
    }
    return drawn
  }
}

// The offline current survey rasterizes this same surface. The channel
// profile supplies a broad swell and steeper standing waves in fast water.
export function flowSurface(material,portable,start,finish,gorge){
  const water=new MeshBuilder()
  const rows=Math.ceil((finish-start)/(portable?(gorge?2:1.25):1))
  const across=gorge?(portable?18:32):(portable?24:36)
  water.grid(across,rows,(i,j)=>{
    const s=mix(start,finish,j),r=line(s),width=riverWidth(s)
    // Tuck just the final few columns under the outer bank. Preserve
    // ripple samples in the main channel and the roadside shallows.
    const d=gorge?mix(-77,48,i):mix(-r.w-.24,-width-2,i)-1.4*smooth(.87,1,i)
    const [x,z]=bankXZ(r,d),h=gorge?GORGE_Y:streamY(s)
    const depth=gorge?clamp((h-shoulder(r,d)[1])*.29,0,1.08):0
    const rapid=gorge?0:rapids(s)
    const riffle=gorge?0:streamY(s-1)-h
    const breaker=smooth(.14,.41,riffle)*(.25+.75*rapid)
    let wake=breaker*.27
    for(const f of falls){
      if(abs(s-f.s)>24)continue
      const dx=x-f.x-f.nx*f.reach,dz=z-f.z-f.nz*f.reach
      wake=max(wake,1-smooth(1.7,f.width*1.52,sqrt(dx*dx+dz*dz)))
    }
    const crest=gorge?0:(.013+rapid*.029+breaker*.081+wake*.051)*sin(s*1.65+1.12*sin(d*.91)+.41*d)*cos(.45*s+d*.72)
    return water.write([x,h+crest,z],d*.125,s*.108,depth,wake,gorge?1.5:3.5-larches(s)+rapid)
  },!gorge)
  const mesh=water.mesh(material);mesh.renderOrder=90
  mesh.geometry.userData.columns=across+1
  mesh.geometry.boundingSphere.radius+=.21
  return mesh
}
export function createWildWater(scene,materials,portable){
  const rows=[]
  function add(mesh,start,stop){
    mesh.visible=false
    mesh.userData.watercourse=true
    rows.push({mesh,start,stop})
    scene.add(mesh)
  }
  add(flowSurface(materials.lake,portable,...SPAN,true),330,728)
  for(let start=RIVER[0]-8;start<RIVER[1]+8;start+=80){
    const end=min(start+80,RIVER[1]+8)
    add(flowSurface(materials.river||materials.lake,portable,start,end,false),start-186,end+32)
  }
  for(const f of falls)add(curtain(f,materials.spill,portable),f.s-235,f.s+57)
  const vp=new T.Matrix4(),frustum=new T.Frustum()
  return (s,camera,pan=false)=>{
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem)
    let visible=0
    for(const {mesh,start,stop} of rows){
      mesh.visible=s>=start&&s<=stop+(pan?154:0)&&frustum.intersectsSphere(mesh.geometry.boundingSphere)
      if(mesh.visible)visible++
    }
    return visible
  }
}
