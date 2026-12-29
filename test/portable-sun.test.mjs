import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {portableSun} from '../src/portable-sun.js'

function setup() {
  const width=2112,height=1968,atlas=new Uint16Array(width*height).fill(0x5b00)
  const position=[],color=[]
  for(let row=0;row<=80;row++)for(const x of [-8,8]){
    position.push(x,0,-row)
    color.push(1,(96+x*8)/(width-1),(1600-row*8)/(height-1))
  }
  const road={visible:true,material:{name:'road'},geometry:{userData:{columns:2},
    attributes:{position:{array:position},color:{array:color}}}}
  const section={userData:{station:0,instances:[]},children:[road]}
  const frame={station:6,sunVector:[0,1,0],time:0,wind:[0,0],bikeContact:[0,-6]}
  const update=portableSun(createCanvas)
  const render=get=>update({children:[section]},frame,atlas,width,height,get)
  const read=(x,s=6)=>atlas[96+8*x+(1600-s*8)*width]&255
  return {section,frame,atlas,render,read}
}
function panel(left,right,y) {
  const position=[left,y,-3,right,y,-3,right,y,-9,left,y,-9]
  return {visible:true,material:{name:'masonry'},geometry:{
    index:{array:[0,1,2,0,2,3]},attributes:{position:{array:position},uv:{array:[0,0,1,0,1,1,0,1]}}
  }}
}

test('live sunlight passes through an opening and immediately follows moving casters',()=>{
  const {section,frame,atlas,render,read}=setup()
  const a=panel(-5,-1,2),b=panel(1,5,2)
  section.children.push(a,b,panel(-1,1,-1))
  render()
  assert.equal(read(-3),0)
  assert.equal(read(3),0)
  assert.equal(read(0),255)
  assert.ok(atlas.every(value=>(value>>8)===0x5b))
  // Deliberately keep the same clock to catch throttled illumination.
  a.visible=false
  render()
  assert.equal(read(-3),255)
  frame.sunVector=[Math.SQRT1_2,Math.SQRT1_2,0]
  render()
  assert.equal(read(0),0)
  assert.equal(read(4),255)
  frame.station=70
  render()
  assert.equal(read(0),255)
})

test('alpha cutouts reach road and deck without accumulating darkness',()=>{
  const {section,render,read}=setup()
  const alpha=createCanvas(8,8),ctx=alpha.getContext('2d')
  ctx.fillRect(0,0,4,8)
  const bough=panel(-4,4,2)
  bough.material={name:'bough',map:{image:alpha},alphaTest:true}
  const deck=panel(-2,2,.1),vertices=new Float32Array(40)
  deck.name='Plank deck'
  deck.geometry.attributes.color={array:Array(12).fill(1)}
  deck.geometry.attributes.position.array=[-2,.1,-5,2,.1,-5,2,.1,-7,-2,.1,-7]
  section.children.push(bough,deck)
  render(()=>vertices)
  assert.equal(read(-2),0)
  assert.equal(read(2),255)
  assert.ok(vertices[5]<.6)
  assert.equal(vertices[15],1)
  const first=vertices[5]
  render(()=>vertices)
  assert.equal(vertices[5],first)
  bough.visible=false
  render(()=>vertices)
  assert.equal(vertices[5],1)
})
