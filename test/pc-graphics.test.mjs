import test from 'node:test'
import assert from 'node:assert/strict'
import {initialGraphics, mirrorSize, ultraPixels} from '../src/pc-graphics.js'
import {presentation} from '../src/presentation.js'
import {waterMirrors,waterMaterials} from '../src/runtime/renderer.js'
import {$a as PerspectiveCamera, U as lake, Aa as Texture, Ha as Scene, jb as uniform} from '../src/runtime/landscape.js'
import {placeFlag} from '../src/course-flags.js'
import {windX,windZ,valleyWind} from '../src/wind.js'
import {windVertex} from '../src/portable-sun.js'
import {line,pos} from '../src/course.js'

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

test('paired flags share the valley wind through turns and stay attached above the bank',()=>{
  const moving=[]
  for(const s of [13,86,199,481,904,1186,1891,2032,2173,2436,2489]){
    const row=line(s)
    for(const side of [-1,1]){
      const points=[],poles=[]
      const flag={point(p,u,v){return points.push([...p,u,v])-1},idx:[],bend:[]}
      const pole=(_,r,u,radius,start,end)=>poles.push({base:pos(r,u),start,end})
      const bank=(r,u)=>pos(r,u,pos(r,u)[1]-1.4)
      placeFlag({flag},row,side*(row.w+(s>2400?.51:.64)),3.37,pole,pos,bank)
      const [x0,y0,z0]=poles[0].base
      assert.ok(poles[0].start < -1.4)
      assert.ok(points.length>300&&flag.idx.every(k=>k>=0&&k<points.length))
      assert.ok(points.some(([x,y,z])=>Math.abs((z-z0)*windX-(x-x0)*windZ)>.045))
      let excursion=0
      points.forEach(([x,y,z,u],i)=>{
        assert.equal(flag.bend[i],u)
        for(const t of [0,.5,1.3,3.8,13,57.8,74.1]){
          const [wx,wz]=valleyWind(t)
          windVertex(x,y,z,u,true,t,wx+.36,moving)
          const [X,Y,Z]=moving
          if(!u)assert.deepEqual([X,Y,Z],[x0,y,z0])
          else assert.ok((X-x0)*wx+(Z-z0)*wz>0)
          assert.ok(side*((X-row.x)*row.c+(Z-row.z)*row.n)>row.w)
          assert.ok(Y>y0&&Y<y0+poles[0].end)
          excursion=Math.max(excursion,Math.abs(Z-z))
        }
      })
      assert.ok(excursion>.05)
    }
  }
})
