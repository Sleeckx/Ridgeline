// Fixed kernels in light space. Moving the eye cannot rotate the pattern
// or resample the penumbra with a new noise seed each frame.
export const wideKernel=[1,3,6,9,10,9,6,3,1]
export const compactKernel=[1,4,6,4,1]

// Each linear depth comparison covers a 2x2 square. Pair adjacent terms
// of the kernel after shifting it to the fractional texel position, so
// the result matches filtering every tap and then interpolating. A 9x9
// penumbra costs 25 texture reads and a 5x5 penumbra costs nine.
export function softSun({Fn,vec2,uniform,texture},mapSize,kernel){
  const size=uniform(mapSize)
  const radius=(kernel.length-1)/2
  const sum=kernel.reduce((a,b)=>a+b,0)
  return Fn(({depthTexture,shadowCoord})=>{
    const point=shadowCoord.xy.mul(size).sub(.5).toVar()
    const base=point.floor().toVar()
    const fraction=point.sub(base).toVar()
    const taps=[]
    for(let i=0;i<kernel.length;i+=2){
      const a=kernel[i-1]||0, b=kernel[i], c=kernel[i+1]||0
      const weight=fraction.mul(a-c).add(b+c).toVar()
      const delta=fraction.mul(b-c).add(c).div(weight)
      const uv=base.add(i-radius+.5).add(delta).div(size).toVar()
      taps.push({weight,uv})
    }
    let light
    for(const row of taps)for(const col of taps){
      const uv=vec2(col.uv.x,row.uv.y)
      const visibility=texture(depthTexture,uv).compare(shadowCoord.z)
      const value=visibility.mul(row.weight.y).mul(col.weight.x)
      light=light?light.add(value):value
    }
    return light.mul(1/(sum*sum))
  })
}
