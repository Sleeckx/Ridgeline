import assert from 'node:assert/strict'
import {Raycaster} from 'three'
import {Matrix4,Vector3} from '../src/runtime/model-lib.js'
import {line,LENGTH} from '../src/course.js'

const eyes=[],ray=new Raycaster()
for(let s=-10;s<=LENGTH+90;s+=3){
  const {x,h,z}=line(s)
  eyes.push(new Vector3(x,h+1.6,z))
}

// A single wall can fill the rider's view even when it's a small fraction
// of the cliff. Estimate solid angle from projected area / distance².
// Ignore narrow basalt joints, buried faces and small or distant facets.
function oversizedWall({normal,area,sum,low,high},banks){
  if(area<12||area<2*high.distanceTo(low))return false
  const center=sum.divideScalar(area),delta=new Vector3()
  for(const eye of eyes){
    if(eye.y-center.y>2.5)continue
    const d2=delta.subVectors(eye,center).lengthSq()
    if(d2*.11>=area||area*normal.dot(delta)<=.11*d2*Math.sqrt(d2))continue
    // Buttresses extend into the hillside. Ignore their buried portions.
    ray.set(eye,delta.normalize().negate())
    ray.far=Math.sqrt(d2)-.1
    if(!ray.intersectObjects(banks,false).length)return true
  }
  return false
}

// Weld UV islands and hard-normal seams before separating a batch into
// connected formations. Work in metres, including parent/instance scale.
function components(geometry,matrix){
  const {position:p}=geometry.attributes,index=geometry.index
  const length=index?.count??p.count
  assert.ok(p.itemSize===3&&length&&length%3===0,'Invalid rock geometry')
  const points=[],weld=new Map(),parent=[],ids=new Uint32Array(p.count)
  for(let i=0;i<p.count;i++){
    const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(matrix)
    if(!Number.isFinite(v.x+v.y+v.z))assert.fail('Non-finite rock vertex')
    const key=[v.x,v.y,v.z].map(x=>Math.round(x*1e4)).join(',')
    if(!weld.has(key)){
      weld.set(key,points.length)
      parent.push(points.length)
      points.push(v)
    }
    ids[i]=weld.get(key)
  }
  function root(i){
    while(i!==parent[i])i=parent[i]=parent[parent[i]]
    return i
  }
  const id=i=>ids[index?index.getX(i):i]
  for(let i=0;i<length;i+=3){
    const a=root(id(i))
    parent[root(id(i+1))]=a
    parent[root(id(i+2))]=a
  }
  const bodies=new Map()
  for(let i=0;i<points.length;i++){
    const k=root(i)
    if(!bodies.has(k))bodies.set(k,{vertices:[],tris:[]})
    bodies.get(k).vertices.push(points[i])
  }
  for(let i=0;i<length;i+=3){
    bodies.get(root(id(i))).tris.push(points[id(i)],points[id(i+1)],points[id(i+2)])
  }
  return bodies.values()
}

// Compute areas from actual triangles, ignoring the supplied shading
// normals. Subdividing a rectangular wall does not break up its plane.
function facets(tris,banks){
  const groups=[],edge=new Vector3()
  let total=0
  for(let i=0;i<tris.length;i+=3){
    const a=tris[i],b=tris[i+1],c=tris[i+2]
    const normal=new Vector3().subVectors(b,a).cross(edge.subVectors(c,a))
    const area=normal.length()*.5
    if(area<1e-8)continue
    normal.multiplyScalar(.5/area)
    total+=area
    // Merge near-planar triangles within four degrees and ten centimetres.
    // This also catches a rectangle with a slightly twisted diagonal.
    const center=new Vector3().copy(a).add(b).add(c).divideScalar(3)
    let plane=groups.find(g=>g.normal.dot(normal)>.99756&&Math.abs(g.normal.dot(center)-g.offset)<.10)
    if(!plane){
      plane={normal,area:0,offset:normal.dot(a),sum:new Vector3(),low:a.clone(),high:a.clone()}
      groups.push(plane)
    }
    plane.area+=area
    plane.sum.addScaledVector(center,area)
    plane.low.min(b).min(c).min(a)
    plane.high.max(b).max(c).max(a)
  }
  assert.ok(total>0,'Collapsed rock formation')
  groups.sort((a,b)=>b.area-a.area)
  // An extrusion's caps are parallel and every side is perpendicular to
  // the same axis. Try both a cap and the intersection of two side planes.
  const main=groups[0].normal,axes=[main]
  const other=groups.find(g=>Math.abs(g.normal.dot(main))<.94)
  if(other)axes.push(new Vector3().crossVectors(main,other.normal).normalize())
  let straight=0
  for(const axis of axes){
    let area=0
    for(const g of groups){
      const d=Math.abs(g.normal.dot(axis))
      if(d<.025||d>.99968)area+=g.area
    }
    straight=Math.max(straight,area/total)
  }
  const wall=groups.find(g=>oversizedWall(g,banks))
  return {straight,flat:groups[0].area/total,area:groups[0].area,wall}
}

