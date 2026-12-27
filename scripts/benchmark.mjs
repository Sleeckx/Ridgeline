// A repeatable CPU rendering test. Only draw time is measured, independently
// of the browser display, network, audio, HUD, and device refresh rate.
import {readFileSync} from 'node:fs'
import {createCanvas,ImageData,loadImage} from '@napi-rs/canvas'
import {reset,step,STEP} from '../src/physics.js'
import {makeWorld} from '../src/world.js'

globalThis.ImageData=ImageData
globalThis.OffscreenCanvas=class{constructor(w,h){return createCanvas(w,h)}}
const canvas=createCanvas(1,1)
const asset=path=>new URL('../dist/'+path,import.meta.url)
const data=readFileSync(asset('assets/eagle.bin'))
let time=0
const world=await makeWorld(canvas,()=>{},{
  software:true,sync:true,quality:'Auto',viewport:{width:462,height:757},
  field:data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),
  wasm:readFileSync(asset('raster.wasm')),clock:()=>time,
  loader:{loadAsync:name=>loadImage(readFileSync(asset(name)))},font:Promise.resolve()
})
const rider=reset()
world.resize(.46,'Auto')
world.draw(rider,true,true)
for(let i=0;i<10;i++)world.draw(rider)
console.log('Software renderer at',canvas.width,'×',canvas.height,'pixels')
const draws=[]
for(let sample=0;sample<=120;sample++){
  if(sample>0)for(let i=0;i<10;i++)step(rider,STEP,{steer:0})
  time=sample/12
  const start=performance.now()
  world.draw(rider)
  draws.push(performance.now()-start)
}
function report(label,values){
  values.sort((a,b)=>a-b)
  const ms=q=>values[Math.floor(q*(values.length-1))].toFixed(1)+' ms'
  console.log(label,'median',ms(.5),'p95',ms(.95),'max',ms(1))
}
report('0–5 seconds',draws.slice(0,60))
report('5–10 seconds',draws.slice(60))
report('Entire opening',draws)
