import {frameScale} from './viewport.js'
import * as T from 'three/webgpu'
import {Fn,uniform,texture,uv,vec3,vec4,float,mix,max,min,normalize,smoothstep,output,abs,sin,cos} from 'three/tsl'

// Preserve the original cut-out and glove silhouettes. Shiny lever blades,
// fork caps and the bent handlebar use view-space tube normals, so the same
// prefiltered sky as the wet ground rolls across the metal while leaning.
export function createCockpit(scene,camera,textureMap){
  const mat=new T.MeshPhysicalNodeMaterial({depthWrite:false,depthTest:false,transparent:true})
  const st=uv(),x=st.x.sub(.503).abs(),y=st.y
  const image=texture(textureMap,st),rgb=image.rgb
  const shade=uniform(1)
  const peak=max(max(rgb.r,rgb.g),rgb.b),base=min(min(rgb.r,rgb.g),rgb.b)
  const silver=smoothstep(.03,.24,base).mul(smoothstep(.02,.18,peak.sub(base)).oneMinus())
  const barY=smoothstep(.125,.226,x).mul(.052).add(.548)
  const tube=y.sub(barY)
  const cylinder=smoothstep(.021,.048,abs(tube)).oneMinus().mul(smoothstep(.128,.151,x)).mul(smoothstep(.25,.283,x).oneMinus())
  const levers=smoothstep(.22,.31,x).mul(smoothstep(.61,.72,y)).mul(smoothstep(.78,.81,y).oneMinus())
  const chrome=max(cylinder.mul(.72),levers).mul(silver.mul(.8).add(.2))
  const angle=tube.mul(30.2).clamp(-1.48,1.48)
  mat.normalNode=normalize(vec3(st.x.sub(.5).mul(.69),sin(angle),cos(angle)))
  mat.metalnessNode=chrome
  mat.roughnessNode=mix(float(.73),float(.112),chrome)
  mat.colorNode=rgb
  mat.opacityNode=image.a
  mat.outputNode=Fn(()=>vec4(mix(rgb,output.rgb,chrome.mul(.79)).mul(shade),image.a))()
  const panel=new T.Mesh(new T.PlaneGeometry(1,1),mat)
  panel.frustumCulled=false;panel.renderOrder=5000
  camera.add(panel);scene.add(camera)
  function pose(bike,home,brightness){
    const frame=frameScale(camera.aspect,home)
    const depth=.34,screen=2*Math.tan(camera.fov*Math.PI/360)*depth
    const w=screen*frame.width
    const h=w*textureMap.image.height/textureMap.image.width
    const bottom=frame.bottom
    const [x,y,turn]=home?[0,0,0]:bike
    panel.visible=Math.abs(x)<.87
    const angle=-turn*Math.PI/180
    panel.position.set(x*w-.25*h*Math.sin(angle),screen*(-.5+bottom)+(.5-y)*h-.25*h*(1-Math.cos(angle)),-depth)
    panel.scale.set(w,h,1);panel.rotation.z=angle
    shade.value=brightness
  }
  return {panel,pose}
}
