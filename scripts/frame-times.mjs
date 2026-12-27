// Deterministic offscreen draw workload. This times actual Wasm rendering
// and scene submission. It cannot measure phone refresh or GPU throughput.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createCanvas,ImageData,loadImage} from '@napi-rs/canvas'
import {parseArgs} from 'node:util'
const {values:args}=parseArgs({options:{
  reference:{type:'string'},scale:{type:'string',default:'.46'},
  chase:{type:'boolean'},output:{type:'string'},quick:{type:'boolean'}
}})
globalThis.ImageData=ImageData
globalThis.OffscreenCanvas=class {constructor(w,h){return createCanvas(w,h)}}
const project=fileURLToPath(new URL('../',import.meta.url))
const roots=args.reference?[resolve(args.reference),project]:[project]
const cases=[]
const scale=Number(args.scale)
if(!(scale>=.2&&scale<=2))throw Error('Use a scale between 0.2 and 2')
for(const root of roots){
  const module=path=>import(pathToFileURL(resolve(root,path)).href)
  const {makeWorld}=await module('src/world.js')
  const {reset,step,STEP}=await module('src/physics.js')
  const load=(path)=>readFileSync(resolve(root,'dist',path))
  const canvas=createCanvas(1,1)
  const p=reset()
  const start=performance.now()
  const w=await makeWorld(canvas,()=>{},{viewport:{width:393,height:817},software:true,sync:true,
    quality:'Auto',field:new Uint8Array(load('assets/eagle.bin')).buffer,wasm:load('raster.wasm'),
    font:Promise.resolve(),loader:{loadAsync:name=>loadImage(resolve(root,'dist',name))},clock:()=>p.time+3})
  w.resize(scale,'Auto')
  w.draw(p,true,true)
  const label=root===project?'current':'reference'
  console.log(label,canvas.width+'×'+canvas.height,Math.round(performance.now()-start)+' ms cold start',
    (w.renderer.memory/1048576).toFixed(1)+' MiB Wasm')
  p.chase=!!args.chase
  for(let i=0;i<9;i++)w.draw(p)
  cases.push({w,p,step,STEP,label,rows:[]})
}
const limit=args.quick?10:84
for(let tick=0,i=0;tick<=limit*120;tick+=tick<1200?10:30,i++){
  for(let j=0;j<cases.length;j++){
    const {w,p,step,STEP,rows}=cases[(i+j)%cases.length]
    if(p.s>=2400)continue
    while(p.time+1e-5<tick/120&&p.s<2400)step(p,STEP,{steer:0})
    const start=performance.now()
    w.draw(p)
    const ms=performance.now()-start
    rows.push({s:p.s,t:p.time,ms,props:w.snapshot.propTriangles,air:w.snapshot.airDebris})
  }
}
const sections={
  '0–5 s':({t})=>t<5,'5–10 s':({t})=>t>=5&&t<=10,'opening':({t})=>t<=10,
  'bridge':({s})=>s>=470&&s<665,'glacier':({s})=>s>1230&&s<1390,
  'gallery':({s})=>s>=1590&&s<1760,'river':({s})=>s>=1810&&s<2296,'overall':()=>true
}
console.log('Draw times in ms. The triangle column is the 95th percentile for instanced trees and stones.')
console.log('scene        version      n  median     p95     p99     max   p95 tris')
for(const [section,accept] of Object.entries(sections)){
  for(const {label,rows} of cases){
    const selected=rows.filter(accept)
    if(!selected.length)continue
    const q=(f,key='ms')=>selected.map(r=>r[key]).sort((a,b)=>a-b)[Math.ceil(f*selected.length)-1]
    console.log(section.padEnd(12),label.padEnd(9),String(selected.length).padStart(4),
      ...[.5,.95,.99,1].map(f=>q(f).toFixed(1).padStart(7)),String(q(.95,'props')).padStart(10))
  }
}
if(args.output)writeFileSync(args.output,JSON.stringify(Object.fromEntries(cases.map(c=>[c.label,c.rows]))))
