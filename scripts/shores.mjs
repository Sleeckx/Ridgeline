// Project the actual riding mesh, valley apron and boulders. Keep the
// underwater profile separate from objects that overhang the surface.
import {createCanvas} from '@napi-rs/canvas'
import {createHash} from 'node:crypto'
import {writeFileSync as write,readdirSync,unlinkSync} from 'node:fs'
import {clamp,SPAN} from '../src/course.js'
import {LAKE_Y} from '../src/basin.js'
import {GORGE_Y} from '../src/wildwater.js'
import {pools,shoreSize} from '../src/current.js'
import {skirt} from '../src/massif.js'
import {granite} from '../src/granite.js'
import {buildSection} from '../src/track.js'
import {waterPlane,flowSurface} from '../src/tarn.js'
import {survey,shoreDistances} from './survey.mjs'

const shapes=[0,1,2,3].map(i=>granite(i,0).rock)
const slopes=skirt({},false),canvas=createCanvas(...shoreSize),ctx=canvas.getContext('2d')
const encode=v=>Math.round(255*clamp(v))
for(const [id,pool] of pools.entries()){
  const {width,length,ppm,offset}=pool,W=width*ppm,H=length*ppm
  const h=id?GORGE_Y:LAKE_Y
  const {level,bed,blockers,raster}=survey(pool)
  level.fill(h)
  const [start,end]=id?[480,640]:[1120,1360]
  for(const mesh of slopes){
    const r=mesh.userData.range
    if(r.end>=start&&r.start<=end+80)raster(mesh.geometry,'bed')
  }
  for(let s=start;s<=end;s+=80){
    const {geometry,instances}=buildSection(s,false)
    raster(geometry.road,'bed')
    if(!id)for(const kind of ['timber','iron'])if(geometry[kind])raster(geometry[kind],'overhang')
    for(const stone of instances){
      if(stone.tree||stone.radius<.11||Math.abs(stone.matrix.elements[13]-h)>stone.radius+6)continue
      raster(shapes[stone.variant],'stone',stone.matrix)
    }
  }
  level.fill(-1e4)
  raster((id?flowSurface({},false,...SPAN,true):waterPlane({},false)).geometry,'surface')
  const water=[],banks=new Float32Array(W*H),image=ctx.createImageData(W,H)
  for(let i=W+1;i<banks.length-W-1;i++){
    if(i%W&&i%W<W-1&&bed[i]<h&&level[i]>-1000)water.push(i)
  }
  shoreDistances(water,banks,W)
  let exposed=0
  for(let i=0;i<banks.length;i++){
    const k=4*i,dist=Math.max(0,banks[i]-.5)/ppm
    if(level[i]>-1000&&h-bed[i]>.4&&
       [i-1,i+1,i-W,i+W].some(j=>level[j]<-1000))exposed++
    // R optical depth, G reflected relief, B horizontal bank distance.
    // All channels filter linearly with a fully opaque PNG alpha.
    image.data[k]=encode(Math.min((h-bed[i])*.43,dist*.57))
    image.data[k+1]=encode((blockers[i]-h)/15)
    image.data[k+2]=encode(dist/20)
    image.data[k+3]=255
  }
  ctx.putImageData(image,0,offset)
  console.log(id?'Eagle Gorge':'Mirror Lake',water.length,'wet texels,',exposed,'open edge samples')
  if(exposed)throw Error('An edge of the water plane terminates outside the bank')
}
const bytes=canvas.toBuffer('image/png')
const name='shore-'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.png'
write('dist/assets/'+name,bytes)
write('src/shore-atlas.js',"export const shoreAsset='"+name+"'\n")
for(const f of readdirSync('dist/assets'))if(/^shore-[0-9a-f]{16}\.png$/.test(f)&&f!==name)unlinkSync('dist/assets/'+f)
console.log(name,bytes.length,'bytes')
