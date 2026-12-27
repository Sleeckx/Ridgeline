import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {line,verge} from '../src/course.js'
import {shoulder} from '../src/shoulders.js'
import {wetZone,fallsSound,FALLS,LAKE_Y,cascades,landing,glacier} from '../src/basin.js'
import {setDress,SLAB} from '../src/scenery.js'
import {surfaceAt,waterNear,rutAt} from '../src/water.js'
import {tireMoisture} from '../src/dust.js'
import {createTarn,lipPoint} from '../src/tarn.js'
import {reset,step,STEP} from '../src/physics.js'

test('the crossing preserves the surveyed surface, forest cover and clear waterline',()=>{
  let woodland=0
  for(let s=0;s<2400;s++)if(line(s).f>.83)woodland++
  assert.ok(woodland>1700)
  for(let s=1100;s<1495;s+=.5){
    const r=line(s)
    for(let i=-16;i<=16;i++){
      const u=r.w*i/16
      assert.equal(shoulder(r,u)[1],verge(r,u))
    }
  }
  for(let s=1040;s<1440;s+=SLAB){
    const {trees,distant}=setDress(s)
    for(const t of trees.concat(distant)){
      if(t.r.s<1158||t.r.s>1404||t.u>=-4.4||t.u<-238)continue
      assert.ok(shoulder(t.r,t.u)[1]>LAKE_Y)
    }
  }
})

test('real fall ledges, tarn and falling water fit both renderers and do not enter the road',()=>{
  for(const portable of [false,true]){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(88,.48,.12,23000)
    const r=line(1250)
    camera.position.set(r.x,r.h+1.52,r.z)
    camera.rotation.y=-r.a
    camera.updateMatrixWorld()
    const show=createTarn(scene,{lake:{name:'lake'},slope:{name:'slope'},spill:{name:'spill'}},portable)
    assert.equal(show(12,camera),false)
    assert.equal(show(1250,camera),true)
    assert.equal(scene.children.length,1+cascades.length)
    for(const m of scene.children){
      const g=m.geometry,n=g.attributes.position.count
      assert.ok(n<28672&&g.index.array.every(k=>k<n))
      for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite))
      if(m.material.name==='lake'){
        for(let i=0;i<n;i++)assert.ok(Math.abs(g.attributes.position.getY(i)-LAKE_Y)<1e-4)
      }else{
        const attr=g.attributes.position
        const samples=Array.from({length:561},(_,i)=>line(1190+i*.5))
        for(let i=0;i<n;i++){
          const x=attr.getX(i),z=attr.getZ(i)
          for(const r of samples){
            if(Math.abs(r.z-z)>6)continue
            assert.ok((r.x-x)**2+(r.z-z)**2>r.w*r.w,'Cliff crosses trail at '+r.s)
          }
        }
      }
    }
    assert.equal(show(2400,camera),false)
  }
  // The single curtain is on the other side of the riding line. The
  // boathouse shoreline is now still water all the way to the jetty.
  assert.ok(lipPoint(glacier,0,glacier.h,glacier.reach)[1]>LAKE_Y)
  assert.ok(cascades.every(c=>c.s<1317))
  const [x,y,z]=landing(3,0,10)
  assert.equal(y,LAKE_Y)
  let distance=Infinity,bed
  for(let s=1340;s<1400;s+=1)for(let u=-48;u<-9;u++){
    const [a,b,c]=shoulder(line(s),u),d=Math.hypot(a-x,c-z)
    if(d<distance){distance=d;bed=b}
  }
  assert.ok(distance<1.6&&bed<LAKE_Y-1)
})

test('runoff crosses the crown in broken channels and changes contact sound and grip locally',()=>{
  for(const s of [0,48,655,1099,1260-5,1360,1870,2500]){
    assert.equal(wetZone(s),0)
    assert.deepEqual(surfaceAt(.43,.58,.5,s),rutAt(.43,.58,.5,s))
  }
  assert.ok(tireMoisture(FALLS,0).puddle>.97)
  assert.ok(tireMoisture(FALLS+2,0).puddle<.18)
  assert.ok(waterNear(FALLS-6).averageTrailWetness>.67)
  assert.ok(waterNear(FALLS+68).averageTrailWetness<.18)
  const levels=s=>fallsSound({s,u:0,heading:line(s).a})
  const [roar,pan]=levels(FALLS)
  assert.ok(roar>.72&&pan>.54)
  assert.ok(levels(FALLS-100)[0]<.05&&levels(FALLS+170)[0]<.03)
  const crossings=[1037,FALLS,2082,2254],active=crossings.map(()=>0)
  let steps=0
  const p=reset()
  while(!step(p,STEP,{steer:0})&&++steps<12000){
    if(p.mud>.1){
      const i=crossings.findIndex(s=>p.s>s-48&&p.s<s+75)
      assert.notEqual(i,-1,'unexpected mud at '+p.s)
      active[i]++
    }
  }
  for(const ticks of active)assert.ok(ticks>200&&ticks<600)
  assert.equal(p.recoveries,0)
  assert.equal(p.s,2400)
})
