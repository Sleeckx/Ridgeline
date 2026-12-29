import {BufferGeometry,Float32BufferAttribute} from './runtime/model-lib.js'
import {Pa as Mesh,La as Sphere,db as Fn,Cb as attribute,Jb as positionLocal,
  normalLocal,transformNormal,buffer} from './runtime/landscape.js'

// All rigid components share the same paint shader. Keep the rest coordinates
// intact for fabric and metal grain. Deform in the vertex shader so the sun,
// mirrored camera and player all see the same pose from one matrix palette.
export function batchRig(group,material,flexible){
  const rigid=group.children.filter(part=>!flexible.includes(part))
  const count=rigid.reduce((n,part)=>n+part.geometry.attributes.position.count,0)
  const geometry=new BufferGeometry()
  const joint=new Float32BufferAttribute(count,1)
  geometry.setAttribute('joint',joint)
  for(const [name,size] of Object.entries({position:3,normal:3,color:3,uv:2})){
    geometry.setAttribute(name,new Float32BufferAttribute(count*size,size))
  }
  let offset=0
  const indices=[]
  for(const [id,part] of rigid.entries()){
    const source=part.geometry
    for(const [name,attr] of Object.entries(source.attributes)){
      geometry.attributes[name].array.set(attr.array,offset*attr.itemSize)
    }
    for(const index of source.index.array)indices.push(index+offset)
    const end=offset+source.attributes.position.count
    joint.array.fill(id,offset,end)
    offset=end
  }
  geometry.setIndex(indices)
  const matrices=new Float32Array(rigid.length*16)
  const palette=buffer(matrices,'mat4',rigid.length)
  const surface=material.clone()
  surface.positionNode=Fn(()=>{
    const transform=palette.element(attribute('joint','float').toUint())
    normalLocal.assign(transformNormal(normalLocal,transform))
    return transform.mul(positionLocal).xyz
  })()
  const mesh=new Mesh(geometry,surface)
  mesh.name='Rider and chassis'
  mesh.layers.mask=rigid[0].layers.mask
  mesh.castShadow=mesh.receiveShadow=true
  group.remove(...rigid)
  group.add(mesh)

  // The rest-space bounds are meaningless after posing. All meshes have
  // identity world matrices and share a conservative moving world sphere.
  const bounds=new Sphere()
  bounds.radius=2.75
  for(const part of group.children){
    part.boundingSphere=bounds
    part.frustumCulled=true
  }
  return bike=>{
    bounds.center.setFromMatrixPosition(bike)
    bounds.center.y+=.99
    for(let i=0;i<rigid.length;i++)matrices.set(rigid[i].instanceMatrix.array,i*16)
  }
}
