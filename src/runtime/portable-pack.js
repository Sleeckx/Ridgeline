import * as T from './model-lib.js'
import {line,LENGTH} from '../course.js'
import {route} from '../tracks.js'
import {shoreField} from './shore-field.js'

// The portable rasterizer accepts one indexed material per draw. Its
// projection scratch holds 28,672 vertices and its transform ring holds 512
// instances. Preserve triangle order and every attribute across cuts.
const vertexLimit=28672
function pieces(geo){
  const n=geo.attributes.position.count,source=geo.index?.array
  const start=geo.drawRange.start,end=Math.min(source?.length??n,start+geo.drawRange.count)
  if(end<=start)return []
  // Ribbon meshes have one extra row at either end for seam normals.
  // Remove those rows before passing the rectangular grid to p1's tiler.
  const columns=source?.[start]
  if(columns>=2&&source[start+2]===2*columns+1&&
    (end-start)===(n/columns-3)*(columns-1)*6){
    const index=source.slice(start,end)
    for(let i=0;i<index.length;i++)index[i]-=columns
    const result=[{first:columns,n:n-2*columns,index,columns}]
    if(geo.userData.near){
      // The alternate draw range skips rows at long distances. Keep
      // exactly those survey vertices as a second, smaller terrain grid.
      result[0].far=false
      const ids=[],idx=source.slice(geo.userData.near)
      const rows=idx.length/(6*(columns-1))
      for(let j=0;j<=rows;j++){
        const row=j===rows?idx[idx.length-1]-columns+2:idx[j*(columns-1)*6]
        for(let i=0;i<columns;i++)ids.push(row+i)
      }
      for(let j=0;j<rows;j++)for(let i=0;i<columns-1;i++){
        const at=(j*(columns-1)+i)*6,k=j*columns+i
        idx[at]=k;idx[at+1]=k+1;idx[at+2]=k+columns+1
        idx[at+3]=k;idx[at+4]=k+columns+1;idx[at+5]=k+columns
      }
      result.push({ids,n:ids.length,index:idx,columns,far:true})
    }
    return result
  }
  if(n<=vertexLimit){
    const index=source?source.subarray(start,end):Uint32Array.from({length:end-start},(_,i)=>start+i)
    return [{first:0,n,index}]
  }
  const chunks=[],map=new Int32Array(n).fill(-1)
  let ids=[],indices=[]
  function close(){
    chunks.push({ids,n:ids.length,index:new Uint16Array(indices)})
    for(const id of ids)map[id]=-1
    ids=[];indices=[]
  }
  for(let i=start;i<end;i+=3){
    if(ids.length>vertexLimit-3)close()
    for(let j=i;j<i+3;j++){
      const id=source?source[j]:j
      if(map[id]<0)map[id]=ids.push(id)-1
      indices.push(map[id])
    }
  }
  if(ids.length)close()
  return chunks
}

// Canvas textures and generated data textures use the same mip builder in
// p1. Preserve the source's row orientation when supplying its RGBA bytes.
function pixels(width,height,data,opaque=false){
  const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(width,height):
    typeof document!=='undefined'?document.createElement('canvas'):null
  if(!canvas)return null
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height)
  image.data.set(data)
  if(opaque)for(let i=3;i<image.data.length;i+=4)image.data[i]=255
  ctx.putImageData(image,0,0)
  return canvas
}
function surfaces(){
  const cache=new Map()
  const moving={name:'airframe'}
  return (material,dynamic)=>{
    if(dynamic)return moving
    if(material.name==='flag')return material
    const map=material.map
    const key=map?.image||null
    if(!cache.has(key)){
      let texture=map
      if(ArrayBuffer.isView(key?.data)){
        texture={image:pixels(key.width,key.height,key.data),flipY:map.flipY,wrapT:map.wrapT}
      }
      // Plain surfaces (type 0) receive the rider's live shadow. The
      // alpine road shader expects a different survey and packed channels.
      cache.set(key,{name:'surface',map:texture,alphaTest:material.alphaTest})
    }
    return cache.get(key)
  }
}

function convert(source,part,dynamic,sun){
  const src=source.geometry.attributes,paint=source.material.color
  const g=new T.BufferGeometry(),{n,ids,first}=part
  const world=source.matrixWorld,normalMap=new T.Matrix3().getNormalMatrix(world)
  const v=new T.Vector3(),normal=new T.Vector3()
  const vertices=new Float32Array(n*3),normals=new Float32Array(n*3)
  const colour=new Float32Array(n*3),uv=new Float32Array(n*2)
  const bend=src.bend?new Float32Array(n):null
  for(let i=0;i<n;i++){
    const j=ids?ids[i]:first+i
    v.fromBufferAttribute(src.position,j)
    if(src.normal)normal.fromBufferAttribute(src.normal,j)
    else normal.set(0,1,0)
    if(!dynamic){
      v.applyMatrix4(world)
      normal.applyMatrix3(normalMap).normalize()
    }
    v.toArray(vertices,3*i)
    normal.toArray(normals,3*i)
    const light=dynamic||source.material.isMeshBasicMaterial?1:
      .42+.21*Math.max(0,normal.y)+1.04*Math.max(0,normal.dot(sun))
    colour[3*i]=light*(src.color?.getX(j)??1)*(paint?.r??1)
    colour[3*i+1]=light*(src.color?.getY(j)??1)*(paint?.g??1)
    colour[3*i+2]=light*(src.color?.getZ(j)??1)*(paint?.b??1)
    // Airframe material uses the first UV component for gloss.
    uv[2*i]=dynamic?1:(src.uv?.getX(j)??0)
    uv[2*i+1]=dynamic?0:(src.uv?.getY(j)??0)
    if(bend)bend[i]=src.bend.getX(j)
  }
  for(const [name,array,size] of [['position',vertices,3],['normal',normals,3],['color',colour,3],['uv',uv,2]])
    g.setAttribute(name,new T.BufferAttribute(array,size))
  if(bend)g.setAttribute('bend',new T.BufferAttribute(bend,1))
  g.setIndex(new T.BufferAttribute(part.index,1))
  if(part.columns)g.userData.columns=part.columns
  g.computeBoundingSphere()
  return g
}

