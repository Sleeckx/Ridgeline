import {route,track} from '../tracks.js'
import {line,verge,onSpan as onBridge} from '../course.js'
import {
  Ca as RenderTarget, qa as HalfFloatType, za as ColorManagement, Ba as Vector4,
  db as Fn, jb as uniform, Nb as texture, gb as vec2, ib as vec4, vb as dot,
  Ab as smoothstep, tb as max, Hb as cameraWorldMatrix, eb as If,

} from './landscape.js'
import {Matrix4,Vector3,Color} from './model-lib.js'

// The trail shader reads 11 x 3 tiles, each 80m long with 1m gutters.
// Cache a conservative list of wet metres. Only the actual water mask in
// the fragment shader decides which pixels can reflect the bike.
export function wetMetres({data,width,height}){
  const wet=new Uint8Array(32*80)
  const w=width/11,h=height/3,rows=h/82
  for(let tile=1;tile<33;tile++){
    const start=Math.floor(tile/11)*h*width+(tile%11)*w
    for(let i=0;i<80;i++){
      const first=start+(i+1)*rows*width
      scan:for(let j=0;j<rows;j++){
        for(let x=0;x<w;x++){
          if(data[first+j*width+x]>110){wet[(tile-1)*80+i]=1;break scan}
        }
      }
    }
  }
  return wet
}

export function poolMetres(route){
  const wet=new Uint8Array(route.length+160)
  const field=route.standingWater?.()
  if(!field)return route.moisture?wet.fill(1):wet
  const {rows,step,columns,data}=field
  for(let j=0;j<rows;j++){
    for(let i=0;i<columns;i++)if(data[(j*columns+i)*4]){
      wet[Math.floor(j*step)]=1
      break
    }
  }
  return wet
}

// A tight secondary camera looking at the posed meshes, reflected across
// the surveyed road plane. Its separate layer excludes the road itself,
// water, dust and the first-person overlay. All moving parts keep their
// current world transforms, lighting and HDR range in the reflection.
export function riderMirror(renderer,scene,camera,trail){
  const wet=route?poolMetres(track.survey):wetMetres(trail.image)
  const view=camera.clone(),normal=new Vector3(),center=new Vector3()
  const transform=uniform(new Matrix4()),plane=uniform(new Vector4()),active=uniform(0)
  const clear=new Color(),target=new RenderTarget(1,1,{
    type:HalfFloatType,depthBuffer:true,colorSpace:ColorManagement.workingColorSpace
  })
  target.texture.name='Rider in trail water'
  view.layers.set(3)
  view.aspect=1
  view.near=.12
  view.far=64
  for(const light of scene.children)if(light.isLight)light.layers.enable(3)

  function update(p){
    active.value=0
    if(!p.riderPose||p.externalCamera===false||p.cameraView==='tour'||p.quality==='Speed'||(!route&&onBridge(p.station)))return false
    const s=Math.floor(p.station)
    let nearby=false
    for(let i=s-6;i<=s+6;i++)if(wet[i]){nearby=true;break}
    if(!nearby)return false
    const row=line(p.station)
    const [x,z]=p.bikeContact
    const u=(x-row.x)*row.c+(z-row.z)*row.n
    const y=verge(row,u)
    const slope=(verge(line(p.station+.9),u)-verge(line(p.station-.9),u))/1.8
    const bank=(verge(row,u+.6)-verge(row,u-.6))/1.2
    normal.set(-row.c*bank-row.n*slope,1,-row.n*bank+row.c*slope).normalize()
    center.set(x,y,z)
    const constant=-normal.dot(center)
    const height=normal.dot(camera.position)+constant
    if(height<.04)return false
    plane.value.set(normal.x,normal.y,normal.z,constant)
    view.position.copy(camera.position).addScaledVector(normal,-2*height)
    center.y=p.bikeHeight+.99
    view.coordinateSystem=renderer.coordinateSystem
    view.up.copy(normal)
    view.lookAt(center)
    const distance=view.position.distanceTo(center)
    view.fov=2*Math.asin(Math.min(.96,1.9/distance))*180/Math.PI
    view.updateProjectionMatrix()
    view.updateMatrixWorld()
    transform.value.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
    const size=p.quality==='Ultra'?1024:p.quality==='High'?640:384
    target.setSize(size,size)
    const prev=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear)
    try{
      renderer.setClearColor(0,0)
      renderer.setRenderTarget(target)
      renderer.render(scene,view)
    }finally{
      renderer.setRenderTarget(prev)
      renderer.setClearColor(clear,alpha)
    }
    active.value=1
    return true
  }
  const sample=Fn(([sky,point,ripple,wetness,eye])=>{
    const result=sky.toVar()
    // A lake camera can also see a wet trail. Never project the main
    // eye's capture onto the surface viewed by that different camera.
    const delta=cameraWorldMatrix.element(3).xyz.sub(eye)
    If(active.greaterThan(0).and(dot(delta,delta).lessThan(.001)),()=>{
      const clip=transform.mul(vec4(point,1))
      const uv=clip.xy.div(max(.01,clip.w)).mul(vec2(.5,-.5)).add(.5).add(ripple.mul(1.7))
      const edge=vec2(.5).sub(uv.sub(.5).abs()).mul(21).clamp()
      const separation=dot(plane,vec4(point,1)).abs()
      const opacity=smoothstep(.04,.31,separation).oneMinus().mul(edge.x).mul(edge.y)
        .mul(smoothstep(.04,.77,wetness)).mul(smoothstep(.1,.4,clip.w))
      const image=texture(target.texture,uv).level(0)
      result.assign(sky.mul(image.a.mul(opacity).oneMinus()).add(image.rgb.mul(opacity)))
    })
    return result
  })
  return {update,sample,target}
}

// Keep the trail within the 16 fragment texture slots guaranteed by WebGPU.
// Pack both single-channel surveys side by side at their original resolutions.
// The left image is bottom-up (ordinary texture UVs), the right one top-down.
export function moistureAtlas(shadow,trail){
  const w=shadow.width+trail.width,h=Math.max(shadow.height,trail.height)
  const data=new Uint8Array(w*h)
  for(let y=0;y<shadow.height;y++){
    let i=((shadow.height-y-1)*shadow.width)*4+2
    for(let x=0;x<shadow.width;x++,i+=4)data[y*w+x]=shadow.data[i]
  }
  for(let y=0;y<trail.height;y++){
    data.set(trail.data.subarray(y*trail.width,(y+1)*trail.width),y*w+shadow.width)
  }
  return {data,width:w,height:h,left:shadow.width/w,top:shadow.height/h}
}

// The road needs just the two height bytes in the river's occlusion
// tile. Store both bands in the vacant area under the lighting survey.
// This frees a fragment texture slot for the dynamic tyre displacement.
export function storeRiverHeights(atlas,tile){
  const {width:w,height:h,data}=tile,x=1,y=Math.round(atlas.height*atlas.top)+1
  if(x+2*w>atlas.width*atlas.left||y+h>atlas.height)throw new RangeError('River survey exceeds unused trail atlas space')
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const src=(j*w+i)*4,dst=(y+j)*atlas.width+x+i
    atlas.data[dst]=data[src+1]
    atlas.data[dst+w]=data[src+2]
  }
  return {x,y,w}
}
