import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import * as T from 'three/webgpu'
import {channel,streamPlane,wetPlane} from '../src/current.js'
import {riverAsset,splashes} from '../src/river-atlas.js'
import {line,RIVER} from '../src/course.js'
import {streamY,bankXZ,racePoint,raceStation,millrace,terraces,terracePool,impact} from '../src/wildwater.js'
import {curtain,flowSurface,lipPoint} from '../src/tarn.js'
import {tireMoisture} from '../src/dust.js'
import {riverMirror,createReflections} from '../src/reflection.js'
import {tourPose} from '../src/tour.js'
import {buildSection} from '../src/track.js'
import {skirt} from '../src/massif.js'
import {waterLights} from '../src/water-light.js'
import {survey} from '../scripts/survey.mjs'

test('both banks and ends cover the full river perimeter on each terrain resolution',()=>{
  const width=channel.width*channel.ppm
  for(const portable of [false,true]){
    const {raster,bed,station,level}=survey(channel)
    for(let start=RIVER[0]-8;start<RIVER[1]+8;start+=80){
      const end=Math.min(start+80,RIVER[1]+8)
      raster(flowSurface({},portable,start,end,false).geometry,'surface')
    }
    // Test the terrain alone so that boulders cannot mask a gap.
    for(const mesh of skirt({},portable))raster(mesh.geometry,'bed')
    for(let s=1760;s<=2320;s+=80)raster(buildSection(s,portable).geometry.road,'bed')
    let rim=0
    for(let k=0;k<station.length;k++){
      if(!station[k])continue
      if(station[k-1]&&station[k+1]&&station[k-width]&&station[k+width])continue
      rim++
      // Leave headroom for the largest animated crest along the bank.
      assert.ok(bed[k]-level[k]>.2,`river edge at ${station[k]} m, portable=${portable}`)
    }
    assert.ok(rim>5700)
  }
})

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
  const start=RIVER[0]-8+3*80,stream=flowSurface(map,false,start,start+80,false)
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
    const clearance=v.x*height(a)+v.y*height(b)+v.z*height(c)
    // Measure against a vertical intersection with the rendered water
    // mesh. Reshaping the bank can legitimately change the hit distance.
    const above=hit.point.clone()
    above.y+=8
    probe.set(above,new T.Vector3(0,-1,0))
    const [water]=probe.intersectObject(stream)
    assert.ok(water)
    assert.ok(Math.abs(clearance-(hit.point.y-water.point.y))<.055)
    return clearance
  }
  // With the view paused just after entering stop 12, the camera sees
  // the floor 3 m down through the very shallow edge beside the stones.
  assert.ok(ray(.056,-1.34,-.584,.04,0,[bed])< -2.8)
  // Across the channel a coarse triangle used to interpolate towards
  // +4 m clearance, putting a stripe of dry ground under the water.
  const chain=[.61,.604,.598,.592,.586,.58,.574].map(y=>ray(.55,-1.27,-.53,.43,y,slopes))
  assert.ok(chain[0]>0&&chain.at(-1)<-.4)
  for(let i=1;i<chain.length;i++)assert.ok(chain[i]<chain[i-1])
})

test('the line of spray below the stepped falls follows the sloping river surface',()=>{
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const down=new T.Vector3(0,-1,0)
  assert.ok(terracePool(-9)-terracePool(9)>1.2)
  for(const portable of [false,true]){
    const stream=[]
    for(let start=RIVER[0]-8;start<RIVER[1]+8;start+=80){
      if(Math.abs(start+40-terraces.s)<60)stream.push(flowSurface(material,portable,start,start+80,false))
    }
    for(let u=-9;u<=9;u+=.25){
      const top=lipPoint(terraces,u,0,terraces.reach)
      const ray=new T.Raycaster(new T.Vector3(...top),down)
      const [hit]=ray.intersectObjects(stream)
      assert.ok(hit&&Math.abs(hit.point.y-terracePool(u))<.09)
    }
  }
})

