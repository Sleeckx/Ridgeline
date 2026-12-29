// Ultra supersamples a 1080p window at 4K. On very large displays or
// smaller GPUs the same scale is applied to both axes of the scene.
export const graphicsPresets=['Ultra','High','Auto','Speed']
export const ultraPixels=4096*2304

export function initialGraphics(saved){
  // Upgrade the previous maximum too. Keep explicit performance opt-outs.
  if(!saved.pcGraphics && saved.quality!=='Speed')return 'Ultra'
  return graphicsPresets.includes(saved.quality)?saved.quality:'Ultra'
}

export function mirrorSize(width,height,quality,stream){
  const longest=Math.max(width,height)
  const scale=quality==='Ultra'?Math.min(1,4096/longest):Math.min(.46,(stream?384:512)/longest)
  return [Math.ceil(width*scale),Math.ceil(height*scale)]
}

// Clip the reflected world just above the water plane. WebGL's near
// plane is at -w, WebGPU's is at zero. Three handles texture Y for both.
export function clipMirror(projection,plane,denominator,webGPU){
  const scale=(webGPU?1:2)/denominator
  const p=projection.elements
  p[2]=plane.x*scale
  p[6]=plane.y*scale
  p[10]=plane.z*scale+(webGPU?0:1)
  p[14]=plane.w*scale
}
