import * as T from 'three/webgpu'
import {clamp,smooth,mix,line,verge} from './course.js'
import {part,posePart} from './machine.js'
import {chassis,forks,helmet,rider,arm} from './motocross.js'
import {wheel} from './wheels.js'

const {sin,cos,min,max,PI,atan2,atan}=Math
const center=new T.Vector3(),camAim=new T.Vector3(),pos=new T.Vector3()
const spin=new T.Matrix4(),local=new T.Matrix4(),forkSpace=new T.Matrix4(),bike=new T.Matrix4()
const pivot=new T.Vector3(0,1.016,-.42)
const axis=new T.Vector3(0,1,0),quat=new T.Quaternion(),scale=new T.Vector3(),euler=new T.Euler()
const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),v=new T.Vector3()
const steerAxis=new T.Vector3(0,.91,.416).normalize()

// Sample the chassis centre separately from the helmet so changing cameras
// never moves the tyre contact patches or consumes a physics step.
export function bikeCenter(p,out){
  if(p.departure)return out.set(p.departure.x,p.y,p.departure.z)
  const r=line(p.s)
  return out.set(r.x+r.c*p.u,p.y,r.z+r.n*p.u)
}

// The boom follows the trail's broad grade instead of the suspension.
// During a launch, swing around the rear quarter without cutting away.
function chaseCamera(camera,p,steady){
  const r=line(p.s),d=p.departure,stop=p.coast
  bikeCenter(p,center)
  const speed=smooth(3,37,p.v)
  const launch=d?smooth(0,1.22,d.age):0
  const lookout=stop?smooth(.23,1,stop.progress):0
  const grade=atan((line(p.s+5.4).h-line(p.s-5.4).h)/10.8)
  const pitch=mix(grade*.81+p.pitch*.14,clamp(p.pitch,-.39,.18),smooth(.1,2.1,p.jump))*(1-lookout)
  const following=mix(p.heading,r.a,steady?.72:.38)
  const behind=d?mix(following,atan2(d.vx,-d.vz)+(steady?.24:.68),launch):following
  const yaw=behind+(stop?.yaw||0)
  const look=stop?.look||0
  const span=4.94+.28*speed+1.05*lookout+.25*launch
  const tilt=.265-pitch-look*.77-.102*lookout
  const back=span*cos(tilt)
  // Keep the lens above the approach when braking into a deep dip.
  const forward=r.n*sin(yaw)+r.c*cos(yaw)
  const behindRow=line(p.s-back*forward)
  const cross=p.u+back*(r.n*cos(yaw)-r.c*sin(yaw))
  const floor=verge(behindRow,cross)
  const height=max(1.13+span*sin(tilt),floor-center.y+.54)
  camera.position.set(center.x-sin(yaw)*back,center.y+height,center.z+cos(yaw)*back)
  const target=1.88+.09*speed+.38*lookout-.18*launch-.49*smooth(.28,3.8,p.jump)
  camAim.set(center.x,center.y+target,center.z)
  camera.lookAt(camAim)
  if(!steady)camera.rotateZ(-.056*p.roll)
  camera.fov=65.5+5*speed+1.3*launch+7*lookout
  camera.near=.29
  center.y+=.97
  camera.userData.subject=center
  return true
}
// One cut on crossing the open edge. Keep the rider a little below centre,
// then reveal the drop as the trajectory bends downwards. Neither the camera
// nor the visual environment can influence the 120 Hz flight.
export function flightCamera(camera,p,steady){
  if(p.chase)return chaseCamera(camera,p,steady)
  const d=p.departure
  const on=!!d&&p.edgeView!==false
  if(!on){camera.userData.subject=null;return false}
  const move=steady?0:smooth(.05,1.9,d.age)
  const bearing=Math.atan2(d.vx,-d.vz)
  const azimuth=bearing+.445+.434*move
  const distance=4.64+move*.15
  const high=2.10-.16*move+min(.33,.042*p.jump)
  center.set(d.x,p.y+.95,d.z)
  camera.position.set(d.x-sin(azimuth)*distance,p.y+high,d.z+cos(azimuth)*distance)
  camAim.set(d.x+sin(bearing)*.24,p.y+1.52,d.z-cos(bearing)*.24)
  camera.lookAt(camAim)
  camera.fov=65.5+move*3.1
  camera.userData.subject=center
  camera.near=1.18
  return true
}
function limb(mesh,start,end,modelLength){
  v.subVectors(end,start)
  const len=v.length()
  quat.setFromUnitVectors(axis,v.divideScalar(len))
  local.compose(start,quat,scale.set(1,len/modelLength,1)).premultiply(bike)
  posePart(mesh,local)
}
export function flyingRig(scene,mat,front,portable){
  const group=new T.Group()
  group.visible=false;scene.add(group)
  let model
  function build(){
    const add=geometry=>part(group,geometry,mat)
    const upper=arm(true),fore=arm(false)
    const model={frame:add(chassis(portable)),rider:add(rider()),helm:add(helmet()),fork:add(forks()),
      arms:[-1,1].map(side=>({side,upper:add(upper),fore:add(fore)})),rear:add(wheel(true,portable))}
    for(const m of group.children){m.layers.enable(2);m.layers.enable(1);m.castShadow=true;m.receiveShadow=true}
    return model
  }
  function draw(p,on){
    group.visible=on
    if(front.castShadow!==on){
      front.receiveShadow=front.castShadow=on
      if(on){front.layers.enable(2);front.layers.enable(1)}
      else front.layers.set(0)
    }
    if(!on)return
    if(!model)model=build()
    const {frame,rider,helm,rear,fork,arms}=model
    const a=p.departure,air=a?.age||p.air,s=smooth(0,.4,air),roll=-p.roll*.82
    // On the ground the two contact patches determine the axle line. In
    // flight the pitch and lean pivot around the sprung mass.
    let pitch=p.pitch+.067*sin(PI*min(1,air/1.49))
    bikeCenter(p,pos)
    if(p.grounded){
      const r=line(p.s),delta=p.heading-r.a
      const along=.72*cos(delta),lat=.72*sin(delta)
      const front=verge(line(p.s+along),p.u+lat),rear=verge(line(p.s-along),p.u-lat)
      pitch=atan2(front-rear,1.44)
      pos.y=(front+rear)*.5+.017*(1-cos(roll))
    }
    bike.makeRotationFromEuler(euler.set(pitch,-p.heading,roll,'YXZ'))
    const pivotY=.55*smooth(0,.7,p.jump)
    pos.y+=pivotY
    pos.add(v.set(0,-pivotY,0).applyMatrix4(bike))
    bike.setPosition(pos)
    posePart(frame,bike)
    // The front axle belongs to the fork, the rear to the swing arm.
    forkSpace.makeRotationAxis(steerAxis,-p.fork)
    pos.copy(pivot).applyMatrix4(forkSpace).negate().add(pivot)
    forkSpace.setPosition(pos)
    posePart(fork,local.multiplyMatrices(bike,forkSpace))
    spin.makeRotationX(-p.spin).setPosition(0,.355,-.726)
    posePart(front,local.multiplyMatrices(forkSpace,spin).premultiply(bike))
    spin.makeRotationX(-p.rearSpin).setPosition(0,.334,.715)
    posePart(rear,local.multiplyMatrices(bike,spin))
    const rise=.045*s+.013*sin(air*5)+clamp(p.travel*.43,-.057,.042)-p.land*.065
    posePart(rider,local.makeTranslation(0,rise*.46,0).premultiply(bike))
    local.makeRotationFromEuler(euler.set(-pitch*.38-.061,-p.fork*.52,-roll*.56,'YXZ'))
    posePart(helm,local.setPosition(0,1.675+rise*.55,-.185).premultiply(bike))
    for(const {side,upper,fore} of arms){
      A.set(.209*side,1.425+rise*.46,-.033)
      B.set(.433*side,1.325+rise,-.05-.23*p.fork*side)
      C.set(.363*side,1.112,-.311).applyMatrix4(forkSpace)
      limb(upper,A,B,.244);limb(fore,B,C,.293)
    }
  }
  return {draw,group}
}
