import {Mesh,BufferGeometry as Geometry,BufferAttribute as Attribute,DoubleSide} from './model-lib.js'
import {MeshStandardNodeMaterial as Material,Fn,position,world,sin,cos,float,vec2,vec3,vec4,
  smooth,texture,dot,unit,mix,uniform} from './shader-lib.js'
import {line,LOOKOUT_END,mix as lerp} from '../course.js'
import {route} from '../tracks.js'
import {DataTexture,LinearFilter} from './model-lib.js'

import {shoreField} from './shore-field.js'
import {surfSpray} from './surf-spray.js'

// The crossing needs an additional crest limit under its concrete deck.
function deckAxis(){
  const start=line(-30).z,end=line(LOOKOUT_END).z
  const n=1024,step=(start-end)/(n-1)
  const data=new Uint8Array(4*n)
  const rows=Array.from({length:LOOKOUT_END+31},(_,i)=>line(i-30))
  const xs=rows.map(r=>r.x)
  const origin=Math.min(...xs),range=Math.max(1,Math.max(...xs)-origin)
  for(let i=0,j=0;i<n;i++){
    const z=start-i*step
    while(j<rows.length-2&&rows[j+1].z>z)j++
    const a=rows[j],b=rows[j+1],x=lerp(a.x,b.x,(z-a.z)/(b.z-a.z))
    const v=Math.round((x-origin)*65025/range)
    data[i*4]=Math.floor(v/255)
    data[i*4+1]=v%255
  }
  const map=new DataTexture(data,n,1)
  map.magFilter=map.minFilter=LinearFilter
  map.needsUpdate=true
  return z=>{
    const u=z.sub(start).mul(-1/(n*step)).add(.5/n)
    const pair=texture(map,vec2(u,.5)).level(0)
    return pair.r.add(pair.g.div(255)).mul(range).add(origin)
  }
}

// A multi-resolution ocean mesh. The fine shelf resolves breakers near
// the course, then opens into kilometre-wide swells with a shared edge.
function shelf(){
  const half=[0]
  for(let j=1;j<=140;j++)half.push(j*.9)
  while(half.at(-1)<8700){
    const r=half.at(-1)
    half.push(r+.9+(r-126)*.009+Math.max(0,r-270)*.12)
  }
  const columns=half.slice(1).reverse().map(d=>-d).concat(half)
  const rows=half.slice(1).reverse().concat(half.map(d=>-d))
  const n=columns.length,m=rows.length,vertices=new Float32Array(n*m*3),indices=new Uint32Array(6*(m-1)*(n-1))
  let i=0
  for(const [j,z] of rows.entries()){
    for(const [k,x] of columns.entries()){
      const a=j*n+k
      vertices[3*a]=x;vertices[3*a+2]=z
      if(k&&j){
        indices[i++]=a-n-1;indices[i++]=a-n;indices[i++]=a
        indices[i++]=a;indices[i++]=a-1;indices[i++]=a-n-1
      }
    }
  }
  const geo=new Geometry()
  geo.setAttribute('position',new Attribute(vertices,3))
  geo.setIndex(new Attribute(indices,1))
  return geo
}

