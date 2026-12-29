import test from 'node:test'
import assert from 'node:assert/strict'
import {scrollChain,chassis,swingArm,sliders,forks,rearShock,helmet,jersey,arm,thigh,shin,glove,boot} from '../src/motocross.js'
import {riderMirror,moistureAtlas,wetMetres} from '../src/runtime/rider-mirror.js'
import {$a as PerspectiveCamera, Ha as Scene, q as line} from '../src/runtime/landscape.js'

test('the moving chain is confined to its links and returns to phase each revolution',()=>{
  for(const lite of [true,false]){
    const g=swingArm(lite),p=g.attributes.position.array
    const original=p.slice(),cut=g.userData.chain.start*3
    assert.ok(scrollChain(g,-.046))
    assert.deepEqual(p.subarray(0,cut),original.subarray(0,cut))
    assert.notDeepEqual(p.subarray(cut,cut+24),original.subarray(cut,cut+24))
    assert.equal(scrollChain(g,-.046),false)
    scrollChain(g,2*Math.PI)
    assert.deepEqual(p,original)
  }
})
test('race mesh attributes are finite and portable meshes fit the rasterizer',()=>{
  for(const lite of [true,false]){
    for(const shape of [chassis,sliders,forks,rearShock,helmet,jersey,arm,thigh,shin,glove,boot]){
      const g=shape([arm,thigh,shin,glove,boot].includes(shape)?1:lite)
      if(lite)assert.ok(g.attributes.position.count<28672,shape.name)
      for(const a of Object.values(g.attributes)){
        assert.equal(a.count,g.attributes.position.count)
        assert.ok(a.array.every(Number.isFinite),shape.name)
      }
    }
  }
})
test('packed trail masks preserve orientation and identify nearby wet metres',()=>{
  const trail={width:11,height:246,data:new Uint8Array(11*246)}
  trail.data[12]=197
  const atlas=moistureAtlas({width:1,height:2,data:new Uint8Array([0,0,66,0,0,0,88,0])},trail)
  assert.equal(atlas.data[0],88)
  assert.equal(atlas.data[12],66)
  assert.equal(atlas.data[14],197)
  assert.equal(wetMetres(trail).reduce((a,b)=>a+b),1)
  assert.equal(wetMetres(trail)[0],1)
})
test('trail reflection renders the posed layer below the road and restores the previous target',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(),row=line(0)
  camera.position.set(row.x,row.h+2,row.z+3)
  let current='main',draws=0
  const renderer={
    getRenderTarget:()=>current,setRenderTarget:t=>{current=t},getClearAlpha:()=>1,
    getClearColor(){},setClearColor(){},coordinateSystem:2001,
    render(world,eye){
      assert.equal(eye.layers.mask,8)
      assert.ok(eye.position.y<row.h)
      assert.equal(current.width,1024)
      draws++
    }
  }
  const mirror=riderMirror(renderer,scene,camera,{image:{data:new Uint8Array(11*246).fill(255),width:11,height:246}})
  const p={riderPose:{},station:0,bikeContact:[row.x,row.z],bikeHeight:row.h,quality:'Ultra'}
  assert.equal(mirror.update(p),true)
  assert.equal(current,'main')
  for(const patch of [{riderPose:null},{externalCamera:false},{station:588},{quality:'Speed'}]){
    assert.equal(mirror.update({...p,...patch}),false)
  }
  assert.equal(draws,1)
})
