import {cloudVolume} from './cumulus.js'
import {SUN,SIZE,CENTER_X,CENTER_Z} from './alps.js'
import {surface} from './canvas.js'
import {DUST_LIMIT,STRIDE} from './dust.js'
import {terrainTiles} from './terrain-tiles.js'
import {smooth} from './course.js'
// The software path consumes the same plain frame, world meshes, compressed
// height normals and contact atlas. It has no WebGL or WebGPU dependency.
export async function makeRaster(canvas,wasm){
  if(!wasm){
    if(typeof __RASTER__!=='undefined'){
      const binary=__RASTER__
      wasm=Uint8Array.fromBase64?Uint8Array.fromBase64(binary):Uint8Array.from(atob(binary),c=>c.charCodeAt(0))
    }else wasm=await (await fetch('./raster.wasm')).arrayBuffer()
  }
  const module=await WebAssembly.instantiate(wasm)
  const engine=module.instance.exports,mem=engine.memory
  const ctx=canvas.getContext('2d',{alpha:false})
  const scratch=surface()
  const temp=scratch.getContext('2d',{willReadFrequently:true})
  let preparedMassif=false
  let head=Number(engine.__heap_base.value),image,W,H
  function buffer(bytes){
    const base=head
    head=(head+bytes+15)&~15
    if(head>mem.buffer.byteLength){
      mem.grow(Math.ceil((head-mem.buffer.byteLength)/65536)+32)
      image=null
    }
    return base
  }
  const cap=660000,rgba=buffer(cap*4),z=buffer(cap*4)
  const ids=new Map(),parts=new WeakMap(),images=new WeakMap()
  const matrices=buffer(16*512*4),tints=buffer(3*512*4)
  const air=buffer(DUST_LIMIT*STRIDE*4)
  function register(t,id,type,alpha){
    const img=t?.image
    if(!img){engine.tex(id,0,1,1,0,0,0,type);return}
    const res=id===15||type===11?1:Math.min(1,(id===14?768:id===13?512:type===14?768:1024)/Math.max(img.width,img.height))
    // The gallery and the outcrops share gneiss. Reuse complete mip chains,
    // including the same CPU allocation, while keeping their shader types.
    const prior=images.get(t)
    if(prior?.res===res&&id!==15){
      for(const [level,w,h,ptr] of prior.levels)
        engine.tex(id,level,w,h,ptr,t.wrapT===1000?1:0,alpha?1:0,type)
      return
    }
    const levels=[]
    let w=Math.round(img.width*res),h=Math.round(img.height*res)
    let level=0
    while(w>2&&h>2&&level<12){
      scratch.width=w;scratch.height=h
      if(t.flipY!==false)temp.setTransform(1,0,0,-1,0,h)
      temp.imageSmoothingEnabled=true;temp.imageSmoothingQuality='medium'
      temp.drawImage(img,0,0,w,h)
      const pixels=temp.getImageData(0,0,w,h).data
      const ptr=buffer(id===15?w*h*2:pixels.length)
      if(id===15){
        const arr=new Uint16Array(mem.buffer,ptr,w*h)
        for(let i=0;i<w*h;i++)arr[i]=pixels[i*4]|((pixels[i*4+1]>>4)<<8)|((pixels[i*4+2]>>4)<<12)
      }else new Uint8Array(mem.buffer,ptr,pixels.length).set(pixels)
      levels.push([level,w,h,ptr])
      engine.tex(id,level++,w,h,ptr,t.wrapT===1000?1:0,alpha?1:0,type)
      if(id===15||type===4||type===11)break
      w>>=1;h>>=1
    }
    scratch.width=scratch.height=1
    if(id!==15)images.set(t,{res,levels})
  }
  function upload(mesh){
    const g=mesh.geometry,mat=mesh.material
    const name=mat.name,road=name==='road',massif=name==='massif',slope=name==='slope'
    const type={road:2,grass:3,massif:4,slope:5,bough:6,flag:7,rock:8,bark:9,machine:10,lake:11,spill:12,airframe:13,timber:14,arch:15}[name]||0
    let id=ids.get(mat)
    if(id===undefined){
      // 13..15 are auxiliary images shared by all ground materials.
      id=ids.size+(ids.size>=13?3:0)
      if(id>=24)throw new Error('Exceeded portable material slots')
      ids.set(mat,id)
      register(mat.map,id,type,mat.alphaTest)
      if(road){
        register(mat.userData.shadow,15,0,false);register(mat.userData.ground,14,0,false)
        register(mat.userData.rock,13,0,false)
        const {data,width,height}=mat.userData.trail.image
        const ptr=buffer(data.length)
        new Uint8Array(mem.buffer,ptr,data.length).set(data)
        engine.trail(ptr,width,height)
      }
    }
    const a=g.attributes,n=a.position.count
    if(n>28672&&!g.userData.columns)throw new Error('Portable mesh batch too large')
    const p=a.position.array,uv=a.uv.array,l=a.color.array,norm=a.normal.array
    const flow=a.drain?.array,bend=a.bend?.array,bed=a.chart?.array
    const tiled=!!g.userData.columns
    const v=tiled?0:buffer(n*40),index=tiled?0:buffer(g.index.count*4)
    const interleaved=tiled?new Float32Array(n*10):new Float32Array(mem.buffer,v,n*10)
    for(let i=0;i<n;i++){
      const b=i*10,j=i*3
      interleaved[b]=p[j];interleaved[b+1]=p[j+1];interleaved[b+2]=p[j+2]
      interleaved[b+3]=uv[i*2];interleaved[b+4]=uv[i*2+1]
      interleaved[b+5]=(type===11||type===12)?l[j]:Math.sqrt(Math.max(0,l[j]))
      interleaved[b+6]=road||slope||massif||(type===11||type===12)?l[j+1]:Math.sqrt(l[j+1])
      interleaved[b+7]=road||slope||massif||(type===11||type===12)?l[j+2]:Math.sqrt(l[j+2])
      if(road){
        const incidence=norm[j]*SUN[0]+norm[j+1]*SUN[1]+norm[j+2]*SUN[2]
        interleaved[b+5]*=Math.sqrt(Math.min(1.38,.49+1.6*Math.max(0,incidence)))
        const x=flow[i*4]
        interleaved[b+8]=x
        // The outer verge never has tyre ruts. Pack the rock slope here
        // instead of adding another interpolant to every terrain pixel.
        const damp=1-smooth(-.04,.58,bed[i*4+3])
        interleaved[b+5]*=1-.46*damp
        interleaved[b+9]=Math.abs(x)>1.49?-Math.max(damp*.39,1-Math.abs(norm[j+1])):flow[i*4+(x<0?2:3)]
      }else{
        if(slope){
          interleaved[b+5]=l[j+2]
          interleaved[b+7]=norm[j]*SUN[0]+norm[j+1]*SUN[1]+norm[j+2]*SUN[2]
        }
        interleaved[b+8]=type===8?Math.sqrt(a.parentRock.getW(i)):slope||type===15?norm[j]:bend?.[i]||0
        interleaved[b+9]=norm[j+1]
      }
    }
    if(tiled){
      const tiles=terrainTiles(interleaved,g.index.array,g.userData.columns,buffer,mem,type===11?.21:0)
      const entry={tiles,id}
      parts.set(mesh,entry)
      return entry
    }
    new Uint32Array(mem.buffer,index,g.index.count).set(g.index.array)
    let normals=0
    if(mesh.isInstancedMesh){
      normals=buffer(norm.byteLength*(type===8?3:1))
      new Float32Array(mem.buffer,normals,norm.length).set(norm)
      if(type===8){
        new Float32Array(mem.buffer,normals+norm.byteLength,norm.length).set(a.parentNormal.array)
        const low=new Float32Array(mem.buffer,normals+norm.byteLength*2,norm.length)
        const data=a.parentRock.array
        for(let i=0;i<n;i++)for(let j=0;j<3;j++)low[i*3+j]=data[i*4+j]
      }
    }
    let bounds=null
    if(mesh.isInstancedMesh&&type!==10&&type!==13){
      let r=0,lo=0,hi=0
      for(let i=0;i<n;i++){
        r=Math.max(r,Math.hypot(p[i*3],p[i*3+2]))
        lo=Math.min(lo,p[i*3+1]);hi=Math.max(hi,p[i*3+1])
      }
      bounds={r,mid:(lo+hi)*.5,h:(hi-lo)*.5}
    }
    const entry={v,n,index,count:g.index.count,id,normals,bounds}
    parts.set(mesh,entry)
    return entry
  }
  function drawObject(obj){
    if(!obj.visible)return
    const {v,n,index,count,id,normals,bounds,tiles}=parts.get(obj)||upload(obj)
    if(tiles)engine.terrain(tiles.ptr,tiles.idx,tiles.info,tiles.count,id)
    else if(normals){
      const transforms=new Float32Array(mem.buffer,matrices,obj.count*16)
      transforms.set(obj.instanceMatrix.array.subarray(0,obj.count*16))
      const cover=obj.geometry.attributes.treeVisibility
      if(cover)for(let i=0;i<obj.count;i++)transforms[i*16+3]=cover.array[i]
      const rocks=obj.geometry.attributes.stoneScale
      if(rocks){
        const water=obj.geometry.attributes.waterline.array
        // The last matrix row is unused by the affine Wasm transform.
        for(let i=0;i<obj.count;i++){
          transforms[i*16+3]=rocks.array[i*2+1]
          transforms[i*16+7]=water[i*3]
          transforms[i*16+11]=water[i*3+1]
          transforms[i*16+15]=water[i*3+2]
        }
      }
      new Float32Array(mem.buffer,tints,obj.count*3).set(obj.instanceColor.array.subarray(0,obj.count*3))
      engine.instances(v,n,index,count,id,matrices,tints,normals,obj.count,bounds?.r||0,bounds?.mid||0,bounds?.h||0)
    }else engine.batch(v,n,index,count,id)
  }
  function weather(noise){
    const ptr=buffer(noise.byteLength)
    new Uint8Array(mem.buffer,ptr,noise.byteLength).set(noise)
    const volume=cloudVolume(),field=buffer(volume.byteLength)
    new Uint8Array(mem.buffer,field,volume.byteLength).set(volume)
    engine.clouds(ptr,field)
  }
  function render(scene,camera,snapshot,debris){
    camera.updateMatrixWorld()
    const focal=H*.5*camera.projectionMatrix.elements[5]
    new Float32Array(mem.buffer,engine.camera(),16).set(camera.matrixWorldInverse.elements)
    const frame=new Float32Array(mem.buffer,engine.environment(),625)
    frame.set(snapshot.zenithRGB,0);frame.set(snapshot.horizonRGB,3)
    frame.set(snapshot.sunVector,6);frame.set(snapshot.valleyFogColor,9)
    frame[12]=snapshot.valleyFogDensity;frame[13]=snapshot.averageTrailWetness
    frame.set(snapshot.puddleGlintTint,14);frame.set(snapshot.eye,17)
    frame[20]=snapshot.time;frame[21]=snapshot.localHaze;frame[22]=snapshot.fogScaleHeight
    frame.set(snapshot.cloudOffset,23);frame.set(snapshot.wind,25)
    frame[27]=snapshot.exposure||1
    frame[28]=snapshot.quality==='Speed'?0:1-(snapshot.pressure||0)*.76
    frame.set(snapshot.tyreTrail,621)
    frame[29]=CENTER_X;frame[30]=CENTER_Z;frame[31]=1/SIZE
    frame.set(snapshot.silhouetteRidgeHeights,32)
    frame.set(snapshot.ridgeSlopes,224)
    frame.set(snapshot.ridgeDistances,416)
    frame.set(snapshot.bikeContact,608)
    frame[612]=snapshot.contactWeight;frame[613]=snapshot.machineLight
    frame[614]=snapshot.bikeHeight;frame[615]=snapshot.riderPose?1:0
    frame.set(snapshot.bootContact,616)
    // The road can reflect the mountain atlas on the very first frame.
    if(!preparedMassif){
      const mountain=scene.children.find(m=>m.material?.name==='massif')
      if(mountain&&!parts.has(mountain))upload(mountain)
      preparedMassif=true
    }
    engine.begin(W,H,rgba,z,focal)
    // Keep nearer objects ahead of the massif. The procedural sky is evaluated
    // only for pixels still uncovered after depth-tested 3D geometry.
    let stands
    for(const g of scene.children)if(g.visible&&g.isGroup){
      if(g.userData.stands)stands=g
      else if(g.userData.station===undefined)for(const obj of g.children)drawObject(obj)
    }
    for(const g of scene.children)if(g.visible&&g.isGroup&&g.userData.station!==undefined)
      for(const obj of g.children)drawObject(obj)
    if(stands)for(let lod=0;lod<3;lod++){
      if(lod>0)engine.tileDepth()
      for(const obj of stands.children)if(obj.userData.detail===lod)drawObject(obj)
    }
    // Paint the water after the opaque banks so reflected rays can use
    // their real colour and depth without another scene submission.
    for(const obj of scene.children)if(obj.visible&&obj.isMesh&&obj.material.name!=='lake'&&obj.material.name!=='spill')drawObject(obj)
    if(snapshot.basinVisible||snapshot.whitewater){
      for(const obj of scene.children)if(obj.visible&&obj.material?.name==='lake')drawObject(obj)
      for(const obj of scene.children)if(obj.visible&&obj.material?.name==='spill')drawObject(obj)
    }
    engine.sky()
    if(debris?.count){
      new Float32Array(mem.buffer,air,debris.count*STRIDE).set(debris.buffer.subarray(0,debris.count*STRIDE))
      engine.particles(air,debris.count)
    }
    engine.antialias(snapshot.quality==='High'?6:snapshot.quality==='Speed'||snapshot.pressure>.8?1:3)
    if(!image)image=new ImageData(new Uint8ClampedArray(mem.buffer,z,W*H*4),W,H)
    // Keep the last complete frame throughout the CPU raster pass.
    if(canvas.width!==W)canvas.width=W
    if(canvas.height!==H)canvas.height=H
    ctx.putImageData(image,0,0)
  }
  function setSize(w,h){
    const r=Math.min(1,Math.sqrt(cap/(w*h)))
    W=Math.floor(w*r);H=Math.floor(h*r)
    image=null
  }
  return {render,setSize,weather,prepare(group){for(const m of group.children)if(!parts.has(m))upload(m)},get memory(){return head},software:true}
}