export function sea({scene,light,mirrors,assets},waves,{root=scene,reflections=[0,LOOKOUT_END],crossingSpan,level=route?.weather?.sea??0}={}){
  const mat=new Material({side:DoubleSide})
  const {time,sun,eye}=light
  const roadHalfWidth=crossingSpan?line((crossingSpan[0]+crossingSpan[1])/2).w:0
  const center=uniform(vec2(0,0))
  const axis=crossingSpan?deckAxis():null
  const [spanA,spanB]=crossingSpan?crossingSpan.map(s=>line(s).z):[]
  const field=shoreField(root,{level})
  const chart=new DataTexture(field.data,field.width,field.height)
  chart.magFilter=chart.minFilter=LinearFilter
  chart.needsUpdate=true
  // The concrete wall already has its own overtopping jets.
  const spray=surfSpray({scene},waves,{...field,contacts:field.contacts.filter(({z,x})=>
    !crossingSpan||z>spanA||z<spanB||Math.abs(x-line(crossingSpan[0]).x)>roadHalfWidth+1.5)})
  const swell=waves.reduce((a,b)=>a[2]>b[2]?a:b)
  const k=Math.hypot(swell[0],swell[1])
  const incoming=vec2(swell[0]/k,swell[1]/k)
  const contact=point=>{
    const uv=point.sub(vec2(field.x0,field.z0)).div(field.step).add(.5).div(vec2(field.width,field.height))
    const sample=texture(chart,uv).level(0).toVar()
    const d=sample.r.mul(field.radius).toVar()
    // Average over the parcel width to keep neighbouring facets from
    // snapping the swell between unrelated directions at a sharp joint.
    const delta=vec2(1.35/field.width,1.35/field.height)
    const average=texture(chart,uv.add(delta)).level(0).gb.add(texture(chart,uv.sub(delta)).level(0).gb)
      .add(texture(chart,uv.add(delta.mul(vec2(1,-1)))).level(0).gb)
      .add(texture(chart,uv.sub(delta.mul(vec2(1,-1)))).level(0).gb)
    const outward=average.add(sample.gb.mul(2)).div(3).sub(1).toVar()
    const n=outward.div(dot(outward,outward).max(.08).sqrt()).toVar()
    const incidence=dot(incoming,n)
    const steep=smooth(.41,.84,sample.a.mul(2).sub(1).abs()).oneMinus().toVar()
    const impact=incidence.negate().clamp().mul(steep).toVar()
    const lee=incidence.clamp().mul(steep)
    const approach=smooth(.12,10,d).oneMinus().toVar()
    const shore=smooth(.08,3.8,d).oneMinus().toVar()
    let wall=float(0)
    if(crossingSpan){
      const crossing=smooth(spanA-5,spanA+23,point.y).oneMinus().mul(smooth(spanB-23,spanB+5,point.y))
      const local=point.x.sub(axis(point.y))
      wall=crossing.mul(smooth(roadHalfWidth-.6,roadHalfWidth+1.35,local.abs()).oneMinus())
    }
    const deltaEye=point.sub(eye.xz)
    const near=smooth(165*165,325*325,dot(deltaEye,deltaEye)).oneMinus().toVar()
    const energy=near.mul(wall.mul(-.78).add(1))
      .mul(approach.mul(lee.mul(.55).add(steep.oneMinus().mul(.68))).oneMinus()).toVar()
    return {d,n,steep,impact,approach,shore,near,energy}
  }
  // Recover the tangential and reflected components of each gravity wave
  // at the local boundary. The reflected phase equals the incoming phase
  // at the rock. Normal displacement cancels there, parallel motion remains.
  function sample(point,{d,n,energy,shore,impact,steep}){
    let h=float(0),gradient=vec2(0),shift=vec2(0)
    const rebound=shore.mul(steep).mul(.5).toVar()
    for(const [kx,kz,a,phase] of waves){
      const k=Math.hypot(kx,kz),dir=vec2(kx,kz)
      const theta=dot(point,dir).sub(time.mul(Math.sqrt(9.81*k))).add(phase).toVar()
      const kn=dot(dir,n),bounce=theta.sub(kn.mul(2).mul(d))
      const reflected=dir.sub(n.mul(kn.mul(2)))
      const slope=mix(dir.mul(cos(theta)),reflected.mul(cos(bounce)),rebound).mul(a)
      h=h.add(mix(sin(theta),sin(bounce),rebound).mul(a))
      gradient=gradient.add(slope)
      shift=shift.add(slope.mul(.54/k))
    }
    const lift=impact.mul(shore).mul(.47).mul(h.max(0))
    return {h:h.add(lift).mul(energy),gradient:gradient.mul(energy),shift:shift.mul(energy)}
  }
  mat.positionNode=Fn(()=>{
    const xz=position.xz.add(center)
    const boundary=contact(xz)
    const {h,shift}=sample(xz,boundary)
    const p=xz.add(shift)
    return vec3(p.x,h.add(level),p.y)
  })()
  mat.fragmentNode=Fn(()=>{
    const view=unit(eye.sub(world)),p=world.xz
    const boundary=contact(p)
    const {d,n,impact,near,approach,shore,steep}=boundary
    const {gradient}=sample(p,boundary)
    // Project the drift onto the boundary tangent. Blend staggered parcels
    // to advect the textures without stretching them as elapsed time grows.
    const flow=incoming.sub(n.mul(dot(incoming,n).mul(shore)))
    const pulse=time.mul(.34).sub(d.mul(.094))
    const height=world.y.sub(level)
    const age=height.mul(.57).add(.47).clamp()
    const swash=n.mul(sin(pulse.mul(6.283)).mul(.38).mul(approach))
    const cycle=time.mul(.235).fract(),other=cycle.add(.5).fract()
    const blend=cycle.sub(.5).abs().mul(2)
    const waterPath=t=>p.sub(flow.mul(t.sub(.5).mul(3.72))).add(swash)
    const pathA=waterPath(cycle).toVar(),pathB=waterPath(other).toVar()
    const advect=(map,scale)=>mix(texture(map,pathA.mul(scale)),texture(map,pathB.mul(scale)),blend)
    const noise=advect(assets.ripples,.075).rg.sub(.5)
    const chop=advect(assets.ripples,.31).gr.sub(.5)
    const slope=gradient.add(noise.mul(.31)).add(chop.mul(.17))
      .add(n.mul(cos(pulse.mul(6.283)).mul(.14).mul(shore)))
    const normal=unit(vec3(slope.x.negate(),1,slope.y.negate()))
    const facing=dot(view,normal).clamp()
    const ray=normal.mul(facing.mul(2)).sub(view)
    const fresnel=facing.oneMinus().pow(5).mul(.87).add(.049)
    const horizon=mix(vec3(.71,.55,.42),vec3(.11,.245,.35),smooth(.005,.4,ray.y))
    const reflected=mirrors.planar(world,slope.mul(vec2(.047,-.061)),horizon)
    const sunSpec=dot(sun,ray).clamp()
    const spark=sunSpec.pow(470).mul(8).add(sunSpec.pow(46).mul(.67))
    const lightLevel=mix(float(.23),light.daylight,.77)
    const sunlit=vec3(1,.603,.29).mul(spark).mul(lightLevel)
    const foamMap=advect(light.weather,.16).rgb
    const wash=advect(light.weather,.57).r
    const lace=foamMap.r.add(foamMap.g.mul(.47)).add(noise.x.mul(.66)).add(chop.y.mul(.31))
    const cap=smooth(.42,.93,height.add(lace.mul(.37)).sub(.22))
    const cells=advect(assets.ripples,1.04).gb
    const flecks=cells.x.sub(cells.y).mul(1.7)
    const bubbles=smooth(.36,1.05,wash.add(chop.x.mul(.67)).add(lace.mul(.22)).add(flecks))
    const strength=age.mul(.53).add(impact.mul(.44)).add(.17)
    const runup=steep.oneMinus().mul(height.abs()).mul(3.7)
    const edge=d.sub(runup).sub(lace.sub(.68).mul(1.73)).sub(chop.x.mul(.75))
    const lineFoam=smooth(.06,.91,edge).oneMinus().mul(.26)
    const breaking=smooth(.23,1.2,edge.div(strength.mul(3.92).add(.49))).oneMinus()
    // Even at peak compression the foam has fine translucent windows.
    // Backwash carries the previous crest away in broken, thinner tendrils.
    const returning=smooth(.18,.93,sin(pulse.mul(6.283).add(lace.mul(3.1))))
    const churn=breaking.mul(bubbles.mul(.61).add(.26)).mul(strength.mul(.57).add(.38))
      .add(returning.mul(bubbles).mul(approach).mul(.21))
    const white=cap.mul(bubbles).mul(.67).add(lineFoam).add(churn).clamp()
      .mul(wash.mul(.3).add(.69)).mul(near)
    const shoal=approach.mul(.51).add(shore.mul(.49))
    const water=mix(vec3(.006,.057,.086),vec3(.039,.319,.337),
      height.mul(.39).add(shoal.mul(.61)).add(.32).clamp())
    const surface=mix(water.mul(lightLevel),reflected,fresnel).add(sunlit)
    const froth=vec3(.78,.93,.95).mul(lightLevel.mul(.46).add(.33)).mul(lace.mul(.35).add(.69))
    return vec4(light.aerial(mix(surface,froth,white),world),1)
  })()
  const mesh=new Mesh(shelf(),mat)
  mesh.frustumCulled=false
  mesh.name='Continental shelf'
  mesh.receiveShadow=true
  scene.add(mesh)
  return (time,p,camera,quality,frame)=>{
    // Snap only the tessellation grid. The spectrum stays in world space.
    center.value.set(Math.round(camera.position.x/.9)*.9,Math.round(camera.position.z/.9)*.9)
    spray(time,p,camera,quality)
    // The sea camera is a genuine scene reflection, including the rider.
    frame.reflectSea=quality!=='Speed'&&!!(p.tour||p.replay||p.s>reflections[0]&&p.s<reflections[1]||Math.abs(p.viewYaw||0)>.32)
    frame.basinVisible=!!frame.reflectSea
  }
}
