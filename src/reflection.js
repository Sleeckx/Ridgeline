import * as T from 'three/webgpu'
import {Fn,uniform,float,vec2,vec3,vec4,dot,max,mix,smoothstep,atan,texture,clamp,saturate} from 'three/tsl'
import {CENTER_X,CENTER_Z,SIZE} from './alps.js'
import {WATER_TINT} from './climate.js'
import {LAKE_Y} from './basin.js'
import {GORGE_Y} from './wildwater.js'
import {streamPlane} from './current.js'

export function mirrorPlane(snap){
  if(!(snap.quality==='High'||snap.cameraView==='tour'&&snap.quality==='Auto'&&snap.pressure<.4))return
  if(snap.basinVisible&&snap.station>1160&&snap.station<1396&&snap.eye[1]>LAKE_Y+.2)return LAKE_Y
  if(snap.whitewater&&snap.station>491&&snap.station<668&&snap.eye[1]>GORGE_Y+.2&&
      (snap.eye[1]<GORGE_Y+22||snap.cameraView==='tour'))return GORGE_Y
}
// A single sloping patch approximates the reach below the tour camera.
// As the river turns away, fade back to the normal mountain reflection.
export function riverMirror(snap){
  if(snap.cameraView!=='tour'||!snap.whitewater)return
  if(!(snap.quality==='High'||snap.quality==='Auto'&&snap.pressure<.4))return
  if(snap.station>=1850&&snap.station<1950)return streamPlane(snap.station+19,-15,11)
  if(snap.station>=2170&&snap.station<2200)return streamPlane(snap.station+12,-11,8)
}

