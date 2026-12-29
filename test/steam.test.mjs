import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.location={search:'?track=blacktide'}
const {steamBed,steamSources}=await import('../src/runtime/steam.js')
const {Group,Vector3}=await import('../src/runtime/model-lib.js')
const {springs,vents}=await import('../src/blacktide/wildlife-springs.js')
const {line,pos}=await import('../src/course.js')
const light={}
springs(new Group(),light)

test('steam covers the entire water surface, with local peaks over the bubbles and a dry rim',()=>{
  const pools=light.steam
  assert.equal(pools.length,vents.length)
  const {data,width:n}=steamBed(pools).image
  for(const [i,pool] of pools.entries()){
    const [s,u]=vents[i],center=pos(line(s),u)
    assert.equal(pool.origin.x,center[0])
    assert.equal(pool.origin.z,center[2])
    const read=(x,z,c=0)=>data[4*((n*i+Math.floor(n*(z+1)/2))*n+Math.floor(n*(x+1)/2))+c]
    for(const [j,r] of pool.radii.entries()){
      const a=j*2*Math.PI/pool.radii.length,x=pool.aspect*r*Math.cos(a),z=r*Math.sin(a)
      for(const f of [.12,.45,.83])assert.ok(read(f*x,f*z)>230)
      assert.equal(read(1.09*x,1.09*z),0)
    }
    const hot=pool.cells.filter(([x,z])=>Math.hypot(x,z)>.25&&read(x,z,1)>155)
    assert.ok(hot.length>=3,'boiling confined to the middle')
  }
})

test('camera moves reorder nearby steam volumes while retaining their surface maps',()=>{
  const sources=[10,-25,220].map(x=>({origin:new Vector3(x,0,0)}))
  const data=new Float32Array(12)
  assert.equal(steamSources(sources,new Vector3(),data),2)
  assert.deepEqual([...data.slice(0,8)],[10,0,0,0,-25,0,0,1])
  assert.equal(steamSources(sources,new Vector3(-20,1,0),data),2)
  assert.deepEqual([...data.slice(0,8)],[-5,-1,0,1,30,-1,0,0])
  assert.equal(steamSources(sources,new Vector3(525,0,0),data),0)
})
