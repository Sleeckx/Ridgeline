import * as T from 'three/webgpu'
import {Fn,If,attribute,uv,positionWorld,positionGeometry,output,vec2,vec4,texture,smoothstep,length,atan} from 'three/tsl'
import {Fabrication,part,posePart} from './machine.js'
import {smooth} from './course.js'
import {gondola,stationRow} from './ropeway.js'
import {flyby} from './flight-path.js'
import {axle,millRow} from './riverside.js'

const {sin,cos,PI,abs}=Math
const black=0x17202b,dark=0x283641,steel=0x8c949e,glass=0x23516a
const fire=0xff4b0d,snow=0xf5ebd6,yellow=0xffb521
const tau=2*PI
// Axes in the hangar are metres. The nose points down local -Z.
function helicopter(){
  const m=new Fabrication()
  m.shell([[0,.18,-2.62,.26,.25],[0,.14,-2.32,.81,.62],
    [0,.08,-1.69,1.04,.91],[0,.08,-.62,1.12,1.08],[0,.11,.73,1.09,1.03],
    [0,.23,1.37,.91,.84],[0,.36,2.1,.64,.59],[0,.44,2.47,.38,.38]],fire,.28,.16,true,16)
  m.shell([[0,-.17,-2.57,.32,.13],[0,-.34,-2.34,.73,.27],
    [0,-.57,-1.53,.89,.34],[0,-.64,.74,.91,.36],[0,-.24,2.06,.63,.24]],black,.39,.19,true)
  // Split windshield, corner posts, sliding doors and a rescue stripe.
  m.shell([[0,.31,-2.72,.31,.215],[0,.38,-2.51,.74,.42],[0,.51,-1.82,1.033,.61],
    [0,.58,-1.02,1.104,.61],[0,.6,-.6,1.097,.58]],glass,.084,.66,true,16)
  m.rod([0,.13,-2.75],[0,1.14,-1.77],.046,black,.05)
  m.rod([0,1.14,-1.77],[0,1.21,-.57],.06,black)
  m.box([0,1.14,.11],[1.49,.42,2.52],snow,[.04,0,0],.37,.18)
  m.rod([0,.56,1.53],[0,1.1,7.36],.49,fire,.152,.39,.16,12)
  m.rod([0,1.02,6.53],[0,1.068,7.11],.199,snow,.168)
  m.box([0,1.5,7.1],[.176,2.71,.72],fire,[.31,0,0])
  m.box([0,2.61,7.47],[.19,.47,.74],black,[.31,0,0])
  m.box([0,.92,5.71],[3.16,.101,.57],snow)
  m.rod([-.16,1.29,7.04],[.38,1.29,7.04],.148,steel)
  m.rod([0,1.31,0],[0,1.98,0],.122,steel)
  m.rod([0,1.48,0],[0,1.74,0],.37,black,.242)
  m.rod([0,1.834,0],[0,2.08,0],.29,fire,.19)
  for(const side of [-1,1]){
    const x=side*1.082
    m.box([x,.06,.02],[.14,1.42,2.18],fire,[0,0,side*.037],.31,.1)
    m.box([x*1.017,.424,.04],[.167,.749,2.04],black)
    m.box([x*1.025,.42,.04],[.176,.65,1.94],glass,[0,0,0],.078,.62)
    m.box([x*1.03,.403,-.39],[.181,.791,.083],black)
    m.box([x*1.018,-.133,.147],[.107,.162,2.37],snow)
    for(const z of [-1.17,.95]){
      m.rod([side*.66,-.55,z],[side*1.19,-1.48,z+.13],.063,black,.082)
    }
    m.rod([side*1.19,-1.48,-1.84],[side*1.19,-1.48,1.96],.082,black)
    m.rod([side*1.19,-1.48,-1.84],[side*1.19,-1.27,-2.29],.082,steel,.045)
    m.rod([side*.57,1.22,-.65],[side*.57,1.24,1.64],.32,fire,.30,.23,.11,10)
    m.rod([side*.57,1.24,1.63],[side*.57,1.34,2.08],.23,black,.18)
    m.box([side*1.54,.99,5.7],[.134,.25,.64],fire)
    m.rod([side*.975,.042,-1.87],[side*1.074,.96,-.73],.053,black)
    m.box([side*1.17,-.35,-.84],[.091,.055,.23],steel)
    m.box([side*1.09,-.46,1.04],[.168,.29,.45],side>0?0x50ffdf:0xfa1422)
  }
  m.rod([0,-.31,-2.31],[0,-.52,-2.62],.216,black)
  m.rod([0,-.52,-2.62],[0,-.55,-2.67],.161,0xfffcde)
  return m.build()
}
function rotor(small){
  const m=new Fabrication(),n=small?4:3,r=small?1.06:5.63
  for(let i=0;i<n;i++){
    const a=tau*i/n
    const blade=(lo,hi,width,color)=>{
      const d=(lo+hi)*.5*r
      m.box([d*cos(a),0,d*sin(a)],[(hi-lo)*r,small?.038:.065,width],color,[0,-a,0],.46,.29)
    }
    blade(.016,.14,small?.09:.14,steel)
    blade(.14,.91,small?.14:.268,black)
    blade(.91,1,small?.14:.268,yellow)
  }
  return m.build()
}
const colors=[
  [0xff4612,0xf5d58c,0x263645,0xff7910],
  [0x07788a,0xffffda,0x0d3344,0x1de1bb],
  [0xf8a319,0xffefbf,0x96183b,0xe83920]
]
function balloon(variant,portable){
  const m=new Fabrication()
  const profile=[[0,1.32],[2,2.56],[5,4.87],[8,7.32],[11,8.85],[14,9.3],[16.4,8.91],[18.7,7.74],[20.6,5.92],[22.1,3.54],[22.7,0]]
  // Fabric colour changes at a band, the surface normal runs through it.
  const slopes=profile.map((p,i)=>{
    const [y0,r0]=profile[i-1]||p,[y1,r1]=profile[i+1]||p
    return (r0-r1)/(y1-y0)
  })
  const fabric=colors[variant]
  const panels=16,strips=portable?2:4
  // The recessed seams between gores catch alternating lines of skylight.
  for(let j=1;j<profile.length;j++){
    const [y0,r0]=profile[j-1],[y1,r1]=profile[j]
    for(let i=0;i<panels;i++){
      const ring=j===1||j===10?2:j===2||j===8?1:j===3||j===7?(i%2?0:1):i%4===0?3:0
      const tint=new T.Color(fabric[ring])
      const start=m.xyz.length/3
      for(let k=0;k<=strips;k++){
        const f=k/strips,a=(i+f)*tau/panels
        const rise=sin(f*PI),h=a-.127*cos(f*PI)
        for(const [y,r,slope] of [[y0,r0,slopes[j-1]],[y1,r1,slopes[j]]]){
          const normal=new T.Vector3(cos(h),slope,sin(h)).normalize()
          const radius=r*(.987+.022*rise)
          const light=(.71+.32*rise)*(.56+.44*smooth(0,15,y))
          m.xyz.push(radius*cos(a),y,radius*sin(a))
          m.normal.push(...normal.toArray())
          m.color.push(tint.r*light,tint.g*light,tint.b*light)
          m.st.push(.75,.018)
        }
        const b=start+2*k
        if(k)m.indices.push(b-2,b-1,b,b,b-1,b+1)
      }
    }
  }
  m.box([0,-3.15,0],[1.95,1.34,1.72],0x7d4923)
  m.box([0,-2.55,0],[2.07,.2,1.86],black)
  m.rod([0,-1.63,0],[0,-.75,0],.21,yellow,.04,.55,.06,6)
  for(const x of [-1,1])for(const z of [-1,1])
    m.rod([x*.84,-2.64,z*.76],[x*.98,.22,z*.98],.049,black,.044,.4,.12,4)
  return m.build()
}
function cabinShell(color){
  const m=new Fabrication()
  const band=(lo,hi,x,z,paint,rough,metal)=>m.shell([
    [0,lo,0,x,z],[0,hi,0,x,z]],paint,rough,metal,false,16,.39)
  // Swept radius corners, smoked glazing and folded lower panels.
  m.shell([[0,-5.34,0,.1,.1],[0,-5.32,0,1.47,1.04],[0,-5.08,0,1.78,1.21],
    [0,-4.59,0,1.91,1.32],[0,-4.12,0,1.95,1.32]],color,.29,.12,false,16,.4)
  band(-4.14,-2.62,1.94,1.302,0x1d3b51,.087,.56)
  band(-3.01,-2.72,1.95,1.307,0x4c7884,.13,.61)
  band(-4.34,-4.21,1.972,1.356,snow,.36,.15)
  band(-4.16,-4.05,1.97,1.34,dark,.24,.68)
  band(-2.78,-2.5,1.984,1.344,color,.32,.16)
  m.box([0,-2.47,0],[3.57,.14,2.38],snow,[0,0,0],.47,.18)
  m.box([0,-5.33,0],[2.67,.17,1.69],black)
  for(const k of [-1,1]){
    const a=1.31*k
    for(const x of [-1.46,-.57,.57,1.46])
      m.box([x,-3.39,a],[.084,1.55,.088],black)
    m.box([0,-3.88,a],[3.13,.061,.099],steel)
    m.box([0,-4.09,a],[.065,2.32,.1],black)
    for(const x of [-1.56,-1.27,-.98])
      m.box([x,-4.65,a],[.116,.41,.071],snow,[0,0,-.4])
    m.box([1.943*k,-3.35,0],[.072,1.44,.084],black)
    for(const z of [-.87,.87]){
      m.box([1.87*k,-3.46,z],[.09,1.6,.089],dark)
      m.rod([1.28*k,-2.42,z],[.25*k,-1.77,z*.31],.084,steel)
    }
    m.box([.62*k,-.11,0],[.27,.41,.35],dark)
  }
  m.rod([0,-1.96,0],[0,-.12,0],.136,steel)
  m.box([0,-.21,0],[1.81,.22,.35],black)
  m.box([0,-1.84,0],[.99,.23,.74],black)
  return m.build()
}
// Reuse the moving prop material and transform buffer for the overshot
// wheel. One transform turns the rims, spokes and buckets together.
export function waterwheel(portable){
  const m=new Fabrication(),oak=0x694e37,tar=0x392d25,band=0x414951,edge=0x8c7151
  const n=24,r=2.86,step=tau/n
  for(const z of [-.857,.857]){
    const p=(a,r)=>[r*cos(a),r*sin(a),z]
    for(let i=0;i<n;i++){
      const a=i*step
      m.box(p(a,r-.27),[.39,.705,.235],i%2?oak:0x5e4936,[0,0,a],.73,2)
      m.box(p(a,r-.019),[.117,.765,.258],band,[0,0,a],.34,.66)
      if(i%3===0){
        m.box(p(a,1.533),[2.46,.21,.24],edge,[0,0,a],.81,2)
        if(!portable)m.box(p(a,1.99),[.134,.256,.265],band,[0,0,a],.34,.73)
        if(!portable)m.rod(p(a,2.56),[2.56*cos(a),2.56*sin(a),z*1.25],.087,band,.081,.53,.52,6)
      }
      if(!portable&&i%3!==0)m.box([2.62*cos(a),2.62*sin(a),z*1.144],[.104,.104,.049],band,[0,0,a],.37,.68)
    }
    m.rod([0,0,z*.67],[0,0,z*1.26],.61,tar,.51,.71,.23,12)
  }
  for(let i=0;i<n;i++){
    const a=step*i
    m.box([r*cos(a),r*sin(a),0],[.57,.108,1.76],i%3===0?edge:oak,[0,0,a+.31],.54,2)
    m.box([(r-.29)*cos(a),(r-.29)*sin(a),0],[.108,.73,1.69],tar,[0,0,a],.51,2)
  }
  return m.build()
}
function flightMaterial(a,portable,timber){
  if(portable)return {name:'airframe'}
  const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide})
  mat.name='airframe'
  const color=attribute('color','vec3')
  // Mark the paddles in the spare range of the metalness attribute.
  // Grain follows the rotating wood. Wet darkening stays at the wheel pit.
  const wood=smoothstep(1.2,1.8,uv().y)
  const soak=smoothstep(axle[1]-.59,axle[1]+1.11,positionWorld.y).oneMinus().mul(wood)
  mat.colorNode=Fn(()=>{
    const albedo=color.toVar()
    If(wood.greaterThan(.5),()=>{
      const local=positionGeometry
      const radius=length(local.xy)
      const grainUV=vec2(atan(local.y,local.x).mul(1.91).add(local.z.mul(.37)),
        radius.mul(.386).add(local.z.mul(.13)))
      const grain=texture(timber,grainUV).level(length(a.eye.sub(positionWorld)).mul(.062).add(1.63)).rgb
      // Recesses behind the rim and the inner ends of the spokes see
      // less sky. Keep this attenuation attached to the rotating mesh.
      const sky=smoothstep(.71,.95,local.z.abs()).mul(.36).add(.64)
        .mul(smoothstep(.38,1.24,radius).mul(.5).add(.5))
      albedo.mulAssign(grain.mul(1.98).add(.18).mul(soak.mul(-.6).add(1)).mul(sky))
    })
    return albedo
  })()
  mat.roughnessNode=uv().x.sub(soak.mul(.277))
  mat.metalnessNode=uv().y.sub(wood.mul(2))
  mat.emissiveNode=color.mul(wood.mul(-.14).add(.17))
  mat.outputNode=Fn(()=>vec4(a.aerial(output.rgb.mul(a.cloudLight(positionWorld).toVarying('vFlyingLight')),positionWorld),1))()
  return mat
}
export function aircraft(scene,a,portable,timber){
  const mat=flightMaterial(a,portable,timber)
  const group=new T.Group()
  group.userData.aviation=true
  const add=geometry=>{
    const mesh=part(group,geometry,mat)
    mesh.layers.enable(1)
    return mesh
  }
  const cabin=add(helicopter()),main=add(rotor(false)),tail=add(rotor(true))
  const balloons=colors.map((_,i)=>add(balloon(i,portable)))
  const gondolas=[add(cabinShell(0xf53c0c)),add(cabinShell(0xffa30e))]
  const wheel=add(waterwheel(portable))
  const moorings=[[-17.5,6.7,-106],[38,16,-154],[-67,43,-210]]
  const local=new T.Matrix4(),body=new T.Matrix4(),tr=new T.Matrix4(),turn=new T.Euler()
  const view=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere()
  scene.add(group)
  function update(camera,frame){
    const t=frame.time,s=frame.station
    for(const child of group.children)child.visible=false
    group.visible=s<220||s>=385&&s<632||s>=1776&&s<2144
    if(!group.visible)return
    view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem)
    if(s>=1930){
      bounds.center.fromArray(axle);bounds.radius=3.38
      if(view.intersectsSphere(bounds)){
        // A paddle enters the race every 0.8 s, matching the timber loop.
        local.makeRotationFromEuler(turn.set(0,-millRow.a,t*tau/(.8*24),'YXZ')).setPosition(...axle)
        posePart(wheel,local)
      }
      if(s>=2080)return
    }
    if(s>=1776){
      for(let i=0;i<2;i++){
        const {position,swing}=gondola(t,i*2-1,s,frame.cameraView==='tour')
        bounds.center.fromArray(position);bounds.center.y-=2.73;bounds.radius=3.81
        if(!view.intersectsSphere(bounds))continue
        local.makeRotationFromEuler(turn.set(.009*cos(t*.81+i),-stationRow.a,swing,'YXZ'))
        posePart(gondolas[i],local.setPosition(...position))
        frame.cabins=(frame.cabins||0)+1
      }
      return
    }
    if(s<220){
      for(const [i,[x,y,z]] of moorings.entries()){
        const phase=t*.17+i*1.63
        const u=x+3.46*sin(phase),h=y+1.79*cos(phase*.56),v=z+.94*sin(phase*.78)
        bounds.center.set(u,h+9,v);bounds.radius=15
        if(!view.intersectsSphere(bounds))continue
        local.makeRotationFromEuler(turn.set(.015*sin(phase),phase*.21,.022*cos(phase)))
        posePart(balloons[i],local.setPosition(u,h,v))
      }
      return
    }
    const p=flyby(s,t)
    bounds.center.set(p.x,p.y,p.z);bounds.radius=8.1
    if(!view.intersectsSphere(bounds))return
    frame.flyby=[p.x,p.y,p.z]
    body.makeRotationFromEuler(turn.set(-.087,-p.heading,p.bank,'YXZ')).setPosition(p.x,p.y,p.z)
    posePart(cabin,body)
    local.makeRotationY(t*37.18).setPosition(0,1.98,0)
    posePart(main,local.premultiply(body))
    tr.makeRotationZ(-PI*.5).setPosition(.39,1.29,7.04)
    posePart(tail,local.makeRotationY(t*94.13).premultiply(tr).premultiply(body))
  }
  return {group,update}
}
