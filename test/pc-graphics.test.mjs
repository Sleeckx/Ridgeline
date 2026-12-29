import test from 'node:test'
import assert from 'node:assert/strict'
import {initialGraphics, mirrorSize, ultraPixels} from '../src/pc-graphics.js'
import {presentation} from '../src/presentation.js'
import {waterMirrors,waterMaterials} from '../src/runtime/renderer.js'
import {$a as PerspectiveCamera, U as lake, Aa as Texture, Ha as Scene, jb as uniform} from '../src/runtime/landscape.js'
import {raceFlag} from '../src/course-flags.js'

test('Ultra becomes the default and later preset changes persist',()=>{
  for(const quality of [undefined,'Auto','High','Detail'])assert.equal(initialGraphics({quality}),'Ultra')
  assert.equal(initialGraphics({quality:'Speed'}),'Speed')
  for(const quality of ['Ultra','High','Speed','Auto'])assert.equal(initialGraphics({quality,pcGraphics:true}),quality)
})

test('Ultra supersamples HD and maintains aspect at large and ultrawide sizes',()=>{
  const canvas=presentation({})
  for(const [w,h] of [[1920,1080],[2560,1440],[3440,1440],[3840,2160],[1440,2560],[7680,2160]]){
    canvas.request(w,h,2,'Ultra')
    assert.ok(canvas.width*canvas.height<=ultraPixels)
    assert.ok(Math.abs(canvas.width/canvas.height-w/h)<.003)
    if(w===1920)assert.deepEqual([canvas.width,canvas.height],[3840,2160])
  }
  assert.deepEqual(mirrorSize(5760,2160,'Ultra',false),[4096,1536])
  const portable=presentation({software:true})
  portable.request(3840,2160,2,'Ultra')
  assert.ok(portable.width*portable.height<=660000)
})

test('real water shader collection covers all three types of moving water',()=>{
  const map=new Texture()
  const materials=waterMaterials({time:uniform(.25)}, {}, map,map,map,map)
  for(const name of ['lake','river','spill']){
    assert.equal(materials[name].name,name)
    assert.ok(materials[name].positionNode.isNode)
    assert.ok(materials[name].fragmentNode.isNode)
  }
})

for(const webGPU of [true,false]){
  test('Ultra captures 4K reflections on every frame with '+(webGPU?'WebGPU':'WebGL 2'),()=>{
    const scene=new Scene(),camera=new PerspectiveCamera(65,16/9,.18,23000)
    const coordinateSystem=webGPU?2001:2000
    camera.coordinateSystem=coordinateSystem
    camera.position.set(0,lake+8,0)
    camera.lookAt(0,lake,-40)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    let target=null,frames=0
    const mirror=waterMirrors({
      backend:{isWebGPUBackend:webGPU,isWebGLBackend:!webGPU},
      coordinateSystem,getRenderTarget:()=>target,setRenderTarget:t=>target=t,
      render(world,reflected){
        assert.equal(world,scene)
        assert.deepEqual([target.width,target.height],[3840,2160])
        assert.ok(Math.abs(reflected.position.y-lake+8)<1e-4)
        const clipY=y=>camera.position.clone().set(0,y,-40).project(reflected).z
        const near=webGPU?0:-1
        assert.ok(clipY(lake+1)>near)
        assert.ok(clipY(lake-1)<near)
        frames++
      }
    },scene,camera,{},new Texture())
    const field=new Float32Array(192)
    const snap={eye:camera.position.toArray(),station:1322,quality:'Ultra',basinVisible:true,
      ridgeSlopes:field,silhouetteRidgeHeights:field,ridgeDistances:field}
    for(let i=0;i<60;i++)assert.equal(mirror.update(snap,3840,2160),true)
    assert.equal(frames,60)
    assert.equal(target,null)
    assert.equal(mirror.update({...snap,basinVisible:false},3840,2160),false)
    assert.equal(mirror.target,null)
  })
}

test('flags have curved seams, fixed mast edges and mirrored right and left fabrics',()=>{
  for(const side of [-1,1]){
    const points=[]
    const batch={point(p,u,v){return points.push([...p,u,v])-1},idx:[],bend:[]}
    raceFlag(batch,[0,0,0],{c:1,n:0},side,3.8)
    assert.ok(points.length>300)
    assert.ok(points.some(p=>Math.abs(p[2])>.045))
    assert.ok(batch.idx.every(k=>k>=0&&k<points.length))
    points.forEach(([x,y,z,u],i)=>{
      if(x===0)assert.equal(batch.bend[i],0)
      if(batch.bend[i]===1)assert.equal(u,side>0?1:0)
    })
  }
})
