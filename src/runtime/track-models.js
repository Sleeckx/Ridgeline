import {stoneSurface} from './stone-surface.js'
import {MeshStandardNodeMaterial as Standard,Fn,vec4,output,world,mix,float,texture,attribute} from './shader-lib.js'

// All packs use the engine's *own* material nodes and light volumes.
// Geometry may be authored with ordinary Three geometry tools. There
// is only one shader graph per shared source material, including instances.
export function lightModels(root,engine,decorate){
  const {light}=engine,cache=new Map()
  root.traverse(mesh=>{
    if(!mesh.isMesh)return
    const source=mesh.material
    mesh.layers.enable(2)
    if(!source.transparent)mesh.layers.enable(1)
    if(source.isNodeMaterial||!source.isMeshStandardMaterial)return
    let mat=cache.get(source)
    if(!mat){
      mat=new Standard()
      for(const key of ['name','color','map','normalMap','normalScale','normalMapType','bumpMap','bumpScale',
        'roughness','roughnessMap','metalness','metalnessMap','vertexColors','flatShading','emissive','emissiveIntensity',
        'side','transparent','opacity','depthWrite','depthTest','alphaTest','polygonOffset','polygonOffsetFactor','polygonOffsetUnits']){
        if(source[key]!==undefined)mat[key]=source[key]
      }
      if(mesh.userData.rockForm&&mat.map&&engine.assets.rock)stoneSurface(mat,engine.assets)
      const finish=decorate?.(mat,mesh,engine)
      // The pack supplies its centre surface. The shared shader always
      // returns a natural edge to its base material before it meets the bank.
      const masks=mesh.geometry.hasAttribute('surfaceMix')?attribute('surfaceMix','vec2'):null
      if(masks){
        if(mat.colorNode)mat.colorNode=mix(texture(mat.map,attribute('uv','vec2')).rgb,mat.colorNode,masks.x)
        if(mat.roughnessNode)mat.roughnessNode=mix(float(mat.roughness),mat.roughnessNode,masks.x)
      }
      mat.outputNode=Fn(()=>{
        const base=litSurface(light)
        const surface=finish?finish(base):base
        const color=finish&&masks?mix(base,surface,masks.y):surface
        return vec4(light.aerial(color,world),output.a)
      })()
      cache.set(source,mat)
    }
    mesh.material=mat
  })
}

// The same incident light must reach both sides of a material boundary.
export function litSurface(light){
  const sun=mix(float(1),light.cloudLight(world).toVarying('skyShadow'),.82)
  return output.rgb.mul(sun)
}
