import test from 'node:test'
import assert from 'node:assert/strict'
import {wheel} from '../src/wheels.js'
import {collectSoil,soilWheel} from '../src/tire.js'
import {sendTrack} from '../src/runtime/index.js'
import {windX,windZ} from '../src/wind.js'

test('dirt accumulates on contact and releases over dry distance',()=>{
  const bike={grounded:true,v:12,rough:0,mud:.74,s:1000,treadSoil:0}
  for(let i=0;i<120;i++)collectSoil(bike,1/120)
  const pickedUp=bike.treadSoil
  assert.ok(pickedUp>.9)
  bike.grounded=false;bike.mud=0
  collectSoil(bike,2)
  assert.equal(bike.treadSoil,pickedUp)
  bike.grounded=true
  collectSoil(bike,3)
  assert.ok(bike.treadSoil<pickedUp&&bike.treadSoil>.4)
  bike.s=540
  collectSoil(bike,7)
  assert.ok(bike.treadSoil<.31)
  assert.equal(bike.mud,0)
})

for(const portable of [false,true])test('tread follows both wheels, leaving rims clean on '+(portable?'software':'GPU'),()=>{
  for(const rear of [false,true]){
    const g=wheel(rear,portable)
    const {position,normal,color,uv}=g.attributes
    for(const a of [position,normal,color,uv])assert.ok(a.array.every(Number.isFinite))
    assert.ok(position.count>8500 && position.count<28672)
    assert.ok(g.index.array.every(i=>i<position.count))
    const {clean,finish}=g.userData.tread
    const metal=color.array.slice(clean.length)
    soilWheel(g,{mud:.75,treadSoil:.95})
    assert.notDeepEqual(color.array.slice(0,clean.length),clean)
    assert.deepEqual(color.array.slice(clean.length),metal)
    assert.ok(uv.getX(15)<finish[30])
    soilWheel(g,{mud:0,treadSoil:0})
    assert.deepEqual(color.array.slice(0,clean.length),clean)
  }
})

// A finely subdivided shoulder must lie on the adjacent coarser line
// even when only some of their vertices coincide.
function checkBoundary(row,other,station){
  for(const p of row){
    let gap=Infinity
    for(let i=1;i<other.length;i++){
      const a=other[i-1],b=other[i]
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
      const x=p[0]-a[0],y=p[1]-a[1],z=p[2]-a[2]
      const t=Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1)))
      gap=Math.min(gap,Math.hypot(x-t*dx,y-t*dy,z-t*dz))
    }
    assert.ok(gap<.001,'road seam at '+station+' m, '+gap+' m gap')
  }
}

for(const portable of [false,true])test('streamed course joints and mesh bounds on '+(portable?'software':'GPU'),()=>{
  let cells=0,flags=0,previous
  sendTrack(portable,({station,pieces})=>{
    cells++
    for(const {name,attributes,index,columns} of pieces){
      const point=attributes.position[0],count=point.length/3
      if(!point.every(Number.isFinite)||!index.every(i=>i<count))assert.fail(name+' at '+station)
      if(!columns)assert.ok(count<=(portable?28672:65535),name+' too large at '+station)
      if(name==='flag'){
        // Every horizontal strip must start at the mast and end downwind
        // in world coordinates, even on the opposite bank or after finish.
        const u=attributes.uv[0],bend=attributes.bend[0]
        let x,z
        for(let i=0;i<count;i++){
          assert.equal(u[2*i],bend[i])
          if(bend[i]===0){
            if(u[2*i+1]===0){
              flags++
              x=point[3*i];z=point[3*i+2]
            }
            assert.equal(point[3*i],x)
            assert.equal(point[3*i+2],z)
          }
          if(bend[i]===1){
            const dx=point[3*i]-x,dz=point[3*i+2]-z
            assert.ok(dx*windX+dz*windZ>.88,'reversed flag at '+station)
            assert.ok(Math.abs(dx*windZ-dz*windX)<.085)
          }
        }
      }
      if(name==='hangers')assert.equal(count%(portable?12:20),0)
      if(name==='strands'){
        assert.equal(index.length%36,0)
        for(let i=0;i<index.length;i+=36){
          const base=index[i+1]
          for(let j=i;j<i+36;j++)assert.ok(index[j]>=base&&index[j]<base+12)
        }
      }
      if(name==='road'){
        const row=offset=>Array.from({length:columns},(_,i)=>point.slice(offset+i*3,offset+i*3+3))
        if(previous){
          const first=row(0)
          checkBoundary(first,previous,station)
          checkBoundary(previous,first,station)
        }
        previous=row(point.length-columns*3)
      }
    }
  })
  assert.equal(cells,33)
  assert.equal(flags,65)
})
