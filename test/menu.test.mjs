import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {build} from 'esbuild'

// Run actual menu handlers, storage, countdown and physics in a small DOM.
// Only the screen and browser services are stand-ins.
function launch(program,html,storage){
  let now=0,id=0,state
  const pending=new Map(),elements={}
  function element(){
    const listeners=new Map(),parts=new Map()
    return {attr:{},dataset:{},children:[],style:{setProperty(){}},parentNode:{},
      get firstChild(){return this.children[0]},
      set innerHTML(text){
        this.html=text
        for(const [,name] of text.matchAll(/\bid="([^"]+)"/g))elements[name]=element()
      },
      get innerHTML(){return this.html},
      querySelector(key){if(!parts.has(key))parts.set(key,element());return parts.get(key)},
      append(child){this.children.push(child)},replaceChildren(){this.children.length=0},
      setAttribute(k,v){this.attr[k]=v},focus(){},
      addEventListener(name,fn){listeners.set(name,fn)},
      click(){return (this.onclick||listeners.get('click'))()}}
  }
  for(const [,name] of html.matchAll(/\bid="([^"]+)"/g))elements[name]=element()
  elements.gear.nextElementSibling={firstChild:{style:{}}}
  const document={getElementById:name=>elements[name],createElement:element,addEventListener(){}}
  const env={console,URL,URLSearchParams,document,navigator:{},devicePixelRatio:3,
    addEventListener(){},setInterval(){},clearTimeout(){},setTimeout(){},
    matchMedia:()=>({matches:false}),location:{search:'',href:'https://local.test/'},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    performance:{now:()=>now},requestAnimationFrame:fn=>{pending.set(++id,fn);return id},
    cancelAnimationFrame:n=>pending.delete(n),
    scene:{renderer:{},resize(){},groundLight:()=>1,draw:p=>{state=p}}
  }
  env.window=env
  runInNewContext(program,env)
  return {ui:elements,tick(n){
    for(let i=0;i<n;i++){
      now+=1000/60
      const callbacks=[...pending.values()]
      pending.clear()
      for(const cb of callbacks)cb(now)
    }
    return state
  }}
}

test('the start switch persists across loads and stays in sync with pause settings and steering',async()=>{
  const html=read(new URL('../dist/index.html',import.meta.url),'utf8')
  assert.match(html,/id="steeringAssist"[^>]+role="switch"/)
  const code=await build({entryPoints:['src/game.js'],write:false,bundle:true,format:'iife',
    define:{__VERSION__:'"test"'},plugins:[{name:'test-display',setup(b){
      b.onResolve({filter:/client-renderer\.js$/},args=>({path:args.path,namespace:'mock'}))
      b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const openWorld=async()=>globalThis.scene'}))
    }}]})
  const program=code.outputFiles[0].text
  const storage=new Map([['ridgeline.1',JSON.stringify({best:92,sound:false})]])
  const original=launch(program,html,storage)
  assert.equal(original.ui.steeringAssist.attr['aria-checked'],'true')
  original.ui.steeringAssist.click()
  assert.equal(original.ui.steeringAssist.attr['aria-checked'],'false')
  assert.equal(JSON.parse(storage.get('ridgeline.1')).best,92)
  const {ui,tick}=launch(program,html,storage)
  assert.equal(ui.steeringAssist.querySelector('b').textContent,'Off')
  ui.settings.click()
  assert.match(ui.body.innerHTML,/Steering assist<\/span><b>Off/)
  ui.buttons.firstChild.click()
  await ui.start.click()
  const p=tick(265)
  assert.equal(ui.game.dataset.mode,'race')
  assert.equal(p.manual,true)
  assert.equal(p.heading,0)
  assert.ok(p.u<-.01)
  ui.pauseBtn.click()
  ui.buttons.children.find(b=>b.textContent==='Settings').click()
  ui.row2.click()
  assert.match(ui.body.innerHTML,/Steering assist<\/span><b>On/)
  assert.equal(ui.steeringAssist.attr['aria-checked'],'true')
  ui.buttons.firstChild.click()
  ui.buttons.firstChild.click()
  assert.equal(tick(80).manual,false)
  assert.equal(JSON.parse(storage.get('ridgeline.1')).steeringAssist,true)
})
