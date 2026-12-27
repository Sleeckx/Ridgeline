// A small CPU rasterizer for Chrome configurations without graphics acceleration.
// The embedded application still uses the shared Three.js camera and scenery.
export async function makeRaster(canvas,wasm){
  const module=await WebAssembly.instantiate(wasm||await (await fetch('./raster.wasm')).arrayBuffer())
  const engine=module.instance.exports,mem=engine.memory
  const ctx=canvas.getContext('2d',{alpha:false,desynchronized:true})
  const scratch=document.createElement('canvas')
  const temp=scratch.getContext('2d',{willReadFrequently:true})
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
  const ids=new Map(),parts=new WeakMap()
  function register(t,id,type,alpha){
    const img=t?.image
    if(!img){engine.tex(id,0,1,1,0,0,0,type);return}
    const res=Math.min(1,(type===1?2270:type===2?1254:1300)/Math.max(img.width,img.height))
    let w=Math.round(img.width*res),h=Math.round(img.height*res)
    let level=0
    while(w>2&&h>2&&level<12){
      scratch.width=w;scratch.height=h
      temp.setTransform(1,0,0,-1,0,h)
      temp.imageSmoothingEnabled=true
      temp.imageSmoothingQuality='medium'
      temp.drawImage(img,0,0,w,h)
      const pixels=temp.getImageData(0,0,w,h).data
      const ptr=buffer(pixels.length)
      new Uint8Array(mem.buffer,ptr,pixels.length).set(pixels)
      engine.tex(id,level++,w,h,ptr,t.wrapT===1000?1:0,alpha?1:0,type)
      if(id===15)break
      w>>=1;h>>=1
    }
    scratch.width=scratch.height=1
  }
  function upload(mesh){
    const g=mesh.geometry,mat=mesh.material
    const name=mat.name,road=name==='road',sky=name==='sky'
    let id=ids.get(mat)
    if(id===undefined){
      id=ids.size
      if(id>=15)throw new Error('Exceeded portable material slots')
      ids.set(mat,id)
      register(mat.map,id,sky?1:road?2:name==='grass'?3:0,mat.alphaTest)
      if(road)register(mat.userData.shadow,15,0,false)
    }
    const a=g.attributes,n=a.position.count
    if(n>24576)throw new Error('Portable mesh batch too large')
    const p=a.position.array,uv=a.uv.array,l=a.color.array
    const v=buffer(n*32),index=buffer(g.index.count*4)
    const interleaved=new Float32Array(mem.buffer,v,n*8)
    for(let i=0;i<n;i++){
      const b=i*8,j=i*3
      interleaved[b]=p[j];interleaved[b+1]=p[j+1];interleaved[b+2]=p[j+2]
      interleaved[b+3]=uv[i*2];interleaved[b+4]=uv[i*2+1]
      interleaved[b+5]=Math.sqrt(l[j]);interleaved[b+6]=Math.sqrt(l[j+1]);interleaved[b+7]=road?l[j+2]:Math.sqrt(l[j+2])
    }
    new Uint32Array(mem.buffer,index,g.index.count).set(g.index.array)
    const entry={v,n,index,count:g.index.count,id,sky}
    parts.set(mesh,entry)
    return entry
  }
  const project=new Float32Array(16)
  function drawObject(obj){
    const {v,n,index,count,id}=parts.get(obj)||upload(obj)
    engine.batch(v,n,index,count,id)
  }
  function render(scene,camera){
    camera.updateMatrixWorld()
    const focal=H*.5*camera.projectionMatrix.elements[5]
    engine.begin(W,H,rgba,z,focal,scene.fog.density)
    project.set(camera.matrixWorldInverse.elements)
    new Float32Array(mem.buffer,engine.camera(),16).set(project)
    let sky
    for(const g of scene.children){
      if(!g.visible)continue
      if(g.isMesh){sky=g;continue}
      for(const obj of g.children)drawObject(obj)
    }
    if(sky){
      project[12]=project[13]=project[14]=0
      new Float32Array(mem.buffer,engine.camera(),16).set(project)
      drawObject(sky)
    }
    if(!image)image=new ImageData(new Uint8ClampedArray(mem.buffer,rgba,W*H*4),W,H)
    ctx.putImageData(image,0,0)
  }
  function setSize(w,h){
    const r=Math.min(1,Math.sqrt(cap/(w*h)))
    W=canvas.width=Math.floor(w*r);H=canvas.height=Math.floor(h*r)
    image=null
  }
  return {render,setSize,prepare(group){for(const m of group.children)if(!parts.has(m))upload(m)},get memory(){return head},software:true}
}
