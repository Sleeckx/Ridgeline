import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera, Vector3} from 'three/webgpu'
import {frameScale,fitBike,fitCamera} from '../src/viewport.js'
import {helmetPose} from '../src/mouse-look.js'
import {presentation} from '../src/presentation.js'
const sizes=[[390,844],[800,600],[1366,768],[1080,1080],[1920,1080],[2560,1080],[3440,1440],[3840,2160],[5120,1440],[954,338],[320,960]]
test('window changes keep the projected scale equal on both axes at every quality',()=>{
  for(const software of [true,false]){
    const target=presentation({software,setSize(){}})
    for(const [w,h] of sizes){
      for(const scale of [.46,1,1.35,2.35]){
        target.request(w,h,scale)
        assert.ok(Math.abs((target.width*h)/(target.height*w)-1)<.006)
        if(software)assert.ok(target.width*target.height<=660000)
      }
      for(const chase of [false,true]){
        const camera=new PerspectiveCamera(chase?65:86,w/h,.12,23000)
        fitCamera(camera,chase)
        camera.updateProjectionMatrix()
        const corner=new Vector3(1,1,-10).project(camera)
        assert.ok(Math.abs(corner.x*w-corner.y*h)<1e-8)
      }
    }
  }
})
test('overlays, wheel pivot and 3D bars share proportions and stay below the horizon',()=>{
  const bike={style:{}}
  for(const [clientWidth,clientHeight] of sizes)for(const home of [true,false]){
    const frame=frameScale(clientWidth/clientHeight,home)
    fitBike(bike,{clientWidth,clientHeight},home)
    const w=parseFloat(bike.style.width),bottom=parseFloat(bike.style.bottom)
    const h=w*977/1610
    assert.ok(Math.abs(frame.height-h/clientHeight)<1e-10)
    assert.ok(Math.abs(bottom/clientHeight-frame.bottom)<1e-10)
    assert.ok((bottom+h)/clientHeight<.39)
    assert.ok(bottom<=0)
  }
})
test('looking around keeps the bars aligned with the wheel and out of a rear view',()=>{
  const steering=[.02,-.01,12]
  for(const [w,h] of sizes){
    const camera={aspect:w/h,fov:86}
    fitCamera(camera,false)
    const frame=frameScale(camera.aspect,false)
    assert.equal(helmetPose(steering,camera,0,0),steering)
    const [x,y,angle]=helmetPose(steering,camera,.4,.4)
    assert.ok(x<steering[0]&&y>steering[1])
    assert.ok(Math.abs((steering[0]-x)*frame.width-(y-steering[1])*frame.height)<1e-10)
    assert.equal(angle,steering[2])
    for(const direction of [1,-1]){
      const [x]=helmetPose(steering,camera,Math.PI*direction,0)
      assert.ok((-x*direction-.5)*frame.width>camera.aspect*.5)
    }
  }
})
test('a wider monitor reveals more scenery at the sides',()=>{
  let last=0
  for(const aspect of [.45,.61,1,4/3,16/9,21/9,32/9]){
    const cam={aspect,fov:83}
    fitCamera(cam,false)
    const span=aspect*Math.tan(cam.fov*Math.PI/360)
    assert.ok(span>last)
    last=span
  }
})
