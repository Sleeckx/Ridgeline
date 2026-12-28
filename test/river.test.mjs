import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import * as T from 'three/webgpu'
import {channel,streamPlane,wetPlane} from '../src/current.js'
import {riverAsset,splashes} from '../src/river-atlas.js'
import {line} from '../src/course.js'
import {streamY,bankXZ} from '../src/wildwater.js'
import {riverMirror,createReflections} from '../src/reflection.js'
import {tourPose} from '../src/tour.js'
import {buildSection} from '../src/track.js'
import {skirt} from '../src/massif.js'
import {waterLights} from '../src/water-light.js'

test('the lake, gorge and river blend using the visible bed, even at a steep drop-off',()=>{
  const {lake,river}=waterLights({}, {}, new T.Texture(),new T.Texture())
  for(const water of [lake,river]){
    assert.equal(water.blending,T.CustomBlending)
    assert.equal(water.blendSrc,T.DstAlphaFactor)
    assert.equal(water.blendDst,T.OneMinusDstAlphaFactor)
    assert.equal(water.blendSrcAlpha,T.OneFactor)
    assert.equal(water.blendDstAlpha,T.ZeroFactor)
    assert.ok(water.depthWrite&&water.forceSinglePass)
  }
})

test('looking across Millrace Bend measures the actual submerged face on either bank',()=>{
  const map=new T.MeshBasicMaterial({side:T.DoubleSide})
  const bed=new T.Mesh(buildSection(2000,false).geometry.road,map)
  const slopes=skirt(map,false)
  function ray(t,yaw,pitch,x,y,meshes){
    const p=tourPose(11,t,17),cam=new T.PerspectiveCamera(p.tour.fov,180/374,.12,23000)
    cam.position.fromArray(p.tour.eye)
    cam.rotation.set(pitch,-yaw,0,'YXZ')
    cam.updateMatrixWorld()
    const probe=new T.Raycaster()
    probe.setFromCamera({x,y},cam)
    const [hit]=probe.intersectObjects(meshes)
    const {a,b,c}=hit.face,v=hit.barycoord
    const {chart,color}=hit.object.geometry.attributes
    const height=i=>chart?chart.getW(i):color.getZ(i)
    return v.x*height(a)+v.y*height(b)+v.z*height(c)
  }
  // With the view paused just after entering stop 12, the camera sees
  // the floor 3 m down through the very shallow edge beside the stones.
  assert.ok(ray(.056,-1.34,-.584,.04,0,[bed])< -2.8)
  // Across the channel a coarse triangle used to interpolate towards
  // +4 m clearance, putting a stripe of dry ground under the water.
  const far=ray(.55,-1.27,-.53,.43,.592,slopes)
  assert.ok(far<-.2&&far>-.55)
})

test('the flow chart splits around the boulder bar, rejoins downstream and turns back in the lee',async()=>{
  const {west,north,width,length,ppm,tile,speed}=channel
  const bytes=read(new URL('../dist/assets/'+riverAsset,import.meta.url))
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,16)
  assert.equal('river-'+hash+'.png',riverAsset)
  const img=await loadImage(bytes),canvas=createCanvas(img.width,img.height)
  assert.equal(img.width,width*ppm)
  assert.equal(img.height,length*ppm+tile+2)
  const g=canvas.getContext('2d')
  g.drawImage(img,0,0)
  const data=g.getImageData(0,0,img.width,img.height).data
  function at(x,z){
    const i=4*(Math.floor((x-west)*ppm)+Math.floor((-z-north)*ppm)*img.width)
    return {vx:(data[i]-128)*speed/126,down:(data[i+1]-128)*speed/126,
      foam:data[i+2]/255,depth:(data[i+3]-64)/191}
  }
  const sample=(s,u)=>at(...bankXZ(line(s),u))
  const left=sample(2193,-18),right=sample(2193,-8),rock=sample(2193,-12)
  assert.ok(left.vx<-.45&&right.vx>.25)
  assert.ok(left.down>2&&right.down>2)
  assert.equal(rock.depth,0)
  assert.ok(Math.hypot(rock.vx,rock.down)<.12)
  assert.ok(sample(2195,-9).down<-.08)
  assert.ok(sample(2201,-9).down>1.5)
  assert.ok(sample(1882,-9).down<right.down*.55)
  assert.ok(sample(1882,-9).foam<.19)
  assert.ok(splashes.length>8&&splashes.length<100)
  for(const [s,x,y,z,vx,vz,force] of splashes){
    assert.ok(at(x,z).foam>.62&&Math.abs(streamY(s)-y)<.24)
    assert.ok(Number.isFinite(vx+vz)&&force>0&&force<=1.001)
  }
  // Seamless bilinear sampling along the border of the packed wave tile.
  const pixel=(x,y)=>data.slice(4*(img.width*y+x),4*(img.width*y+x+1))
  const start=length*ppm
  for(let i=1;i<=tile;i+=7){
    assert.deepEqual(pixel(i,start),pixel(i,start+tile))
    assert.deepEqual(pixel(0,start+i),pixel(tile,start+i))
  }
})

test('the sloped wet strip meets the stream level and stays off dry stones',()=>{
  for(let s=1810;s<2294;s+=1.75){
    const [x,z]=bankXZ(line(s),-11),[a,b,c]=streamPlane(s,-11)
    assert.ok(Math.abs(a*x+b*z+c-streamY(s))<1e-5)
    assert.ok(a*a+b*b<1)
  }
  const rocks=s=>buildSection(s,false).instances.filter(row=>!row.tree)
  assert.ok(rocks(240).every(row=>!wetPlane(row)))
  const submerged=rocks(2160).filter(row=>wetPlane(row))
  assert.ok(submerged.length>25)
  for(const row of submerged)assert.ok(wetPlane(row).every(Number.isFinite))
})

test('the river reflection clips to the local slope and never adds a capture to a timed ride',()=>{
  for(const i of [8,9,12]){
    const p=tourPose(i,.5,5,0,-.18,2.4),field=new Float32Array(192)
    const snap={eye:p.tour.eye,station:p.s,quality:'Auto',pressure:.12,whitewater:2,cameraView:'tour',
      ridgeSlopes:field,silhouetteRidgeHeights:field,ridgeDistances:field}
    const [a,b,c]=riverMirror(snap)
    const signed=v=>v.y-a*v.x-b*v.z-c
    assert.ok([a,b,c].every(Number.isFinite))
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(p.tour.fov,.48,.12,23000)
    camera.position.fromArray(snap.eye);camera.rotation.set(p.pitch,-p.heading,0,'YXZ')
    camera.updateMatrixWorld()
    let target,captures=0
    const render={backend:{isWebGPUBackend:true},coordinateSystem:T.WebGPUCoordinateSystem,
      getRenderTarget:()=>null,setRenderTarget:t=>target=t,render(s,m){
        assert.ok(Math.abs(signed(m.position)+signed(camera.position))<.0001)
        assert.ok(m.projectionMatrix.elements.every(Number.isFinite))
        assert.ok(Math.max(target.width,target.height)<=384)
        captures++
      }}
    const mirror=createReflections(render,scene,camera,{},new T.Texture())
    assert.ok(mirror.update(snap,1080,2250))
    assert.equal(mirror.update(snap,1080,2250),false)
    for(const setting of [{pressure:.8},{quality:'Speed'},{cameraView:'helmet',quality:'High'},{cameraView:'chase'},{whitewater:0}]){
      assert.equal(mirror.update({...snap,...setting},1080,2250),false)
      assert.equal(mirror.target,null)
    }
    assert.equal(captures,1)
  }
})