// Compare the entire sorted radial profile. Translation, rotation, uniform
// scale and reordering the mesh indices leave this signature unchanged.
function duplicates(vertices,center,profiles){
  const distances=vertices.map(v=>v.distanceTo(center)).sort((a,b)=>a-b)
  const radius=distances.at(-1),n=distances.length
  for(let i=0;i<n;i++)distances[i]/=radius
  if(!profiles.has(n))profiles.set(n,[])
  const group=profiles.get(n)
  const match=group.find(g=>g.profile.every((d,i)=>Math.abs(d-distances[i])<.0005))
  if(match)return ++match.count
  group.push({profile:distances,count:1})
  return 1
}

export function inspectRocks(scene,sections,{rockForms=false}={}){
  const meshes=new Set(),materials=new Set(),profiles=new Map(),issues=[]
  const summary={meshes:0,forms:0,large:0,flat:0,straight:0,sparse:0,issues}
  const banks=sections.flatMap(section=>section.banks??[])
  for(const bank of banks)bank.updateWorldMatrix(true,false)
  // Check all detail geometry, including hidden and untagged batches.
  // The other non-ribbon terrain in the scene may live outside sections.
  const add=mesh=>{
    if(!mesh.isMesh||mesh.userData.rockForm===false)return
    meshes.add(mesh)
    if(mesh.userData.rockForm)materials.add(mesh.material)
  }
  scene.traverse(m=>{if(m.userData.rockForm||!m.geometry?.userData.columns)add(m)})
  for(const section of sections)for(const m of section.detail??[])m.traverse(add)
  const instance=new Matrix4()
  for(const mesh of meshes){
    if(!rockForms&&!materials.has(mesh.material))continue
    mesh.updateWorldMatrix(true,false)
    summary.meshes++
    for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
      if(mesh.isInstancedMesh)mesh.getMatrixAt(i,instance)
      const matrix=mesh.isInstancedMesh?instance.premultiply(mesh.matrixWorld):mesh.matrixWorld
      for(const {vertices,tris} of components(mesh.geometry,matrix)){
        if(!tris.length)continue
        summary.forms++
        const low=vertices[0].clone(),high=low.clone(),center=new Vector3()
        for(const v of vertices){low.min(v);high.max(v);center.add(v)}
        center.divideScalar(vertices.length)
        const size=high.sub(low),span=Math.max(size.x,size.y,size.z)
        if(span<2.5)continue
        summary.large++
        const {flat,straight,area,wall}=facets(tris,banks)
        const report=reason=>issues.push((mesh.name||'Unnamed terrain')+' near '+center.toArray().map(Math.round).join(', ')+' — '+reason)
        if(straight>.985)report('box or regular prism')
        if(flat>.5&&area>6)report('unbroken planar face')
        if(wall)report('oversized near-planar wall of '+wall.area.toFixed(1)+' m² facing the course')
        if(duplicates(vertices,center,profiles)===3)report('copied formation')
        if(flat>.28&&area>6)summary.flat++
        if(straight>.8)summary.straight++
        if(tris.length<22*3)summary.sparse++
      }
    }
  }
  return summary
}

export function checkRocks(scene,sections,pack={}){
  const result=inspectRocks(scene,sections,pack)
  const {large,issues}=result
  if(pack.rockForms)assert.ok(result.forms>0,'No rock formations checked')
  assert.ok(!issues.length,issues.length+' invalid formations\n'+issues.slice(0,6).join('\n'))
  assert.ok(result.straight<=Math.max(3,large*.1),'Repeated straight extrusions')
  assert.ok(result.flat<=Math.max(3,large*.1),'Too many large unbroken planar faces')
  assert.ok(result.sparse<=Math.max(3,large*.1),'Too many low-detail large rocks')
  return result
}