// Screen-independent ridge and cloud reflections cover the ruts on both
// backends. Only views with sufficient headroom can request another camera.
export function createReflections(renderer,scene,camera,atmosphere,massif){
  const w=192,data=new Uint8Array(w*4)
  const silhouette=new T.DataTexture(data,w,1,T.RGBAFormat)
  silhouette.wrapS=T.RepeatWrapping
  silhouette.magFilter=silhouette.minFilter=T.LinearFilter
  const allowed=renderer.backend.isWebGPUBackend===true
  // Both cameras render linear HDR radiance. Match Three's scene target
  // exactly so a reflection can reuse the ordinary material pipelines.
  const target=allowed?new T.RenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,
    colorSpace:T.ColorManagement.workingColorSpace}):null
  const mirror=allowed?camera.clone():null
  const transform=uniform(new T.Matrix4()),gain=uniform(0)
  const glint=uniform(new T.Vector3(...WATER_TINT))
  const forward=new T.Vector3(),up=new T.Vector3()
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4()
  let lastStation=-100,frame=0,lastPlane
  const equation=uniform(new T.Vector4(0,1,0,0)),fadeWidth=uniform(.42)
  const lastRotation=new T.Quaternion(),lastEye=new T.Vector3()
  const reflected=Fn(([p,ray,ripple,tarn])=>{
    const angle=atan(ray.x,ray.z.negate()).div(2*Math.PI).add(.5/w)
    const profile=texture(silhouette,vec2(angle,.5)).level(0)
    const elevation=profile.r.mul(1.5).sub(.2)
    const slope=ray.y.div(max(.001,ray.xz.length()))
    const crest=smoothstep(elevation.sub(.021),elevation.add(.006),slope)
    // Intersect a sloping apron under the actual silhouette. Reuse its
    // normal/occlusion field, so the lit ridge changes with the reflected ray.
    const facetHeight=saturate(slope.div(max(.08,elevation)))
    const reach=profile.b.mul(255/.026).mul(facetHeight.mul(.34).add(.66))
    const samplePos=p.add(ray.mul(reach.div(max(.18,ray.xz.length()))))
    const uv=samplePos.xz.sub(vec2(CENTER_X,CENTER_Z)).div(SIZE).add(.5)
    const field=texture(massif,uv).level(.46)
    const axis=field.rg.mul(2).sub(1)
    const up=max(.0001,float(1).sub(dot(axis,axis))).sqrt()
    const direct=saturate(dot(vec3(axis.x,up,axis.y),atmosphere.sun)).mul(saturate(field.a.sub(.24).div(.76)))
    const aspect=smoothstep(.33,.56,up.add(field.b.sub(.5).mul(.5)))
    const snow=smoothstep(770,1320,samplePos.y).mul(aspect)
    const face=mix(vec3(.021,.042,.093),vec3(.19,.39,.69),snow).add(vec3(.48,.31,.16).mul(direct).mul(snow.mul(1.46).add(.53)))
    const rock=atmosphere.aerial(face,samplePos)
    const sky=mix(rock,atmosphere.reflectedSky(ray),crest)
    if(!allowed||!tarn)return sky.mul(glint)
    const q=transform.mul(vec4(p,1))
    const coord=q.xy.div(max(.01,q.w)).mul(vec2(.5,-.5)).add(.5).add(ripple.mul(.61))
    const view=texture(target.texture,coord).level(0).rgb
    const edge=saturate(vec2(.5).sub(coord.sub(.5).abs()).mul(18))
    const weight=smoothstep(.085,fadeWidth,dot(vec4(p,1),equation).abs()).oneMinus()
    return mix(sky,view,gain.mul(weight).mul(edge.x).mul(edge.y)).mul(glint)
  })
  function update(snap,width,height){
    if(Math.abs(snap.station-lastStation)>2){
      const slopes=snap.ridgeSlopes
      for(let i=0;i<w;i++){
        data[i*4]=Math.max(0,Math.min(255,(slopes[i]+.2)*170))
        data[i*4+1]=Math.min(255,Math.max(0,(snap.silhouetteRidgeHeights[i]-620)*.144))
        data[i*4+2]=Math.min(255,snap.ridgeDistances[i]*.026)
        data[i*4+3]=255
      }
      silhouette.needsUpdate=true
      lastStation=snap.station
    }
    const y=allowed?mirrorPlane(snap):undefined
    const reach=allowed?riverMirror(snap):undefined
    if(y===undefined&&!reach){gain.value=0;lastPlane=undefined;return false}
    if(reach)plane.setComponents(-reach[0],1,-reach[1],-reach[2]).normalize()
    else plane.setComponents(0,1,0,-y)
    if(plane.distanceToPoint(camera.position)<.2){gain.value=0;lastPlane=undefined;return false}
    const key=reach?'stream':y
    gain.value=reach?.89:1
    const scale=Math.min(.46,(reach?384:512)/Math.max(width,height))
    const tw=Math.ceil(width*scale),th=Math.ceil(height*scale)
    // Reproject with the previous view between captures. No feedback loop:
    // reflective soil and cockpit only live on the main camera's layer.
    if(++frame<(reach?4:3)&&lastPlane===key&&target.width===tw&&target.height===th&&
       lastEye.distanceToSquared(camera.position)<9&&Math.abs(lastRotation.dot(camera.quaternion))>.997)return false
    frame=0
    const normal=plane.normal
    equation.value.set(normal.x,normal.y,normal.z,plane.constant)
    fadeWidth.value=reach?1.27:.42
    target.setSize(tw,th)
    mirror.layers.set(1)
    mirror.fov=camera.fov;mirror.aspect=camera.aspect
    mirror.near=camera.near;mirror.far=camera.far
    mirror.position.copy(camera.position).addScaledVector(normal,-2*plane.distanceToPoint(camera.position))
    forward.set(0,0,-1).applyQuaternion(camera.quaternion).reflect(normal)
    up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal).negate()
    mirror.up.copy(up)
    mirror.lookAt(forward.add(mirror.position))
    mirror.coordinateSystem=renderer.coordinateSystem
    mirror.updateProjectionMatrix();mirror.updateMatrixWorld()
    // WebGPU clip depth spans zero to W. Use the local water surface as the
    // near plane so the reflected eye cannot see the underside of the embankment.
    plane.constant+=.022
    plane.applyMatrix4(mirror.matrixWorldInverse)
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
    q.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(mirror.projectionMatrixInverse)
    const denom=clip.dot(q)
    if(denom<=.00001){gain.value=0;lastPlane=undefined;return false}
    clip.multiplyScalar(1/denom)
    const projection=mirror.projectionMatrix.elements
    projection[2]=clip.x;projection[6]=clip.y;projection[10]=clip.z;projection[14]=clip.w
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    transform.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const previous=renderer.getRenderTarget()
    try{renderer.setRenderTarget(target);renderer.render(scene,mirror)}
    finally{renderer.setRenderTarget(previous)}
    lastEye.copy(camera.position);lastRotation.copy(camera.quaternion);lastPlane=key
    return true
  }
  return {reflected,update,get target(){return gain.value?target:null}}
}
