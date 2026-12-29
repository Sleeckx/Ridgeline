import {Mesh,BufferGeometry as Geometry,BufferAttribute as Attribute,DoubleSide} from './model-lib.js'
import {MeshStandardNodeMaterial as Material,Fn,position,world,sin,cos,float,vec2,vec3,vec4,
  smooth,texture,dot,unit,mix,uniform} from './shader-lib.js'
import {line,LOOKOUT_END,SPAN,mix as lerp} from '../course.js'
import {DataTexture,LinearFilter} from './model-lib.js'

// Shore distance belongs to the terrain, even when the camera orbits
// the rider. Tabulate the X of a northbound coastline against world Z.
// Two filtered channels encode metres and fractions in a single sample.
function shoreline(){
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
  const columns=[-9100,-4000,-2100,-1350,-920,-678,-480,-365,-283,-235,-207,-185,-170,-159,-150,-142,-136,-131,-127,-123,-120]
  for(let x=-118;x<80;x+=x< -88||x>40?2:.81)columns.push(x)
  columns.push(82,88,96,110,135,180,254,380,690,1300,3400,9100)
  const half=[0]
  for(let j=1;j<=141;j++)half.push(j*.9)
  while(half.at(-1)<8700)half.push(half.at(-1)+.9+(half.at(-1)-126)*.091)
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

export function sea({scene,light,mirrors,assets},waves,{reflections=[0,LOOKOUT_END],crossingSpan=SPAN}={}){
  const mat=new Material({side:DoubleSide})
  const {time,sun,eye}=light
  const roadHalfWidth=line((crossingSpan[0]+crossingSpan[1])/2).w
  const center=uniform(0)
  const shore=shoreline()
  const [spanA,spanB]=crossingSpan.map(s=>line(s).z)
  const depth=point=>{
    const crossing=smooth(spanA-5,spanA+23,point.y).oneMinus().mul(smooth(spanB-23,spanB+5,point.y))
    const local=point.x.sub(shore(point.y))
    const shoal=smooth(-55,-8,local).mul(crossing.oneMinus())
    const near=smooth(136,345,point.y.sub(eye.z).abs()).oneMinus().mul(smooth(112,202,local.abs()).oneMinus())
    // The sea wall blocks the swell under the deck. Decay the crest
    // before lateral displacement could carry it through the concrete.
    // The spray emitter handles water breaking over the outer edge.
    const wall=crossing.mul(smooth(roadHalfWidth-.6,roadHalfWidth+1.35,local.abs()).oneMinus())
    const energy=shoal.mul(-.69).add(1).mul(near).mul(wall.mul(-.74).add(1))
    return {crossing,local,shoal,near,energy}
  }
  // Deep-water gravity-wave dispersion, with directional spreading.
  // Evaluate the derivatives of the same crests for the optical normal.
  function sample(point){
    let h=float(0),gradient=vec2(0),shift=vec2(0)
    for(const [kx,kz,a,phase] of waves){
      const k=Math.hypot(kx,kz),dir=vec2(kx,kz)
      const theta=dot(point,dir).sub(time.mul(Math.sqrt(9.81*k))).add(phase)
      const v=cos(theta).mul(a)
      h=h.add(sin(theta).mul(a))
      gradient=gradient.add(dir.mul(v))
      shift=shift.add(dir.mul(v.mul(.54/k)))
    }
    return {h,gradient,shift}
  }
  mat.positionNode=Fn(()=>{
    const xz=position.xz.add(vec2(0,center))
    const {energy}=depth(xz)
    const {h,shift}=sample(xz)
    const p=xz.add(shift.mul(energy))
    return vec3(p.x,h.mul(energy),p.y)
  })()
  mat.fragmentNode=Fn(()=>{
    const view=unit(eye.sub(world)),p=world.xz
    const {gradient}=sample(p)
    const {near,crossing,local,shoal,energy}=depth(p)
    const drift=time.mul(vec2(.011,.005))
    const noise=texture(assets.ripples,p.mul(.041).sub(drift)).rg.sub(.5)
    const chop=texture(assets.ripples,p.yx.mul(.19).sub(drift.yx.mul(1.7))).gr.sub(.5)
    const slope=gradient.mul(energy).add(noise.mul(.31)).add(chop.mul(.17))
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
    const foamMap=texture(light.weather,p.mul(.076).sub(drift.mul(1.9))).rgb
    const lacy=foamMap.r.add(foamMap.g.mul(.47)).add(noise.x.mul(.66)).add(chop.y.mul(.31))
    const wash=texture(light.weather,p.mul(.27).sub(drift.mul(4.7))).r
    const cap=smooth(.3,.88,world.y.add(lacy.mul(.37)).sub(.22))
    const tidal=crossing.mul(smooth(3,14,local.abs()).oneMinus())
    const bubbles=smooth(.28,.99,wash.add(chop.x.mul(.51)).add(lacy.mul(.25)))
    const white=cap.add(shoal.mul(.18)).add(tidal.mul(.26)).clamp().mul(bubbles.mul(.77).add(.18)).mul(near)
    const water=mix(vec3(.006,.057,.086),vec3(.039,.319,.337),
      world.y.mul(.42).add(shoal.mul(.4)).add(.37).clamp())
    const surface=mix(water.mul(lightLevel),reflected,fresnel).add(sunlit)
    const froth=vec3(.79,.92,.926).mul(lightLevel.mul(.48).add(.36))
    return vec4(light.aerial(mix(surface,froth,white),world),1)
  })()
  const mesh=new Mesh(shelf(),mat)
  mesh.frustumCulled=false
  mesh.name='Continental shelf'
  mesh.receiveShadow=true
  scene.add(mesh)
  return (time,p,camera,quality,frame)=>{
    // Snap only the tessellation grid. The spectrum stays in world space.
    center.value=Math.round(camera.position.z/.9)*.9
    // The sea camera is a genuine scene reflection, including the rider.
    frame.reflectSea=quality!=='Speed'&&!!(p.tour||p.replay||p.s>reflections[0]&&p.s<reflections[1]||Math.abs(p.viewYaw||0)>.32)
    frame.basinVisible=!!frame.reflectSea
  }
}
