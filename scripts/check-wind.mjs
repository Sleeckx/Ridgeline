import assert from 'node:assert/strict'

const id=process.argv[2]
globalThis.location={search:'?track='+encodeURIComponent(id)}
const {track}=await import('../src/tracks.js')
assert.ok(track.id===id&&track.load,'Expected a registered course pack ID')
const {layout}=await track.load()
assert.ok(layout?.flags?.length,id+' must export its flag layout')
const {Group,MeshStandardMaterial}=await import('../src/runtime/model-lib.js')
const {Batch,pole,beam}=await import('../src/runtime/renderer.js')
const {dressCourse}=await import('../src/runtime/course-dressing.js')
const {localWeather}=await import('../src/runtime/track-environment.js')
const {line}=await import('../src/course.js')
const {windSlope,windX,windZ}=await import('../src/wind.js')
const {windVertex}=await import('../src/portable-sun.js')

const weather=localWeather(),root=new Group(),flag=new MeshStandardMaterial({name:'flag'})
dressCourse(root,{Batch,pole,beam,materials:{flag},portable:true},layout)
const stations=layout.flags.toSorted((a,b)=>a-b)
let count=0
root.traverse(mesh=>{
  if(mesh.material!==flag)return
  const {position,uv,bend}=mesh.geometry.attributes
  assert.equal(bend.count,position.count)
  let x0,z0,row,side,frames,freeEdge=false
  const moving=[]
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i),m=bend.getX(i)
    if(m===0&&uv.getY(i)===0){
      if(row)assert.ok(freeEdge,'Missing free edge at '+row.s)
      freeEdge=false
      row=line(stations[Math.floor(count/2)])
      side=count%2?1:-1
      count++
      x0=x;z0=z
      assert.ok(Math.abs((x-row.x)*row.n-(z-row.z)*row.c)<.001,'Misplaced mast at '+row.s)
      frames=[0,.73,3.59,14.4,87].map(t=>weather({s:row.s,u:0},{x,y,z},t,'High'))
      let prev
      for(const {wind:[wx,wz],cloudOffset:[u,v]} of frames){
        assert.ok(wx>0&&Math.abs(wz-wx*windSlope)<1e-9)
        // Offsets translate the sampling coordinates against the wind.
        if(prev)assert.ok(u<prev[0]&&Math.abs((v-prev[1])*wx-(u-prev[0])*wz)<1e-9)
        prev=[u,v]
      }
      assert.notEqual(frames[0].wind[0],frames[1].wind[0])
    }
    assert.ok(m>=0&&m<=1)
    if(m===1){
      freeEdge=true
      const dx=x-x0,dz=z-z0
      assert.ok(dx*windX+dz*windZ>.88&&Math.abs(dx*windZ-dz*windX)<.085,'Rotated flag at '+row.s)
    }
    for(const {time,wind:[wx,wz]} of frames){
      const [a,b,c]=windVertex(x,y,z,m,true,time,wx+.36,moving)
      if(!m)assert.ok(a===x0&&b===y&&c===z0,'Detached cloth at '+row.s)
      else if(!((a-x0)*wx+(c-z0)*wz>0))assert.fail('Upwind cloth at '+row.s)
      if(!(side*((a-row.x)*row.c+(c-row.z)*row.n)>row.w))assert.fail('Cloth over road at '+row.s)
    }
  }
  assert.ok(freeEdge,'Missing free edge on last flag')
})
assert.equal(count,2*stations.length,'Each flag station must have both banks')
console.log(id+' passed wind checks for '+count+' flags')
