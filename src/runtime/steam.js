import {random,smooth as ease} from '../course.js'
import {windX,windZ} from '../wind.js'
import {DataTexture,RepeatWrapping,LinearFilter,Matrix4} from './model-lib.js'
import {Loop,buffer,eb as If,rb as length,mb as fract,tb as max,sb as min} from './landscape.js'
import {uniform,texture,vec2,vec3,vec4,dot,sin,float,mix,smooth} from './shader-lib.js'

// Two adjacent Z slices in RG. Filtering takes care of X/Y, with one
// interpolation left for continuous 3D noise along the third axis.
function turbulence(){
  const n=256,bytes=new Uint8Array(n*n*4),rand=random(0x235af3)
  for(let i=0;i<bytes.length;i+=4)bytes[i]=rand()*256
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    bytes[4*(z*n+x)+1]=bytes[4*(((z+17)%n)*n+(x+37)%n)]
  }
  const map=new DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=RepeatWrapping
  map.minFilter=map.magFilter=LinearFilter
  map.needsUpdate=true
  const hash=texture(map)
  function sample(point){
    const p=point.toVar(),i=p.floor(),f=fract(p).toVar()
    const u=f.mul(f).mul(f.mul(-2).add(3)).toVar()
    const uv=i.xy.add(i.z.mul(vec2(37,17))).add(u.xy).add(.5).div(n)
    const pair=hash.sample(uv).level(0).rg
    return mix(pair.x,pair.y,u.z).sub(.5)
  }
  return {sample,dispose:()=>map.dispose()}
}

// Build once from the same waterline and boiling cells as the 3D pool.
// R carries evaporating surface area, G the extra flux from rising bubbles.
export function steamBed(vents,n=96){
  const bytes=new Uint8Array(n*n*4*vents.length)
  for(const [index,{radii,aspect,cells}] of vents.entries()){
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=(i+.5)*2/n-1,z=(j+.5)*2/n-1
      const angle=Math.atan2(z,x/aspect)/(2*Math.PI)
      const u=(angle-Math.floor(angle))*radii.length,k=Math.floor(u)
      const rim=radii[k]+(u-k)*(radii[(k+1)%radii.length]-radii[k])
      const wet=1-ease(.84,1,Math.hypot(x/aspect,z)/rim)
      let heat=0
      for(const [cx,cz,r] of cells)heat+=Math.exp(-((x-cx)**2+(z-cz)**2)/(r*r))
      const q=4*((index*n+j)*n+i)
      bytes[q]=255*wet
      bytes[q+1]=255*wet*Math.min(1,heat)
    }
  }
  const map=new DataTexture(bytes,n,n*vents.length)
  map.minFilter=map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}

// Pack near-to-far camera-relative coordinates so the same volumes work
// from the bike, the replay drone and a free camera, including inside mist.
export function steamSources(vents,eye,data){
  const visible=[]
  for(const [id,vent] of vents.entries()){
    const distance=vent.origin.distanceTo(eye)
    if(distance<185)visible.push({distance,vent,id})
  }
  visible.sort((a,b)=>a.distance-b.distance)
  for(let i=0;i<visible.length;i++){
    const {origin:p}=visible[i].vent
    data.set([p.x-eye.x,p.y-eye.y,p.z-eye.z,visible[i].id],4*i)
  }
  return visible.length
}

