import {test} from 'node:test'
import assert from 'node:assert/strict'
import {GATES,LENGTH,line,verge} from '../src/course.js'
import {shoulder} from '../src/shoulders.js'
import {dronePath} from '../src/drone-path.js'
import {fitCamera} from '../src/viewport.js'

const {abs,hypot,min,PI,atan2,tan}=Math
function rider(s,u=0){
  return {s,u,y:verge(line(s),u)}
}
const delta=(a,b)=>a.map((v,i)=>v-b[i])

// Project a world point back onto its local course cross section, including
// the bend between the bike and camera. Each station is a metre of grade.
function station(x,z,s){
  for(let i=0;i<5;i++){
    const r=line(s)
    const along=(x-r.x)*r.n-(z-r.z)*r.c
    const u=(x-r.x)*r.c+(z-r.z)*r.n
    s+=along/(1-r.k*u)
  }
  const r=line(s)
  return [r,(x-r.x)*r.c+(z-r.z)*r.n]
}

test('drone moves continuously while filming the entire course and runout',()=>{
  let last
  for(let s=0;s<=LENGTH+117;s+=.5){
    const p=rider(s),r=line(s),shot=dronePath(p)
    assert.ok(shot,'missing shot at '+s)
    const {eye,target,bank,fov}=shot
    const ray=delta(target,eye),range=hypot(...ray)
    const axis=ray.map(v=>v/range)
    const dx=eye[0]-r.x,dy=eye[1]-p.y-1,dz=eye[2]-r.z
    assert.ok(hypot(dx,dy,dz)>=3)
    assert.ok(hypot(dx+5*r.n,dy-1.42+4*r.gr,dz-5*r.c)>2,'entered chase camera at '+s)
    assert.ok(abs(bank)<.07&&fov>15&&fov<68)
    if(last){
      assert.ok(hypot(...delta(eye,last.eye))<.85,'position jump at '+s)
      assert.ok(hypot(...delta(axis,last.axis))<.031,'gimbal jump at '+s)
      assert.ok(abs(last.fov-fov)<.8,'lens jump at '+s)
    }
    last={eye,axis,fov}
  }
})

test('eye and sightline clear the terrain, suspension cables and structures',()=>{
  for(let s=0;s<=LENGTH+117;s++){
    const r=line(s)
    for(const side of [-.85,0,.85]){
      const p=rider(s,side*min(3.12,r.w)),shot=dronePath(p)
      assert.ok(shot,'inactive drone at '+s)
      const [x,y,z]=shot.eye
      for(let j=0;j<=8;j++){
        const t=j/8
        const [q,u]=station(x+t*(r.x+r.c*p.u-x),z+t*(r.z+r.n*p.u-z),s)
        const h=y+t*(p.y+1-y)-q.h
        const a=q.s
        assert.ok(q.h+h>shoulder(q,u)[1]+.31,'terrain at '+s)
        if(GATES.some(g=>g>0&&abs(a-g)<1))assert.ok(h<3.36&&abs(u)<q.w+.2,'gate at '+s)
        if(abs(a-526)<1.4||abs(a-642)<1.4)assert.ok(h<6.2&&abs(u)<3.5,'tower at '+s)
        if(a>=500&&a<=668&&abs(u)>=3.84&&abs(u)<=4.8){
          assert.ok(h>3.5+13.62*((a-584)/58)**2,'suspension cable at '+s)
        }
        if(a>=1607&&a<=1753)assert.ok(h<5.4&&abs(u)<3.8,'gallery at '+s)
        if(abs(a-1960)<6)assert.ok(h<6,'tram at '+s)
        if(abs(a-2250)<9)assert.ok(h<6.4&&abs(u)<4.5,'stone arch at '+s)
      }
    }
  }
})

test('close passes frame both tyres and helmet and contrast with a wide lake view',()=>{
  for(const s of [0,214,691,1113,1429,1702,2013,2282,2400,1268]){
    const p=rider(s),r=line(s),shot=dronePath(p)
    shot.aspect=16/9
    fitCamera(shot,true)
    const [x,y,z]=shot.eye,[a,b,c]=delta(shot.target,shot.eye)
    const pitch=atan2(b,hypot(a,c)),span=2*tan(shot.fov*PI/360)
    const screenY=(fore,lift)=>{
      const depth=((r.x+r.n*fore-x)*a+(r.z-r.c*fore-z)*c)/hypot(a,c)
      return .5-tan(atan2(p.y+lift-y,depth)-pitch)/span
    }
    const helmet=screenY(.2,1.93)
    const tyres=Math.max(screenY(.7,.7*r.gr),screenY(-.7,-.7*r.gr))
    assert.ok(helmet>.06&&tyres<.94,'cropped at '+s)
    if(s===1268){
      assert.ok(hypot(x-r.x,y-p.y-1,z-r.z)>25)
      assert.ok(helmet>.58&&tyres-helmet<.13)
    }else assert.ok(tyres-helmet>.59&&tyres-helmet<.76,'portrait scale at '+s)
  }
})

test('seeking is deterministic, follows the airborne world point and skips unsafe poses',()=>{
  const p=rider(720)
  const shot=dronePath(p)
  dronePath(rider(2315))
  assert.deepEqual(dronePath({...p,v:5,time:9,heading:.8,roll:.5}),shot)
  const {x,z}=line(p.s)
  const flight=dronePath({...p,flight:{x:x+.7,z:z-.9},y:p.y+2})
  assert.ok(abs(flight.target[0]-shot.target[0]-.7)<.02)
  assert.ok(abs(flight.target[2]-shot.target[2]+.9)<.02)
  assert.ok(flight.target[1]>shot.target[1]+1.6)
  for(const unsafe of [{departure:{}},{resetTime:.1},{u:20},{s:-1},{s:NaN},{s:LENGTH+135}]){
    assert.equal(dronePath({...p,...unsafe}),null)
  }
})
