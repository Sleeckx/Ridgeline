import * as T from 'three/webgpu'
import {Fabrication,ORANGE,STEEL,ALLOY,INK,RUBBER,part,posePart} from './machine.js'
import {TIRE_RADIUS,frameScale} from './steering.js'
const {sin,cos,sqrt,PI,tan,abs}=Math
export function wheel(rear=false,portable=false){
  const g=new Fabrication()
  const r=rear?.334:TIRE_RADIUS
  const tube=rear?.063:.047,tread=r-.013,rim=tread-tube*1.65
  g.ring([0,0,0],tread-tube,tube,RUBBER,.84,.03,48,10)
  const front=rear?.053:.039
  const lugs=portable?28:40
  const firstLug=g.st.length
  for(let i=0;i<lugs;i++){
    const t=i/lugs*2*PI
    const stripe=i%2===0
    const mud=i%7===0?0x5d4632:i%3===0?0x483a2d:0x302a25
    const width=rear?.074:.052
    g.box([0,(r-.013)*cos(t),(r-.013)*sin(t)],[width*(stripe?.75:1),.027,.03],mud,[t,0,stripe?.113:-.047],.89,0)
    for(const side of [-1,1]){
      const a=t+PI/lugs
      const center=front*side
      g.box([center,(r-.028)*cos(a),(r-.028)*sin(a)],[width*.52,.032,.029],mud,[a,side*.074,side*-.59],.83,.01)
    }
  }
  // The second UV channel reserves +2 for rubber tread that can hold
  // wet clay. Preserve the underlying metalness of every other part.
  for(let i=firstLug+1;i<g.st.length;i+=2)g.st[i]+=2
  for(const side of [-1,1]){
    g.ring([side*front*.69,0,0],rim,.011,ALLOY,.27,.87,36,5)
    g.ring([side*front*.88,0,0],rim+.008,.0037,ORANGE,.34,.45,32,4)
  }
  const spokes=portable?14:28
  for(let i=0;i<spokes;i++){
    const a=i/spokes*PI*2,s=i%2===0?1:-1
    const b=a+s*.48
    g.rod([s*.034,.04*cos(b),.04*sin(b)],[s*front*.36,rim*cos(a),rim*sin(a)],.0024,STEEL,.0019,.19,.77,4)
  }
  g.rod([-.081,0,0],[.081,0,0],.039,ALLOY,.039,.2,.91,12)
  g.ring([-.05,0,0],rear?.108:.126,.012,STEEL,.29,.88,24,5)
  for(let i=0;i<7;i++){
    const a=i*PI*2/7
    g.rod([-.049,0,0],[-.049,.12*cos(a),.12*sin(a)],.013,STEEL,.007,.28,.84,4)
  }
  if(rear)g.ring([.054,0,0],.104,.011,ALLOY,.43,.87,24,6)
  return g.build()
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
