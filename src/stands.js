import * as T from 'three/webgpu'
import {clamp,pos,smooth,mix} from './course.js'
import {conifer} from './conifers.js'
import {granite} from './granite.js'
const {abs,sin,cos,max,min,sqrt,floor}=Math

function instance(record,tree){
  const {w,h,d,r,u,yaw}=record
  const loc=pos(r,u)
  const [x,y,z]=loc
  const i=tree?record.species:floor(abs(67*x+19*z))%4
  const scale=tree?[w/4.03,h/12,w/4.03]:[w,h,d]
  const angle=tree?yaw+x*.937+z*.27:yaw
  const matrix=new T.Matrix4().makeRotationY(angle)
  matrix.scale(new T.Vector3(...scale))
  // Embed at least 15% of each stone. Trunks have flared underground roots.
  matrix.setPosition(x,tree?y-.08:y-.18*h,z)
  const radius=tree?sqrt(h*h+w*w)*.59:max(w,h,d)*1.32
  const sphere=new T.Sphere(new T.Vector3(x,tree?y+h*.49:y,z),radius)
  const value=tree?record.light:record.tone
  const tint=new T.Color(value,value*(.97+.052*cos(x)),value*(.986+.04*sin(z*.828)))
  return {sphere,variant:i,tree,radius,matrix,tint}
}
export function localInstances(items){
  return items.trees.map(t=>instance(t,true)).concat(items.stones.map(t=>instance(t,false)))
}
export function createStands(scene,mats,portable){
  const all=[],group=new T.Group()
  const frustum=new T.Frustum(),vp=new T.Matrix4(),color=new T.Color()
  let triangles=0,visible=0
  const sight=new T.Line3(),nearest=new T.Vector3()
  function obscures(camera,row){
    sight.set(camera.position,camera.userData.subject)
    sight.closestPointToPoint(row.sphere.center,true,nearest)
    const [x,y,z]=row.matrix.elements.slice(12,15)
    const dx=nearest.x-x,dz=nearest.z-z
    if(row.tree){
      if(nearest.y>y+row.radius*1.85||nearest.y<y-.31)return false
      return dx*dx+dz*dz<(row.radius*.35+.49)**2
    }
    return row.radius>.4&&nearest.distanceToSquared(row.sphere.center)<(row.radius*.77+.37)**2
  }
  function bucket(geometry,material,capacity){
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0,color)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false;mesh.visible=false
    mesh.layers.enable(1);mesh.count=0
    mesh.renderOrder=material.name==='bough'?200:75
    group.add(mesh);all.push(mesh)
    return mesh
  }
  function types(fn,cap){
    return Array.from({length:4},(_,i)=>[0,1,2].map(lod=>{
      const models=fn(i,lod)
      return Object.keys(models).map(name=>bucket(models[name],mats[name],cap))
    }))
  }
  const woods=types(conifer,352),rocks=types(granite,512)
  scene.add(group)
  function update(groups,camera,quality){
    camera.updateMatrixWorld()
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(vp,camera.coordinateSystem)
    const level=portable?.48:quality==='Speed'?.69:quality==='High'?1.16:.91
    triangles=0;visible=0
    for(const mesh of all)mesh.count=0
    for(const slab of groups){
      if(!slab.visible)continue
      for(const row of slab.userData.instances){
        const {sphere,tree,radius,matrix,tint,variant}=row
        if(!frustum.intersectsSphere(sphere))continue
        if(camera.userData.subject&&obscures(camera,row))continue
        const dist=sphere.center.distanceTo(camera.position)
        if(dist>(tree?197:115)+radius)continue
        const size=level*radius/max(1,dist)
        if(size<(tree?.006:.0033))continue
        const lod=tree?(size>.286?0:size>.089?1:2):(size>.166?0:size>.048?1:2)
        for(const mesh of (tree?woods:rocks)[variant][lod]){
          if(mesh.count>=mesh.instanceMatrix.count)continue
          mesh.setMatrixAt(mesh.count,matrix)
          mesh.setColorAt(mesh.count++,tint)
        }
        visible++
      }
    }
    for(const mesh of all){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
      triangles+=mesh.geometry.index.count*mesh.count/3
    }
  }
  return {group,update,get triangles(){return triangles},get visible(){return visible}}
}
