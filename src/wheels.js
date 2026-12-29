import {knobbyWheel,soilWheel} from './tire.js'
import * as T from './runtime/model-lib.js'
import {Fabrication,part,posePart} from './machine.js'
import {TIRE_RADIUS,frameScale} from './steering.js'
const {sin,cos,sqrt,PI,tan,abs}=Math
export function wheel(rear=false,portable=false){
  return knobbyWheel(new Fabrication(),rear?.334:TIRE_RADIUS,rear,portable)
}
// The front wheel rotates around its local axle. Project its upper tangent
// through the same steering-head pivot as the chrome bars and orange fender.
export function frontAssembly(scene,mat,portable){
  const group=new T.Group()
  scene.add(group)
  const front=part(group,wheel(false,portable),mat)
  const local=new T.Matrix4(),direction=new T.Quaternion(),rot=new T.Euler()
  const center=new T.Vector3(),scale=new T.Vector3(1,1,1)
  function pose(camera,p,bike,home,external){
    if(external||Math.abs(bike[0])>.87){front.visible=false;return}
    soilWheel(front.geometry,p)
    const {width,height,bottom}=frameScale(camera.aspect,home)
    const [x,y,turn]=home?[0,0,0]:bike
    const angle=turn*PI/180
    const zoom=2*tan(camera.fov*PI/360)
    const down=.5-bottom-height*(.25-y+.674*cos(angle))-.0175
    const offset=width*x+height*.674*sin(angle)+width*.0043
    const gradient=down*zoom
    const d=1.14,R=TIRE_RADIUS
    const tangent=d+R*gradient/sqrt(1+gradient*gradient)
    center.set(offset*zoom*tangent,-gradient*d-R*sqrt(1+gradient*gradient),-d)
    center.x-=sin(p.fork)*(tangent-d)+.8*sin(angle)*R/sqrt(1+gradient*gradient)
    direction.setFromEuler(rot.set(-p.spin,-p.fork,-angle,'ZYX'))
    local.compose(center,direction,scale).premultiply(camera.matrixWorld)
    posePart(front,local)
  }
  return {pose,front,group}
}
