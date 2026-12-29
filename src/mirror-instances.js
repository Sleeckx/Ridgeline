import {Da as Matrix4, Ta as Frustum, xa as Vector3} from './runtime/landscape.js'

// Each stand has a fixed profile and fresh, world-space instances every
// frame. Include both ends of the rock shader's parentRock interpolation.
function profile(mesh){
  const geometry=mesh.geometry,attrs=geometry.attributes
  const tree=attrs.treeVisibility,stone=attrs.stoneBasis?.data
  if(!tree && !(stone && attrs.stoneScale?.data===stone && attrs.waterline?.data===stone))return
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  const box=geometry.boundingBox.clone(),p=new Vector3()
  const parent=attrs.parentRock,bend=attrs.bend
  if(parent)for(let i=0;i<parent.count;i++)box.expandByPoint(p.fromBufferAttribute(parent,i))
  // Bough sway is applied in world space. Its displacement is bounded by
  // bend * 1.48 * .143 * (1.03 + .36) * hypot(.81,.31) < bend * .26.
  let sway=0
  if(bend)for(let i=0;i<bend.count;i++)sway=Math.max(sway,Math.abs(bend.getX(i)))
  return {
    mesh,count:0,center:box.getCenter(p),half:box.getSize(new Vector3()).multiplyScalar(.5),
    margin:.035+sway*.28,matrix:mesh.instanceMatrix.array,color:mesh.instanceColor.array,
    extra:tree?tree.array:stone.array,stride:tree?1:stone.stride
  }
}

function intersects(batch,index,planes){
  const m=batch.matrix,k=index*16,c=batch.center,h=batch.half
  const x=m[k+12]+m[k]*c.x+m[k+4]*c.y+m[k+8]*c.z
  const y=m[k+13]+m[k+1]*c.x+m[k+5]*c.y+m[k+9]*c.z
  const z=m[k+14]+m[k+2]*c.x+m[k+6]*c.y+m[k+10]*c.z
  for(let i=0;i<6;i++){
    const p=planes[i],n=p.normal
    const d=n.x*x+n.y*y+n.z*z+p.constant+batch.margin
    if(d>=0)continue
    // Project the three transformed half axes onto the separating plane.
    const r=Math.abs(n.x*m[k]+n.y*m[k+1]+n.z*m[k+2])*h.x
           +Math.abs(n.x*m[k+4]+n.y*m[k+5]+n.z*m[k+6])*h.y
           +Math.abs(n.x*m[k+8]+n.y*m[k+9]+n.z*m[k+10])*h.z
    if(d < -r)return false
  }
  return true
}

function swap(data,stride,a,b){
  let i=a*stride,j=b*stride
  for(let end=i+stride;i<end;i++,j++){
    const t=data[i]
    data[i]=data[j]
    data[j]=t
  }
}

// Partition before the frame's first upload. The mirror draws the prefix.
// The main view draws the entire same buffer, with no second upload.
function partition(batch,planes){
  const cache=batch.mesh.instanceData
  let i=0,end=batch.count,reordered=false
  while(i<end){
    if(intersects(batch,i,planes)){i++;continue}
    do {end--} while(i<end && !intersects(batch,end,planes))
    if(i===end)break
    // The survey caches transforms by slot between frames. Keep that
    // identity attached to its record when the reflection camera moves.
    if(cache){swap(cache.keys,1,i,end);reordered=true}
    swap(batch.matrix,16,i,end)
    swap(batch.color,3,i,end)
    swap(batch.extra,batch.stride,i,end)
    i++
  }
  if(reordered)cache.reorder(batch.count)
  return end
}

export function mirrorInstances(group){
  const batches=[],clip=new Matrix4(),frustum=new Frustum()
  for(const mesh of group.children){
    if(!mesh.isInstancedMesh || mesh.castShadow || !mesh.instanceColor ||
       !mesh.layers.isEnabled(0) || !mesh.layers.isEnabled(1))continue
    const batch=profile(mesh)
    if(batch)batches.push(batch)
  }
  function limit(camera){
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
    for(let i=0;i<batches.length;i++){
      const batch=batches[i],mesh=batch.mesh
      if(!mesh.visible || !mesh.count)continue
      batch.count=mesh.count
      mesh.count=partition(batch,frustum.planes)
      mesh.visible=mesh.count>0
    }
  }
  function restore(){
    for(let i=0;i<batches.length;i++){
      const batch=batches[i]
      if(!batch.count)continue
      batch.mesh.count=batch.count
      batch.mesh.visible=true
      batch.count=0
    }
  }
  return {limit,restore}
}
