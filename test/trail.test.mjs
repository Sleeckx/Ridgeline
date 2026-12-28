import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {line,onSpan} from '../src/course.js'
import {catchments,drainage,rutAt} from '../src/water.js'
import {sprayRunoff,runoffProfiles} from '../src/basin.js'
import {tireMoisture} from '../src/dust.js'
import {basinShape} from '../src/sediment.js'
import {trailAsset} from '../src/trail-atlas.js'
import {cascadeAsset} from '../src/cascade-atlas.js'
import {SLAB,TILES_X,TILES_Y} from '../src/scenery.js'

test('puddles retain their location but vary in length, area and branching along the trail',()=>{
  const sizes=[]
  let split=0
  for(const basin of catchments){
    const {s,side,half,strength,span}=basin
    assert.ok(!onSpan(s))
    assert.deepEqual(basinShape(s,side,half,strength,line(s)),basin)
    let area=0,length=0,width=0,branches=0
    for(let j=-24;j<=24;j++){
      const station=s+j*.08,d=drainage(line(station))[side>0?1:0]
      let filled=0,n=0,last=false
      for(let i=1;i<40;i++){
        const wet=rutAt(side*i/40,d,.5,station).puddle>.5
        if(wet){
          if(!last)n++
          filled+=span/40
        }
        last=wet
      }
      if(filled)length+=.08
      area+=filled*.08
      branches=Math.max(branches,n)
      width=Math.max(width,filled)
    }
    if(branches>=2)split++
    sizes.push({area,width,length})
  }
  assert.ok(sizes.length>90&&split>20)
  for(const metric of ['width','length','area']){
    const values=sizes.map(row=>row[metric]).sort((a,b)=>a-b)
    const tenth=values[Math.floor(values.length*.1)],ninetieth=values[Math.floor(values.length*.9)]
    assert.ok(values[0]>0&&ninetieth>tenth*(metric==='length'?1.8:2.7),metric)
  }
})

test('wet soil has contrast without repeating diagonal bands at the four crossings',()=>{
  // Project clay coverage onto each of the waves that used to crosshatch
  // the trail. These peaks were 0.12–0.26 in the old wet surface.
  for(const [k,origin] of [1037,1305,2082,2254].entries()){
    const [,angle,width]=runoffProfiles[k]
    const points=[]
    for(let i=0;i<256;i++){
      const s=origin-21+i*.125
      for(let j=-30;j<=30;j++){
        const u=j/32,t=(s-origin+angle*u)*width
        points.push({v:sprayRunoff(u,s).clay,t,u})
      }
    }
    const mean=points.reduce((a,p)=>a+p.v,0)/points.length
    const variance=points.reduce((a,p)=>a+(p.v-mean)**2,0)/points.length
    assert.ok(variance>.009)
    for(const [f,g] of [[1.71,5],[.426,-13],[3.43,21]]){
      let a=0,b=0
      for(const {v,t,u} of points){
        a+=Math.cos(f*t+g*u)*(v-mean)
        b+=Math.sin(f*t+g*u)*(v-mean)
      }
      assert.ok(2*Math.hypot(a,b)/points.length<.05,`periodic wet patch at ${origin}`)
    }
  }
})

async function pixels(name){
  const bytes=read(new URL('../dist/assets/'+name,import.meta.url))
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,16)
  assert.ok(name.includes('-'+hash+'.'))
  const img=await loadImage(bytes),g=createCanvas(img.width,img.height).getContext('2d')
  g.drawImage(img,0,0)
  return g.getImageData(0,0,img.width,img.height)
}

test('road texels match tyre contacts and overlap through every section boundary',async()=>{
  const {data,width,height}=await pixels(trailAsset)
  const cols=96,rows=(SLAB+2)*12,stride=cols*TILES_X
  assert.equal(3*width,stride)
  assert.equal(height,rows*TILES_Y)
  function sample(tile,i,j){
    const k=tile%TILES_X*cols+i+stride*(Math.floor(tile/TILES_X)*rows+j)
    return data[4*Math.floor(k/3)+k%3]
  }
  for(let tile=1;tile<TILES_X*TILES_Y;tile++){
    for(let j=0;j<24;j++)for(let i=0;i<cols;i++){
      assert.equal(sample(tile-1,i,rows-24+j),sample(tile,i,j))
    }
  }
  for(const station of [6.8,14.55,1037,1283.8,1305,1642,2061.89,2082,2254]){
    const tile=1+Math.floor(station/SLAB),start=(tile-1)*SLAB-1
    const row=Math.floor(12*(station-start))
    for(let j=row-6;j<=row+6;j++){
      const s=start+(j+.5)/12
      for(let i=0;i<cols;i++){
        const x=(i+.5-cols/2)/8
        if(Math.abs(x)>.98*line(s).w)continue
        const {damp,clay,puddle}=tireMoisture(s,x)
        assert.equal(sample(tile,i,j),Math.round(74*damp+80*clay+101*puddle))
      }
    }
  }
})

test('the cascade map separates long falling streaks from fine turbulent bubbles',async()=>{
  const {data,width:w,height:h}=await pixels(cascadeAsset)
  function gradients(c){
    let dx=0,dy=0
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const v=data[(x+w*y)*4+c]
      dx+=Math.abs(v-data[((x+1)%w+w*y)*4+c])
      dy+=Math.abs(v-data[(x+w*((y+1)%h))*4+c])
    }
    return [dx/(h*w),dy/(h*w)]
  }
  const [across,down]=gradients(0),[x,y]=gradients(2)
  assert.ok(across>down*2&&down>1)
  assert.ok(x>7&&y>7&&Math.abs(x-y)<3)
})