// The same world-space survey as the GPU. Keep RGB intact across canvas
// premultiplication, and map every pixel to its own contact instead of
// averaging wakes across the large triangles on the outer shelf.
function ocean(scene,root,height,waves){
  const {width,height:rows,x0,z0,data,step,radius}=shoreField(root,{level:height,step:.6})
  const chart=pixels(width,rows,data,true)
  if(!chart)return
  const material={name:'lake',map:{image:chart,flipY:false}}
  const [kx,kz]=waves?.[0]??[.3,0]
  const xs=[-8500,-2900,-1050,-410,-305,-265,-225,-185,-155,-130,-110,-92,-77,-64,-53,-44,
    -37,-31,-26,-22,-18,-15,-12,-9,-7,-5,0,5,7,9,12,16,22,30,40,56,74,96,123,155,205,280,410,1050,2900,8500]
  const geometry=new T.BufferGeometry(),xyz=[],uv=[],rgb=[],normal=[],index=[]
  const stops=[-8100,-1700,-450,-180,-80]
  for(let s=-30;s<LENGTH+165;s+=4)stops.push(s)
  stops.push(LENGTH+220,LENGTH+400,LENGTH+1000,LENGTH+8200)
  for(let j=0;j<stops.length;j++){
    const s=stops[j],row=line(s)
    const z=row.z+Math.max(-35-s,0)-Math.max(s-LENGTH-175,0)
    for(let i=0;i<xs.length;i++){
      const x=row.x+xs[i],k=xyz.length/3
      xyz.push(x,height,z);normal.push(0,1,0)
      uv.push((x-x0)/((width-1)*step),(z-z0)/((rows-1)*step))
      // Negative B distinguishes an ocean from the inland lake and river.
      rgb.push(kx,kz,-radius)
      if(i&&j)index.push(k-xs.length-1,k-xs.length,k,k-xs.length-1,k,k-1)
    }
  }
  for(const [name,list,size] of [['position',xyz,3],['color',rgb,3],['normal',normal,3],['uv',uv,2]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(list,size))
  geometry.setIndex(index)
  geometry.userData.columns=xs.length
  const sea=new T.Mesh(geometry,material)
  sea.name='Portable ocean'
  scene.add(sea)
}

function animated(mesh){
  for(let p=mesh;p;p=p.parent)if(p.userData.animated)return true
  return false
}
function visible(mesh){
  for(let node=mesh;node;node=node.parent)if(!node.visible)return false
  return true
}

export function portablePack(root,engine,waves){
  const batch=new T.Group(),parts=[],surface=surfaces()
  const sun=new T.Vector3().fromArray(route?.weather?.sun||[.25,.84,-.48]).normalize()
  const view=new T.Frustum(),clip=new T.Matrix4(),matrix=new T.Matrix4()
  batch.name='Portable course'
  // Render after the rider's light pass, before water and sky.
  batch.userData.station=0
  root.updateMatrixWorld(true)
  root.traverse(source=>{
    // The portable depth buffer is opaque. Leave the additive beams and
    // translucent steam to the GPU instead of drawing solid shells.
    if(!source.isMesh||source.material.transparent)return
    const many=!!source.isInstancedMesh
    const dynamic=many||animated(source)
    const material=surface(source.material,dynamic)
    for(const part of pieces(source.geometry)){
      const geo=convert(source,part,dynamic,sun)
      const capacity=many?Math.min(512,source.instanceMatrix.count):1
      const mesh=dynamic?new T.InstancedMesh(geo,material,capacity):new T.Mesh(geo,material)
      if(dynamic)mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3).fill(1),3)
      mesh.name=source.name
      mesh.visible=false
      batch.add(mesh)
      const range=source.userData.portableRange??Infinity
      parts.push({mesh,source,dynamic,many,capacity,range,far:part.far,small:many&&source.instanceMatrix.count>32})
    }
  })
  engine.scene.add(batch)
  if(route?.weather?.sea!=null)ocean(engine.scene,root,route.weather.sea,waves)
  return function update(time,p,camera,quality,frame){
    if(route?.weather?.sea!=null)frame.basinVisible=true
    root.updateMatrixWorld()
    camera.updateMatrixWorld()
    view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem)
    for(const part of parts){
      const {mesh,source,dynamic,many,capacity,small}=part
      mesh.visible=false
      if(!visible(source)||(part.far!==undefined&&part.far!==(source.geometry.drawRange.start!==0)))continue
      if(!dynamic){
        const bounds=mesh.geometry.boundingSphere
        mesh.visible=view.intersectsSphere(bounds)&&
          (part.range===Infinity||bounds.center.distanceToSquared(camera.position)<(bounds.radius+part.range)**2)
        continue
      }
      if(!many){
        mesh.setMatrixAt(0,source.matrixWorld)
        mesh.visible=true
        continue
      }
      const limit=quality==='Speed'?17:32,eye=camera.position
      let count=0
      for(let i=0;i<source.count&&count<capacity;i++){
        source.getMatrixAt(i,matrix)
        matrix.premultiply(source.matrixWorld)
        const m=matrix.elements
        if(small&&(m[12]-eye.x)**2+(m[14]-eye.z)**2>limit*limit)continue
        mesh.setMatrixAt(count++,matrix)
      }
      mesh.count=count
      mesh.visible=count>0
    }
  }
}
