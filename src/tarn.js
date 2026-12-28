import * as T from 'three/webgpu'
import {GORGE_Y,falls,streamY,riverWidth,bankXZ,plunge,horsetail,millrace,brook,terraces,terracePool,rapids,larches,racePoint,raceWidth,raceStation} from './wildwater.js'
import {line,random,clamp,smooth,mix,SPAN,RIVER} from './course.js'
import {shoulder} from './shoulders.js'
import {LAKE_Y,cascades,landing,glacier,lakeRim} from './basin.js'
import {silt} from './sediment.js'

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
export function curtain(f,material,portable){
  const sheet=new MeshBuilder(),next=random(128+f.s)
  const long=f===plunge,short=f===brook||f===millrace
  const stairs=f===terraces,split=f===horsetail
  let base=0,from=0,time=0
  // Both adjoining stages sample identical stone lips. The broad swale
  // keeps water on a shelf, the finer term breaks up the impact line.
  const seam=(k,x)=>silt(x*.47+f.s*.12,k*12.7)*.8+silt(x*1.61,k*21.53+6.17)*.28
  const ledge=(k,x)=>k===1||f===millrace?0:seam(k,x)*(stairs?.593:short?.146:.428)
  const lip=(k,x)=>k===1||f===millrace?0:seam(k+.48,x)*(stairs?.817:short?.263:.387)
  for(const [to,depth] of f.steps){
    const length=f.h*(depth-base),life=sqrt(2*length/9.81)
    const stage=f.reach*(to-from),ribbonCount=portable?4:8
    function ribbon(origin,dest,w,endWidth,main=true){
      const seed=next(),wave=next()*6.28,lag=main?.036:next()*.33
      const speed=main?1:.84+next()*.24
      const rows=long?(portable?22:34):short?(portable?6:9):stairs?(portable?7:11):portable?14:22
      const cols=main?max(3,Math.ceil(w*(portable?2.36:3.74))):2
      sheet.grid(cols,rows,(u,t)=>{
        const plume=.39*smooth(.28,.92,t)+.45*smooth(.82,1,t)+.26*(1-smooth(0,.25,t))
        const drift=long?1.7*t*t+.92*sin(7*t)*t:0
        const flare=silt(6.7*seed+t*3.1,origin+14.57)
        const stripe=mix(origin,dest,t)+drift+(.086+.11*t)*flare
        const fan=mix(w,endWidth,t*t)*(1+.114*sin(wave+14*t)+.06*seed*cos(t*27+seed*3))
        const spread=main?fan:fan*(.68+.46*flare)
        const across=stripe+(u-.5)*spread+min(w,.39)*sin(11*t+wave)*t*t*.61
        const ripple=.31*sin(across*4.9+wave+t*7)+.123*cos(across*12.7+t*16)+.09*t*cos(31*t+wave)
        const shelf=mix(ledge(from,across),ledge(to,across),t*t)
        const shift=mix(lip(from,across),lip(to,across),t)
        let drop=f.h*base-.045+(length+min(.14*length,.46))*t*t+shelf
        let travel=f.reach*from-.14+stage*speed*t+ripple*(long?1.73:short?.37:.87)+shift
        if(f===millrace){
          // The overshot wheel receives the lip tangentially. The film
          // sheds from the buckets just below the axle into the race.
          const angle=1.44*min(1,t/.68)
          travel=t<.68?.04+.84*smooth(0,.18,t)+2.96*sin(angle):3.81+(t-.68)*1.32
          drop=.096+3.01*(1-cos(angle))+smooth(.046,.37,t)*.43+max(0,t-.68)*(8.32+8.94*(t-.68))
          travel+=.27*ripple
        }
        const p=lipPoint(f,across,drop,travel)
        const edge=sin(u*PI),fissure=silt(across*2.7+seed,t*4.74+origin)
        const force=main?(long?.78:stairs?.89:short?.71:.91):.29
        const mass=clamp(force+.14*flare+fissure*(main?.18:.24))
        // Keep the same streamline on a strand even as the fan widens.
        // Thin cords shred into droplets sooner than the core.
        const cross=origin+(u-.5)*mix(w,endWidth,.4)
        const tip=main?1:1-smooth(.53+seed*.3,1,t)*.72
        const join=(base===0?1:smooth(-.04,.17,t))*(depth===1?1:1-smooth(.88,1.065,t))
        return sheet.write(p,cross*(short?1.68:1.04)+seed*4.35,time+life*t+lag+fissure*.031,
          clamp(edge*(main?1.62:.69+.36*flare))*tip*join,plume,mass)
      })
    }
    function jet(a,b,w,end,n){
      ribbon(a,b,w,end)
      for(let j=0;j<n;j++){
        const side=(next()-.5)*(stairs?.84:1)
        const cord=(.023+next()*.066)*min(6,w)
        ribbon(a+side*w*1.41,b+side*end*1.65,cord,cord*(1.07+next()*1.46),false)
      }
      if(f===millrace||depth===1&&f.group==='gorge')return
      // Narrow fans of whitewater roll forward over the ledge. Each
      // follows the same lip as the falling water above and below it.
      const turbulence=depth===1?(stairs?.72:.76):stairs?.448:short?.13:.54
      const width=end*(stairs?1.12:1.25)
      const size=portable?3:5
      const cols=max(5,Math.ceil(width*(portable?1.35:2.55)))
      sheet.grid(cols,size,(u,t)=>{
        const across=b+(u-.5)*width*(.83+t*.3)
        const boil=silt(across*2+f.s,t*2+base*17)
        const spread=sin(PI*t),curl=spread*turbulence*(.64+.39*boil)
        const hit=f.h*depth+ledge(to,across)
        const tide=f.reach*to+lip(to,across)+turbulence*(t*3.47-1.1+1.12*boil)
        const p=lipPoint(f,across,hit-curl+turbulence*t*t*.37,tide)
        if(stairs&&depth===1){
          const pool=terracePool(across)
          // A higher pool intercepts the jet before its theoretical end.
          const travel=stage*(1-sqrt(clamp((f.y-f.h*base+.045-pool)/(length+.46))))+.14
          p[0]-=f.nx*travel;p[2]-=f.nz*travel
          p[1]=pool+curl-.11-.17*t*t
        }
        const edge=clamp(sin(PI*u)*1.78)*smooth(0,.27,t)*(1-smooth(.55,1,t))
        const churn=clamp(.65+.37*boil+.24*silt(across*.86+base,t*.73))
        return sheet.write(p,across*1.27,time+life+t*.49+boil*.07,edge,churn,3.4)
      })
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
      const bias=sin(14.5*base),nextBias=sin(14.5*depth)
      jet(-5.87+.62*bias,-5.87+.62*nextBias,3.17+bias,4.66,3)
      jet(.074-bias,.074-nextBias,5.88-.91*bias,7.37,4)
      jet(6.13+.91*bias,6.13+.91*nextBias,2.39+.74*bias,3.93,3)
    }else if(f===millrace)jet(0,0,.98,1.62,4)
    else if(f===brook){
      jet(.65*cos(8*base),.73*sin(9*depth),1.83+base*2,3.37,3)
    }else if(f===glacier){
      if(!base)jet(-.12,.18,2.88,4.52,portable?6:9)
      else{
        jet(-.65,-1.05,2.93,4.38,portable?5:7)
        jet(1.38,2.25,1.14,2.69,portable?3:6)
      }
    }
    time+=life;from=to;base=depth
  }
  if(f===millrace){
    // Travel time speeds up at the break in the bank. Pack the race in
    // the same draw as the wheel. The over-road part is only a thin film.
    const n=portable?34:56,m=portable?6:10
    const duration=x=>(7.92-x)*.47-.43*smooth(3.21,6,-x)
    sheet.grid(m,n,(u,t)=>{
      const x=mix(7.92,-5.95,t),side=2*u-1
      const v=side*(1.32+.11*sin(x*3.7)+.073*cos(x*9.87))
      const p=racePoint(x,v)
      const edge=sin(u*PI),pit=smooth(3.03,5.54,x),lip=smooth(3,4.23,-x)
      const current=.163+.092*silt(x*1.77,side*3.1)
      const churn=max(current,pit*(.75+.25*cos((x-6.57)*2.7)),lip)
      p[1]+=(.006+.026*churn)*sin(5*x+side*2.7)*edge
      p[1]-=(1-edge)**2*(.044+.24*pit+.44*lip)
      const mask=smooth(0,.08,t)*(1-smooth(.938,1,t))
      return sheet.write(p,side*raceWidth(x)*2.4,duration(x),mask*edge,churn,2.4)
    })
  }
  const mesh=sheet.mesh(material)
  mesh.renderOrder=94;mesh.layers.enable(1)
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
    if(!gorge&&abs(s-millrace.s)<9){
      const along=s-raceStation(-5.1),across=d+5.23+along*.48
      const lens=across*across*.47+along*along*.28
      wake=max(wake,.94*(1-smooth(.14,1.94,lens)))
    }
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