export function steamVolume(vents){
  const bed=steamBed(vents),flux=texture(bed)
  const noise=turbulence(),data=new Float32Array(vents.length*4)
  const sources=buffer(data,'vec4',vents.length),count=uniform(0,'int')
  const view=uniform(new Matrix4()),time=uniform(0),gust=uniform(0)
  const wind=vec2(windX,windZ),side=vec2(-windZ,windX)
  function update(camera,frame){
    count.value=steamSources(vents,camera.position,data)
    view.value.copy(camera.matrixWorld)
    time.value=frame.time
    gust.value=frame.wind[0]
  }
  function shade(ray,depth,jitter,sun,shadowAt){
    const dir=view.mul(vec4(ray,0)).xyz.toVar()
    const transmitted=float(1).toVar(),light=vec3(0).toVar()
    const toSun=view.mul(vec4(sun,0)).xz.toVar()
    const front=dot(ray,sun).clamp().pow(5).mul(.57).add(.69)
    Loop({start:0,end:count,name:'vent'},({vent})=>{
      const source=sources.element(vent).toVar()
      const origin=source.xyz.negate()
      // Intersect a sheared ellipsoid around the rising column. March
      // only the part of its chord in front of actual scene geometry.
      const unit=p=>vec3(p.xz.sub(wind.mul(p.y.mul(.69))).div(3.84),p.y.div(4.96))
      const q=unit(origin).sub(vec3(0,0,.922)).toVar(),v=unit(dir).toVar()
      const a=dot(v,v),b=dot(q,v),det=b.mul(b).sub(a.mul(dot(q,q).sub(1)))
      const delta=max(0,det).sqrt()
      const start=max(0,b.negate().sub(delta).div(a)).toVar()
      const stop=min(depth,b.negate().add(delta).div(a)).toVar()
      If(stop.greaterThan(start),()=>{
        const steps=36
        const ds=stop.sub(start).div(steps).toVar()
        const distance=start.add(ds.mul(jitter)).toVar()
        const phase=source.w.mul(1.7)
        const attenuation=smooth(115,185,length(source.xyz)).oneMinus()
        const surge=sin(time.mul(2.4).add(phase)).mul(.18).add(1)
        Loop({start:0,end:steps,name:'layer'},()=>{
          const p=origin.add(dir.mul(distance)).toVar(),h=p.y.max(0)
          const age=h.mul(.47).add(h.mul(h).mul(.025))
          const clock=time.sub(age).toVar()
          const drift=h.mul(.13).add(h.mul(h).mul(gust.mul(.009).add(.087)))
          const spiral=clock.mul(1.86).add(phase)
          const lateral=sin(spiral).mul(.12).add(sin(spiral.mul(2.3)).mul(.044)).mul(h)
          const radial=p.xz.sub(wind.mul(drift)).sub(side.mul(lateral)).toVar()
          const radius=h.mul(.166).add(h.mul(h).mul(.012)).add(.635).mul(surge).toVar()
          const scale=radius.mul(.39).add(.28)
          const parcel=vec3(radial.div(scale),clock.mul(-1.73).add(phase)).toVar()
          const eddy=noise.sample(parcel).toVar()
          const curl=noise.sample(parcel.zxy.mul(2.27).add(eddy.mul(.8))).toVar()
          const detail=noise.sample(parcel.yzx.mul(5.58).sub(curl.mul(.8)))
          const billow=eddy.mul(1.51).add(curl.mul(.83)).add(detail.mul(.45)).toVar()
          const wisps=smooth(-.51,.49,billow).toVar()
          // Advect back to the pool. Independent streams rise from the
          // bubble clusters, spreading into a single turbulent plume.
          const merge=smooth(.12,2.38,h)
          const warped=radial.add(vec2(eddy,curl).mul(h.mul(.37))).div(h.mul(.15).add(1))
          const local=warped.mul(.5).add(.5).clamp(.008,.992)
          const uv=vec2(local.x,local.y.add(source.w).div(vents.length))
          const heat=flux.sample(uv).level(0).rg.toVar()
          const bubbling=sin(clock.mul(4.53).add(radial.x.mul(7)).add(radial.y.mul(14)))
          const sheet=heat.r.mul(.56).add(heat.g.mul(bubbling.mul(.42).add(1.21)))
          const profile=length(radial).div(radius).sub(billow)
          const plume=smooth(.04,1.23,profile).oneMinus()
          const shape=mix(sheet,plume,merge).mul(smooth(-.004,.054,p.y)).toVar()
          const falloff=smooth(1.4,8.8,h).oneMinus().mul(attenuation)
          const mass=shape.mul(wisps.mul(1.02).add(.32)).mul(falloff)
          const opacity=mass.mul(ds).mul(-.83).div(radius.mul(.86).add(.15)).exp().oneMinus().toVar()
          // The outer curls catch the low sun while light reaching the
          // interior travels through a longer column of condensed water.
          const sunward=dot(radial,toSun).div(radius).mul(-.33)
          const shielding=shape.mul(.57).add(wisps.mul(.29)).add(sunward).max(0)
          const sunlit=shadowAt(distance).mul(front).mul(shielding.negate().exp())
          const scatter=vec3(.22,.297,.42).add(vec3(1,.764,.54).mul(sunlit))
          light.addAssign(scatter.mul(transmitted).mul(opacity))
          transmitted.mulAssign(opacity.oneMinus())
          distance.addAssign(ds)
        })
      })
    })
    return vec4(light,transmitted.oneMinus())
  }
  return {update,shade,dispose(){noise.dispose();bed.dispose()}}
}
