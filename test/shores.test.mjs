import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {SPAN} from '../src/course.js'
import {pools,shoreSize} from '../src/current.js'
import {LAKE_Y} from '../src/basin.js'
import {GORGE_Y} from '../src/wildwater.js'
import {waterPlane,flowSurface} from '../src/tarn.js'
import {skirt} from '../src/massif.js'
import {buildSection} from '../src/track.js'
import {shoreAsset} from '../src/shore-atlas.js'
import {survey} from '../scripts/survey.mjs'

test('lake and gorge contacts include a continuous shallow band and bank relief',async()=>{
  const bytes=read(new URL('../dist/assets/'+shoreAsset,import.meta.url))
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,16)
  assert.equal(shoreAsset,'shore-'+hash+'.png')
  const image=await loadImage(bytes)
  assert.deepEqual([image.width,image.height],shoreSize)
  const ctx=createCanvas(...shoreSize).getContext('2d')
  ctx.drawImage(image,0,0)
  for(const {width,length,ppm,offset} of pools){
    const data=ctx.getImageData(0,offset,width*ppm,length*ppm).data
    let thin=0,wet=0,relief=0
    for(let i=0;i<data.length;i+=4){
      const depth=data[i],distance=data[i+2]
      assert.equal(data[i+3],255)
      if(distance===0)assert.equal(depth,0)
      if(depth>0&&depth<54)thin++
      if(depth===255&&distance>64)wet++
      if(!depth&&data[i+1]>0)relief++
    }
    assert.ok(thin>800&&wet>10000&&relief>10000,{thin,wet,relief})
  }
})

test('every edge of both water meshes terminates within the bank on each terrain resolution',()=>{
  for(const portable of [false,true]){
    const slopes=skirt({},portable)
    for(const [id,pool] of pools.entries()){
      const w=pool.width*pool.ppm
      const {level,bed,raster}=survey(pool)
      const height=id?GORGE_Y:LAKE_Y
      const [start,end]=id?[480,640]:[1120,1360]
      for(const mesh of slopes)raster(mesh.geometry,'bed')
      for(let s=start;s<=end;s+=80)raster(buildSection(s,portable).geometry.road,'bed')
      const water=id?flowSurface({},portable,...SPAN,true):waterPlane({},portable)
      raster(water.geometry,'surface')
      let perimeter=0,open=0
      for(let i=0;i<level.length;i++){
        if(level[i]<-1000)continue
        if(level[i-1]>-1000&&level[i+1]>-1000&&level[i-w]>-1000&&level[i+w]>-1000)continue
        perimeter++
        if(height-bed[i]>.4)open++
      }
      assert.ok(perimeter>300)
      assert.equal(open,0,`exposed rim at pool ${id}, portable=${portable}`)
    }
  }
})
