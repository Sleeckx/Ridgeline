import {shoulder} from './shoulders.js'
import * as T from 'three/webgpu'
import {clamp,smooth,mix} from './course.js'
import {conifer} from './conifers.js'
import {larchGold} from './forest.js'
import {granite,stoneDetail} from './granite.js'
import {ridgeVisibility} from './visibility.js'
const {abs,sin,cos,max,min,sqrt,floor}=Math

function instance(record,tree){
  const {w,h,d,r,u,yaw}=record
  const loc=record.root??shoulder(r,u)
  const [x,y,z]=loc
  const i=tree?record.species:floor(abs(67*x+19*z))%4
  const scale=tree?[w/4.03,h/12,w/4.03]:[w,h,d]
  const angle=tree?yaw+x*.937+z*.27:yaw
  const matrix=new T.Matrix4().makeRotationY(angle)
  matrix.scale(new T.Vector3(...scale))
  // Embed at least 15% of each stone. Trunks have flared underground roots.
  matrix.setPosition(x,record.root?y:tree?y-.08-1.5*smooth(10,25,abs(u))-.85*smooth(32,90,abs(u)):y-.18*h,z)
  const radius=tree?sqrt(h*h+w*w)*.61:max(w,h,d)*1.32
  const sphere=new T.Sphere(new T.Vector3(x,tree?y+h*.49:y,z),radius)
  const value=tree?record.light:record.tone
  const tint=new T.Color(value,value*(.97+.052*cos(x)),value*(.986+.04*sin(z*.828)))
  if(tree&&r.s>1760){
    // Deep green pockets survive on the shaded bank between golden larches.
    const gold=larchGold(r.s,x,z)
    tint.r*=1+gold*(1.71+.28*sin(z*.19));tint.g*=1+gold*.46;tint.b*=1-gold*.48
  }
  const spread=tree?w*1.03+.19:radius,tall=tree?h*1.06+.16:radius
  return {sphere,variant:i,tree,radius,matrix,tint,spread,tall,station:r.s,distant:!!record.distant}
}
export function localInstances(items){
  return items.trees.map(t=>instance(t,true)).concat(items.stones.map(t=>instance(t,false)),
    (items.distant||[]).map(t=>instance(t,true)))
}
export function canopyDetail(size,visibility=1){
  const density=visibility*(1+smooth(.045,.126,size)+smooth(.174,.348,size))
  return {density,lod:density>2?0:density>1?1:2}
}
// Smooth the geometry response independently from resolution. A phone
// can be vertex-bound even on a narrow portrait framebuffer. Raise detail
// only after spare capacity across several frames, never by dropping rows.
export function detailBudget(portable){
  let cost=0,load=0,last=-1000
  return (triangles,station,pressure,quality)=>{
    if(quality!=='Auto'||abs(station-last)>28){
      cost=0;load=0
    }else{
      const target=portable?mix(66000,31500,pressure):mix(152000,72500,pressure)
      const relative=triangles/target
      cost=mix(cost,relative,relative>cost?.26:.08)
      if(cost>1.025)load=min(1,load+min(.069,.092*(cost-1)))
      else if(cost<.88)load=max(0,load-.012)
    }
    last=station
    return load
  }
}
export function createStands(scene,mats,portable){
  const all=[],group=new T.Group()
  const frustum=new T.Frustum(),vp=new T.Matrix4(),color=new T.Color()
  let triangles=0,visible=0
  const sight=new T.Line3(),nearest=new T.Vector3()
  const horizon=ridgeVisibility()
  const adjust=detailBudget(portable)
  function obscures(camera,row){
    sight.set(camera.position,camera.userData.subject)
    sight.closestPointToPoint(row.sphere.center,true,nearest)
    const a=row.matrix.elements,x=a[12],y=a[13],z=a[14]
    const dx=nearest.x-x,dz=nearest.z-z
    if(row.tree){
      if(nearest.y>y+row.radius*1.85||nearest.y<y-.31)return false
      return dx*dx+dz*dz<(row.radius*.35+.49)**2
    }
    return row.radius>.4&&nearest.distanceToSquared(row.sphere.center)<(row.radius*.77+.37)**2
  }
  function bucket(geometry,material,capacity){
    if(geometry.attributes.branchTier||geometry.attributes.parentRock){
      const shape=new T.BufferGeometry()
      shape.index=geometry.index
      Object.assign(shape.attributes,geometry.attributes)
      const create=(name,size)=>{
        const attribute=new T.InstancedBufferAttribute(new Float32Array(size*capacity),size)
        attribute.setUsage(T.DynamicDrawUsage)
        shape.setAttribute(name,attribute)
      }
      if(shape.attributes.branchTier)create('treeRoot',4)
      else if(portable){create('stoneBasis',4);create('stoneScale',2);create('waterline',3)}
      else{
        // Keep the entire rock instance in one binding. Several mobile
        // WebGPU adapters expose just eight vertex buffers per draw.
        const values=new T.InstancedInterleavedBuffer(new Float32Array(9*capacity),9)
        values.setUsage(T.DynamicDrawUsage)
        for(const [name,size,offset] of [['stoneBasis',4,0],['stoneScale',2,4],['waterline',3,6]]){
          shape.setAttribute(name,new T.InterleavedBufferAttribute(values,size,offset))
        }
      }
      geometry=shape
    }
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
  function place(mesh,matrix,tint,tree,detail,wet){
    const n=mesh.count,a=matrix.elements,attributes=mesh.geometry.attributes
    mesh.setMatrixAt(n,matrix)
    if(tree)attributes.treeRoot.setXYZW(n,a[12],a[13],a[14],detail)
    else{
      attributes.stoneBasis.setXYZW(n,a[0],a[2],a[8],a[10])
      attributes.stoneScale.setXY(n,a[5],detail)
      if(wet)attributes.waterline.setXYZ(n,wet[0],wet[1],wet[2])
      else attributes.waterline.setXYZ(n,0,0,-1e4)
    }
    mesh.setColorAt(mesh.count++,tint)
  }
  function types(fn,cap){
    return Array.from({length:4},(_,i)=>[0,1,2].map(lod=>{
      const models=fn(i,lod)
      return Object.keys(models).map(name=>{
        const mesh=bucket(models[name],mats[name],cap)
        mesh.userData.detail=lod
        return mesh
      })
    }))
  }
  const woods=types(conifer,portable?512:1024),rocks=types(granite,512)
  const makeCasters=family=>portable?[]:family.map(row=>row[family===rocks?2:1].map(({geometry,material})=>{
    const mesh=bucket(geometry,material,224)
    mesh.layers.set(2)
    mesh.castShadow=true
    return mesh
  }))
  const treeShadow=makeCasters(woods),rockShadow=makeCasters(rocks)
  if(!portable)for(const mesh of all)if(!mesh.castShadow)mesh.receiveShadow=true
  scene.add(group)
  group.userData.stands=true
  function update(groups,camera,quality,station=0,forest=0,pressure=0){
    camera.updateMatrixWorld()
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(vp,camera.coordinateSystem)
    // At low Auto resolutions even a distant spruce can cost more triangles
    // than it covers pixels. Fade the outer rows using the same continuous
    // branch weights as the full view. Keep the nearby trees and rock shapes.
    const load=adjust(triangles,station,pressure,quality)
    const level=portable?mix(.46,.31,pressure):quality==='Speed'?.64:quality==='High'?1.13:mix(.83,.62,pressure)
    const far=(portable?mix(229,138,pressure):quality==='Speed'?275:mix(359,258,pressure))*(1-.26*forest)*(1-load*.22)
    const extent=far*1.36
    const stoneRange=(portable?mix(392,254,pressure):mix(610,452,pressure))*(1-load*.21)
    const stoneExtent=stoneRange*1.28
    const stoneLimit=(mix(Math.sqrt(840000),portable?204:550,pressure)*(1-load*.32))**2
    horizon.update(camera,vp,station,extent)
    // Narrow portrait frusta intersect many broad bounding spheres whose
    // actual trunks and crowns are off screen. Test tighter vertical boxes.
    const sides=frustum.planes
    function outside(row){
      const m=row.matrix.elements,y=m[13]+row.tall*.46
      for(let i=0;i<4;i++){
        const q=sides[i],n=q.normal
        if(n.x*m[12]+n.y*y+n.z*m[14]+q.constant+
          (abs(n.x)+abs(n.z))*row.spread+abs(n.y)*row.tall*.63<0)return true
      }
      return false
    }
    triangles=0;visible=0
    for(const mesh of all)mesh.count=0
    for(const slab of groups){
      const gap=abs(slab.userData.station+40-station)-40
      if(gap>stoneExtent)continue
      const outliers=gap>extent
      const candidates=outliers&&slab.userData.outcrops?slab.userData.outcrops:slab.userData.instances
      for(const row of candidates){
        const {sphere,tree,radius,matrix,tint,variant}=row
        const range=abs(row.station-station)
        if(range>=(tree?extent:stoneExtent))continue
        const dist2=sphere.center.distanceToSquared(camera.position)
        if(dist2>(tree?far*far:stoneRange*stoneRange)||(!tree&&dist2>radius*radius*stoneLimit))continue
        const dist=sqrt(dist2)
        if(!portable&&quality!=='Speed'&&dist<33+radius&&radius>.16){
          for(const caster of (tree?treeShadow:rockShadow)[variant]){
            if(caster.count>=caster.instanceMatrix.count)continue
            place(caster,matrix,tint,tree,tree?2:1)
          }
        }
        if(!frustum.intersectsSphere(sphere)||(tree&&outside(row)))continue
        if(camera.userData.subject&&dist<11+radius&&obscures(camera,row))continue
        if(dist>32&&horizon.hidden(row))continue
        const size=level*radius/max(1,dist)*(1-load*smooth(8,51,dist)*.41)
        if(tree&&size<.006)continue
        // Screen-space coverage is continuous. Both adjacent models retain
        // exactly the same core triangles when a layer crosses zero.
        const visibility=tree?(1-smooth(far*.68,far,dist))*(1-smooth(.77*extent,extent,range))*smooth(.006,.013,size):1
        const {density,lod}=tree?canopyDetail(size,visibility):stoneDetail(size,dist,radius)
        for(const mesh of (tree?woods:rocks)[variant][lod]){
          if(mesh.count>=mesh.instanceMatrix.count)continue
          place(mesh,matrix,tint,tree,density,row.wet)
        }
        visible++
      }
    }
    for(const mesh of all){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      const g=mesh.geometry.attributes
      if(!portable)for(const attr of [mesh.instanceMatrix,mesh.instanceColor,g.treeRoot,g.stoneBasis?.data]){
        if(!attr)continue
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,mesh.count*(attr.stride||attr.itemSize))
        attr.needsUpdate=true
      }
      if(!mesh.castShadow)triangles+=mesh.geometry.index.count*mesh.count/3
    }
  }
  return {group,update,get triangles(){return triangles},get visible(){return visible}}
}