test('water from the wheel clears both rendered verges and crosses the road into the river',()=>{
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const down=new T.Vector3(0,-1,0)
  for(const portable of [false,true]){
    const road=[2000,2080].map(s=>new T.Mesh(buildSection(s,portable).geometry.road,material))
    const race=curtain(millrace,material,portable)
    for(const lane of [0,.45,-.45]){
      let prev=-1,h=Infinity
      for(let i=73;i>=-55;i--){
        const x=i*.1,s=raceStation(x),p=racePoint(x,lane)
        const origin=new T.Vector3(...p)
        origin.y+=1.2
        const ray=new T.Raycaster(origin,down)
        const [ground]=ray.intersectObjects(road)
        // The plunging jet intersects the trough beneath the paddles.
        // Follow the channel's time coordinate through that overlap.
        const run=ray.intersectObject(race).find(hit=>race.geometry.attributes.color.getZ(hit.face.a)>2)
        assert.ok(run&&ground&&run.point.y>ground.point.y,`flow blocked at ${x} m, portable=${portable}`)
        assert.ok(run.uv.y>prev,'the current must run towards the river')
        prev=run.uv.y
        if(!lane){
          assert.ok(p[1]<h)
          h=p[1]
          if(Math.abs(x)<2.9){
            assert.ok(run.point.y-ground.point.y<.13)
            assert.ok(tireMoisture(s,x).puddle>.9)
          }
          if(i===-55)assert.ok(h<streamY(s)-.4)
        }
      }
    }
  }
})

test('the Millrace Bend approach opens onto the whole channel above the portrait tour controls',()=>{
  const wheel=[millrace.x,millrace.y,millrace.z]
  for(const t of [.94,.97,1]){
    const p=tourPose(11,t,17)
    const cam=new T.PerspectiveCamera(p.tour.fov,9/21,.12,23000)
    cam.position.fromArray(p.tour.eye)
    cam.rotation.set(p.pitch,-p.heading,0,'YXZ')
    cam.updateMatrixWorld()
    for(const point of [wheel,racePoint(6.6),racePoint(0),racePoint(-5.1)]){
      const {x,y,z}=new T.Vector3(...point).project(cam)
      assert.ok(Math.abs(x)<.89&&y>-.32&&y<.8&&Math.abs(z)<1)
    }
  }
})

test('the filtered elevation survey detects the nearer pool in front of a dry bank',async()=>{
  const {west,north,width,length,ppm,tile,datum,units}=channel
  const img=await loadImage(read(new URL('../dist/assets/'+riverAsset,import.meta.url)))
  const ctx=createCanvas(img.width,img.height).getContext('2d')
  ctx.drawImage(img,0,0)
  const cols=width*ppm-tile-4
  const pixels=ctx.getImageData(tile+4,length*ppm+1,cols,tile).data
  const level=i=>datum+(256*pixels[i*4+1]+pixels[i*4+2])/units
  const surface=(x,z)=>{
    const u=(x-west)/width*cols-.5,v=(-z-north)/length*tile-.5
    const i=Math.floor(v)*cols+Math.floor(u),a=u%1,b=v%1
    const row=k=>level(k)*(1-a)+level(k+1)*a
    return row(i)*(1-b)+row(i+cols)*b
  }
  for(const s of [1846,1927,2003,2076,2094,2188,2251]){
    assert.ok(Math.abs(surface(...bankXZ(line(s),-11))-streamY(s))<.04)
  }
  // Looking downstream from stop 12 at 2.4x. The visible bank lies
  // just above its own water level, but the sightline crosses a pool.
  const eye=new T.Vector3(...tourPose(11,.056,17).tour.eye)
  const bank=new T.Vector3(-76.365,-284.021,-1927.172)
  const depth=t=>{
    const p=eye.clone().lerp(bank,t)
    return surface(p.x,p.z)-p.y
  }
  assert.ok(depth(1)<.05)
  assert.ok(depth(.53)>.34&&depth(.75)>.34)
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
  const [mx,,mz]=racePoint(-5.1),[tx,,tz]=impact(terraces)
  assert.ok(at(mx,mz).foam>.65,'mill outflow must disturb the receiving water')
  assert.ok(at(tx,tz).foam>.5,'the last drop should churn the pool at its foot')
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
