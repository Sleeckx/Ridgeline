import {readFileSync as read} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {unpackMassif} from '../src/alps.js'
import {outerRange,skirt,rangeDetail} from '../src/massif.js'
import {buildSection,sectionGroup,warmLandmarks} from '../src/track.js'
import {line} from '../src/course.js'
import {tourPose} from '../src/tour.js'
import {terrainWindows} from '../src/terrain-window.js'
import {flowSurface} from '../src/tarn.js'

function prepare(...meshes){
  const scene=new T.Scene()
  scene.add(...meshes)
  scene.onBeforeRender=terrainWindows(scene)
}

// Independently classify each vertex in homogeneous clip space. An omitted
// triangle must have all three vertices beyond the same clipping plane.
function checkWindow(mesh,camera){
  const g=mesh.geometry,r=mesh.userData.range
  const first=r?.distant?r.full:0,total=r?(r.distant?r.far:r.full):g.index.count
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  mesh.parent.onBeforeRender(null,null,camera)
  const {start,count}=g.drawRange
  assert.equal(mesh.visible,count>0)
  assert.ok(start>=first&&count>=0&&start+count<=first+total)
  assert.ok(start%3===0&&count%3===0)
  const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const point=new T.Vector4(),coords=g.attributes.position
  const outside=new Uint8Array(coords.count),ids=g.index.array
  for(let i=0;i<coords.count;i++){
    const {x,y,z,w}=point.set(coords.getX(i),coords.getY(i),coords.getZ(i),1).applyMatrix4(vp)
    const near=camera.coordinateSystem===T.WebGPUCoordinateSystem?0:-w
    outside[i]=(x < -w)|((x>w)<<1)|((y < -w)<<2)|((y>w)<<3)|((z<near)<<4)|((z>w)<<5)
  }
  for(let i=first;i<first+total;i+=3){
    if(i>=start&&i<start+count)continue
    if(!(outside[ids[i]]&outside[ids[i+1]]&outside[ids[i+2]]))assert.fail('Omitted visible triangle '+i/3)
  }
  return count/total
}
function poses(){
  const camera=new T.PerspectiveCamera(88,.48,.12,23000)
  return (station,turn=0)=>{
    const r=line(station)
    camera.position.set(r.x,r.h+1.6,r.z)
    camera.rotation.set(-.13,-r.a+turn,0,'YXZ')
    return camera
  }
}
test('the mountain ring keeps every original triangle and skips invisible sectors in both camera systems',()=>{
  const field=unpackMassif(new Uint8Array(read('dist/assets/eagle.bin')).buffer)
  const mesh=outerRange(field,new T.MeshBasicMaterial()),pose=poses()
  mesh.material.name='massif'
  prepare(mesh)
  function triangles(ids){
    const keys=[]
    for(let i=0;i<ids.length;i+=3)keys.push(ids[i]*2**32+ids[i+1]*65536+ids[i+2])
    return keys.sort((a,b)=>a-b)
  }
  assert.deepEqual(triangles(mesh.geometry.index.array),triangles(field.indices))
  assert.ok(checkWindow(mesh,pose(0))<.64)
  for(const system of [T.WebGLCoordinateSystem,T.WebGPUCoordinateSystem]){
    for(const [s,yaw] of [[225,-.52],[545,0],[1037,.32],[1340,0],[1832,2],[2400,Math.PI]]){
      const camera=pose(s,yaw)
      camera.coordinateSystem=system
      checkWindow(mesh,camera)
    }
  }
})
test('near and far banks, shelf and road never trim the visible edge when switching views',()=>{
  const material=new T.MeshBasicMaterial(),slopes=skirt(material),pose=poses()
  const {geometry,instances}=buildSection(1280,false)
  const road=sectionGroup({station:1280,geometry:{road:geometry.road},instances},{road:material},false).children[0]
  prepare(...slopes,road)
  for(const s of [0,135,685,980,1277,1348,1950,2337]){
    const camera=pose(s)
    rangeDetail(slopes,s,'Auto')
    for(const mesh of [...slopes,road])checkWindow(mesh,camera)
  }
  for(const index of [3,6,9,11]){
    const p=tourPose(index,.43,5),camera=pose(p.s)
    camera.position.fromArray(p.tour.eye)
    camera.rotation.set(p.pitch,-p.heading,0,'YXZ')
    rangeDetail(slopes,p.s,'High')
    for(const mesh of slopes)checkWindow(mesh,camera)
  }
})
test('a zoomed river view retains all visible water and honours the station gate',()=>{
  const mesh=flowSurface(new T.MeshBasicMaterial(),false,2122,2202,false)
  mesh.userData.watercourse=true
  prepare(mesh)
  let trimmed=false
  for(const system of [T.WebGLCoordinateSystem,T.WebGPUCoordinateSystem]){
    for(const t of [.1,.45,.95]){
      const p=tourPose(12,t,5,0,-.17,2.4)
      const camera=new T.PerspectiveCamera(p.tour.fov,.48,.12,23000)
      camera.coordinateSystem=system
      camera.position.fromArray(p.tour.eye)
      camera.rotation.set(p.pitch,-p.heading,0,'YXZ')
      mesh.visible=true
      const fraction=checkWindow(mesh,camera)
      if(fraction<.75)trimmed=true
      mesh.visible=false
      mesh.parent.onBeforeRender(null,null,camera)
      assert.equal(mesh.visible,false)
    }
  }
  assert.ok(trimmed)
})
test('warmup prepares every tree and granite LOD even if none are visible at the start',async()=>{
  const scene=new T.Scene(),group=new T.Group(),material=new T.MeshBasicMaterial()
  group.userData.stands=true
  scene.add(group)
  for(let i=0;i<4;i++){
    const mesh=new T.Mesh(new T.BufferGeometry(),material)
    mesh.visible=false
    mesh.castShadow=i===3
    group.add(mesh)
  }
  await warmLandmarks(scene,async()=>{
    assert.ok(group.children.slice(0,3).every(m=>m.visible&&!m.frustumCulled))
    assert.ok(!group.children[3].visible)
  })
  assert.ok(group.children.every(m=>!m.visible&&m.frustumCulled))
})
