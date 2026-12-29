import {batchRig} from './rig-batch.js'
import * as T from './runtime/model-lib.js'
import {clamp,smooth,mix,line,verge} from './course.js'
import {part,posePart} from './machine.js'
import {scrollChain,chassis,forks,sliders,swingArm,rearShock} from './motocross.js'
import {makeRider} from './kinematics.js'
import {wheel} from './wheels.js'
import {soilWheel} from './tire.js'
import {lookAhead} from './basin.js'

const {sin,cos,min,max,PI,atan2,atan}=Math
const center=new T.Vector3(),camAim=new T.Vector3(),pos=new T.Vector3()
const spin=new T.Matrix4(),local=new T.Matrix4(),forkSpace=new T.Matrix4(),bike=new T.Matrix4()
const pivot=new T.Vector3(0,1.016,-.42)
const v=new T.Vector3(),euler=new T.Euler()
const steerAxis=new T.Vector3(0,.91,.416).normalize()

// Sample the chassis centre separately from the helmet so changing cameras
// never moves the tyre contact patches or consumes a physics step.
export function bikeCenter(p,out){
  const flight=p.departure||p.flight
  if(flight)return out.set(flight.x,p.y,flight.z)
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
  const following=p.manual?p.heading:mix(p.heading,r.a,steady?.72:.38)
  const behind=d?mix(following,atan2(d.vx,-d.vz)+(steady?.24:.68),launch):following
  const yaw=behind+(stop?.yaw||0)+(steady||p.manual?0:lookAhead(p.s))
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
  // Lead the shoulders by a fraction of their lateral motion. Leave more
  // room for the inside elbow on particularly narrow phones.
  const sideways=(p.roll*.274+p.body.lean*.32)*(1-.7*launch)
  camAim.set(center.x+cos(yaw)*sideways,center.y+target,center.z+sin(yaw)*sideways)
  camera.lookAt(camAim)
  if(!steady)camera.rotateZ(-.056*p.roll)
  camera.fov=65.5+5*speed+1.3*launch+7*lookout+max(0,.448-camera.aspect)*46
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
const rearPivot=new T.Vector3(0,.395,.076)
const rearRadius=Math.hypot(.715-rearPivot.z,.334-rearPivot.y)
const rearNeutral=Math.asin((.334-rearPivot.y)/rearRadius)
const shockTop=new T.Vector3(0,.81,.045)
const vertical=new T.Vector3(0,1,0)
const shockJoint=new T.Vector3(),damperAxis=new T.Vector3(),scale=new T.Vector3()
const q=new T.Quaternion(),swing=new T.Matrix4(),lowerFork=new T.Matrix4()
export function flyingRig(scene,mat,front,portable){
  const group=new T.Group()
  group.visible=false;scene.add(group)
  const motion={support:0,steer:0,age:0,front:0,rear:0,shockLength:0}
  function build(){
    const add=geometry=>part(group,geometry,mat)
    // The cockpit wheel is camera-relative. The sunlight always sees
    // a wheel attached to the fork, including in first person.
    front??=add(wheel(false,portable))
    const model={frame:add(chassis(portable)),rider:makeRider(add,portable),fork:add(forks(portable)),
      slider:add(sliders(portable)),link:add(swingArm(portable)),spring:add(rearShock(portable)),rear:add(wheel(true,portable))}
    for(const m of group.children){m.layers.enable(2);m.layers.enable(1);m.layers.enable(3);m.castShadow=true;m.receiveShadow=true}
    return model
  }
  // Build once while loading. An early ridge launch or camera switch can
  // now pose the rider without constructing the bike in that display frame.
  const model=build()
  // Soil changes the wheels and chain motion edits the swing arm vertices.
  const sync=!portable&&batchRig(group,mat,[front,model.rear,model.link])
  function draw(p,on,age=0,steady=false,shadowOnly=false){
    group.visible=on
    if(front.castShadow!==on){
      front.receiveShadow=front.castShadow=on
      if(on){front.layers.enable(2);front.layers.enable(1);front.layers.enable(3)}
      else front.layers.set(0)
    }
    if(!on){group.userData.shadowOnly=undefined;return}
    if(group.userData.shadowOnly!==shadowOnly){
      group.userData.shadowOnly=shadowOnly
      // Only remove layer zero. Retain the sun and lake passes.
      for(const m of group.children){
        if(shadowOnly)m.layers.disable(0)
        else m.layers.enable(0)
      }
    }
    const {frame,rider,rear,fork,slider,link,spring}=model
    soilWheel(front.geometry,p)
    soilWheel(rear.geometry,p)
    scrollChain(link.geometry,p.rearSpin)
    const a=p.departure,air=a?.age||p.air
    const support=p.grounded&&!a&&!p.resetTime?1-smooth(.10,2.38,p.v):0
    const roll=-p.roll*.82+.239*support
    motion.support=support
    motion.age=steady?0:age
    motion.steer=p.fork-support*(.207+.027*sin(motion.age*.86))
    const forkStroke=p.body.forkTravel+.041*support
    const wheelStroke=p.body.shockTravel+.054*support
    const fy=forkStroke*steerAxis.y,fz=-.726+forkStroke*steerAxis.z
    const ry=.334-rearPivot.y+wheelStroke
    const rz=rearPivot.z+Math.sqrt(rearRadius*rearRadius-ry*ry)
    motion.front=forkStroke;motion.rear=wheelStroke
    let pitch=p.pitch+.052*sin(PI*min(1,air/1.1))
    bikeCenter(p,pos)
    // Fit the loaded frame between two independent tyre contact patches.
    // Blend out the constraints over the final centimetres of liftoff.
    const weight=a||!p.grounded?0:1-smooth(.02,.73,p.jump)
    if(weight>0){
      const r=line(p.s),delta=p.heading-r.a
      const floor=z=>verge(line(p.s-z*cos(delta)),p.u-z*sin(delta))
      const h1=floor(fz),h2=floor(rz)
      const span=rz-fz,travel=(fy-wheelStroke)*cos(roll)
      const angle=Math.asin(clamp((h1-h2)/Math.hypot(span,travel),-.94,.94))-atan2(travel,span)
      pitch=mix(pitch,angle,weight)
      const heave=(fy+wheelStroke)*.5*cos(roll)*cos(angle)-(fz+rz)*.5*sin(angle)
      const ground=(h1+h2)*.5-heave+.036*(1-cos(roll))
      pos.y=mix(pos.y,ground+p.jump,weight)
    }
    bike.makeRotationFromEuler(euler.set(pitch,-p.heading,roll,'YXZ'))
    const pivotY=.55*smooth(0,.7,p.jump)
    pos.y+=pivotY
    pos.add(v.set(0,-pivotY,0).applyMatrix4(bike))
    bike.setPosition(pos)
    posePart(frame,bike)
    forkSpace.makeRotationAxis(steerAxis,-motion.steer)
    pos.copy(pivot).applyMatrix4(forkSpace).negate().add(pivot)
    forkSpace.setPosition(pos)
    posePart(fork,local.multiplyMatrices(bike,forkSpace))
    lowerFork.makeTranslation(0,fy,forkStroke*steerAxis.z).premultiply(forkSpace).premultiply(bike)
    posePart(slider,lowerFork)
    spin.makeRotationX(-p.spin).setPosition(0,.355,-.726)
    posePart(front,local.multiplyMatrices(lowerFork,spin))
    // Use the real arm radius to rotate around the swing pivot. Extend the
    // coil between its two mounting eyes as the wheel follows the surface.
    swing.makeRotationX(rearNeutral-Math.asin(ry/rearRadius))
    pos.copy(rearPivot).applyMatrix4(swing).negate().add(rearPivot)
    swing.setPosition(pos)
    posePart(link,local.multiplyMatrices(bike,swing))
    spin.makeRotationX(-p.rearSpin).setPosition(0,.334+wheelStroke,rz)
    posePart(rear,local.multiplyMatrices(bike,spin))
    shockJoint.set(0,.409,.196).applyMatrix4(swing)
    damperAxis.subVectors(shockTop,shockJoint)
    motion.shockLength=damperAxis.length()
    q.setFromUnitVectors(vertical,damperAxis.normalize())
    local.compose(shockJoint,q,scale.set(1,motion.shockLength/.43,1))
    posePart(spring,local.premultiply(bike))
    rider.pose(bike,forkSpace,p,pitch,roll,motion)
    if(sync)sync(bike)
  }
  return {draw,group,motion,get joints(){return model?.rider},get parts(){return model}}
}
