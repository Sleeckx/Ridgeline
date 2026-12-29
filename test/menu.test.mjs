import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {resolveObjectURL} from 'node:buffer'
import {build} from 'esbuild'
import {tracks} from '../src/tracks.js'
import {livePose} from '../src/live-pose.js'

// Run actual menu handlers, storage, countdown and physics in a small DOM.
// Only the screen and browser services are stand-ins.
function launch(program,html,storage,worker=false,motion,search=''){
  let now=0,id=0,state,draws=0
  const pending=new Map(),elements={},events=new Map()
  function dispatch(type,key,repeat=false){
    let prevented=false
    const event={key,code:key===' '?'Space':key,repeat,preventDefault(){prevented=true}}
    for(const fn of events.get(type)??[])fn(event)
    return prevented
  }
  function element(){
    const listeners=new Map(),parts=new Map()
    return {lastChild:{},attr:{},dataset:{},children:[],style:{setProperty(){}},parentNode:{},
      clientWidth:1600,clientHeight:900,
      setPointerCapture(id){this.pointer=id},
      hasPointerCapture(id){return this.pointer===id},
      releasePointerCapture(){this.pointer=undefined},
      emit(name,event){listeners.get(name)?.(event)},
      get firstChild(){return this.children[0]},
      set innerHTML(text){
        this.html=text
        for(const [,name] of text.matchAll(/\bid="([^"]+)"/g))elements[name]=element()
      },
      get innerHTML(){return this.html},
      querySelector(key){if(!parts.has(key))parts.set(key,element());return parts.get(key)},
      append(child){this.children.push(child)},replaceChildren(){this.children.length=0},
      setAttribute(k,v){this.attr[k]=v},toggleAttribute(){},focus(){},
      addEventListener(name,fn){listeners.set(name,fn)},
      click(){return (this.onclick||listeners.get('click'))()}}
  }
  for(const [,name] of html.matchAll(/\bid="([^"]+)"/g))elements[name]=element()
  elements.gear.nextElementSibling={firstChild:{style:{}}}
  const document={getElementById:name=>elements[name],createElement:element,
    querySelector(selector){
      const k=selector.replace(/^#/,'')
      return elements[k]??=element()
    },
    addEventListener(type,fn){
      if(!events.has(type))events.set(type,[])
      events.get(type).push(fn)
    }}
  const env={console,URL,URLSearchParams,Blob,document,navigator:{},devicePixelRatio:3,
    addEventListener(type,fn){
      if(!events.has(type))events.set(type,[])
      events.get(type).push(fn)
    },
    setInterval(){},clearTimeout(){},setTimeout(){},
    matchMedia:()=>({matches:false}),location:{search,href:'https://local.test/'+search},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    performance:{now:()=>now},requestAnimationFrame:fn=>{pending.set(++id,fn);return id},
    cancelAnimationFrame:n=>pending.delete(n),
    scene:{motion,renderer:worker?{software:true,completedFrames:0}:{},resize(){},groundLight:()=>1,
      draw(p){state=p;draws++;if(worker)this.renderer.completedFrames++}}
  }
  env.window=env
  runInNewContext(program,env)
  return {ui:elements,document,dispatch,get draws(){return draws},
    down:(key,repeat)=>dispatch('keydown',key,repeat),up:key=>dispatch('keyup',key),
    blur:()=>dispatch('blur'),tick(n,hz=60){
    for(let i=0;i<n;i++){
      now+=1000/hz
      const callbacks=[...pending.values()]
      pending.clear()
      for(const cb of callbacks)cb(now)
    }
    return state
  }}
}

const html=read(new URL('../src/index.html',import.meta.url),'utf8')
async function gameProgram(){
  const code=await build({entryPoints:['src/game.js'],write:false,bundle:true,format:'iife',
    define:{__VERSION__:'"test"'},plugins:[{name:'test-display',setup(b){
      b.onResolve({filter:/client-renderer\.js$/},args=>({path:args.path,namespace:'mock'}))
      b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const openWorld=async()=>globalThis.scene'}))
    }}]})
  return code.outputFiles[0].text
}
const program=await gameProgram()
async function ride(){
  const game=launch(program,html,new Map([['ridgeline.1','{"sound":false}']]))
  await game.ui.start.click()
  return game
}

test('dragging controls the view independently of steering, through camera changes and the finish',async()=>{
  const {tick,ui,down}=await ride()
  const area=ui.lookArea
  const pointer=(type,x,y)=>area.emit(type,{pointerId:8,button:0,buttons:1,clientX:x,clientY:y})
  const p=tick(20)
  pointer('pointerdown',800,450)
  pointer('pointermove',1200,300)
  tick(20)
  assert.equal(area.pointer,8)
  assert.ok(p.viewYaw>1.5&&p.viewPitch>.3)
  assert.equal(p.heading,0)
  down('ArrowUp')
  tick(170)
  down('ArrowRight')
  tick(12)
  assert.ok(p.steer>.8&&p.u>0&&p.v>0)
  ui.cameraBtn.click()
  assert.equal(p.chase,true)
  assert.ok(p.viewYaw>1.5)
  pointer('pointerup',1200,300)
  tick(1)
  assert.ok(p.viewYaw>0&&p.viewYaw<1.5)
  tick(35)
  assert.equal(p.viewYaw,0)
  assert.equal(p.viewPitch,0)
  assert.equal(area.pointer,undefined)
  pointer('pointerdown',800,450)
  pointer('pointermove',500,600)
  Object.assign(p,{s:2399.99,v:20,section:2})
  tick(10)
  assert.equal(ui.game.dataset.mode,'coast')
  assert.ok(p.viewYaw<-.9&&p.viewPitch<-.3)
  tick(450)
  assert.equal(ui.game.dataset.mode,'finish')
  assert.ok(p.viewYaw<-.9)
  pointer('pointerup',500,600)
  tick(40)
  assert.equal(p.viewYaw,0)
  assert.equal(p.viewPitch,0)
})

test('pointer loss, blur and pausing all clear the drag',async()=>{
  const {tick,ui,down,blur}=await ride()
  const p=tick(170)
  for(const name of ['pointercancel','lostpointercapture','blur','pause']){
    const pointer={pointerId:2,clientX:240,clientY:100,button:0,buttons:1}
    ui.lookArea.emit('pointerdown',pointer)
    ui.lookArea.emit('pointermove',{...pointer,clientX:480})
    tick(10)
    assert.ok(p.viewYaw>0)
    if(name==='blur')blur()
    else if(name==='pause'){
      down('Escape')
      ui.buttons.firstChild.click()
    }else ui.lookArea.emit(name,pointer)
    tick(40)
    assert.equal(ui.lookArea.pointer,undefined)
    assert.equal(p.viewYaw,0)
  }
})

test('Up powers the bike, releasing it coasts, and Down overrides held Up',async()=>{
  const {ui,tick,down,up}=await ride()
  const p=tick(240)
  assert.equal(ui.game.dataset.mode,'race')
  assert.equal(p.s,0)
  assert.equal(p.v,0)
  assert.equal(p.throttle,0)
  assert.equal(down('ArrowUp'),true)
  assert.equal(down('ArrowDown'),true)
  tick(6)
  assert.equal(p.throttle,0)
  assert.equal(p.s,0)
  up('ArrowDown')
  tick(60)
  assert.ok(p.s>0&&p.v>5&&p.throttle>.9)
  const speed=p.v,position=p.s
  up('ArrowUp')
  tick(30)
  assert.ok(p.s>position&&p.v>0&&p.v<speed)
  assert.ok(p.throttle<.05&&p.brake<.001)
  down('ArrowUp')
  tick(12)
  assert.ok(p.grounded)
  assert.equal(down('ArrowDown'),true)
  tick(60)
  assert.ok(p.brake>.95&&p.throttle<.01)
  assert.equal(p.v,0)
  up('ArrowDown')
  tick(45)
  assert.ok(p.v>2)
})

test('both steering arrows work while accelerating and Space alone queues a jump',async()=>{
  for(const [key,side] of [['ArrowLeft',-1],['ArrowRight',1]]){
    const {tick,down,up}=await ride()
    down('ArrowUp')
    const p=tick(215)
    assert.ok(p.v>5&&p.grounded)
    assert.equal(down(key),true)
    tick(12)
    assert.ok(side*p.steer>.8&&side*p.u>.1)
    up(key)
    assert.equal(down(' '),true)
    tick(6)
    assert.ok(!p.grounded&&p.jump>0)
    tick(60)
    assert.ok(p.grounded)
    down(' ',true)
    tick(6)
    assert.ok(p.grounded)
    up(' ')
  }
})

test('losing focus and pausing clear held controls and pending jumps',async()=>{
  for(const pause of [false,true]){
    const {tick,ui,down,blur}=await ride()
    down('ArrowUp')
    const p=tick(215)
    const speed=p.v
    down('ArrowRight')
    down('ArrowDown')
    down(' ')
    if(pause){
      down('Escape')
      assert.equal(ui.game.dataset.mode,'pause')
      ui.buttons.firstChild.click()
      tick(67)
    }else blur()
    tick(30)
    assert.equal(ui.game.dataset.mode,'race')
    assert.ok(p.grounded&&p.v<speed&&p.throttle<.05)
    assert.equal(p.steer,0)
    assert.equal(p.brake,0)
  }
})

test('active scenes follow the display, including fast workers and a stationary tour camera',async()=>{
  for(const [hz,worker] of [[144,false],[360,true]]){
    const game=launch(program,html,new Map([['ridgeline.1','{"sound":false}']]),worker)
    const {ui,tick}=game
    const frames=(n,expected=n)=>{
      const before=game.draws
      const state=tick(n,hz)
      assert.equal(game.draws-before,expected,ui.game.dataset.mode+' at '+hz+' Hz')
      return state
    }
    await new Promise(resolve=>setImmediate(resolve))
    frames(25)
    await ui.tourBtn.click()
    frames(25)
    ui.playTour.click()
    frames(25)
    ui.tourClose.click()
    await ui.start.click()
    game.down('ArrowUp')
    const p=frames(hz*4)
    assert.equal(ui.game.dataset.mode,'race')
    assert.equal(ui.fps.textContent,hz+' FPS')
    assert.ok(Math.abs(p.time-1.45)<.02)
    ui.pauseBtn.click()
    frames(25,0)
    ui.buttons.firstChild.click()
    game.down('ArrowUp')
    tick(1600,10)
    assert.equal(ui.game.dataset.mode,'finish')
    frames(25)
  }
})

test('the start switch persists across loads and stays in sync with pause settings and steering',async()=>{
  assert.match(html,/id="steeringAssist"[^>]+role="switch"/)
  const storage=new Map([['ridgeline.1',JSON.stringify({best:92,sound:false})]])
  const original=launch(program,html,storage)
  assert.equal(original.ui.steeringAssist.attr['aria-checked'],'true')
  original.ui.steeringAssist.click()
  assert.equal(original.ui.steeringAssist.attr['aria-checked'],'false')
  assert.equal(JSON.parse(storage.get('ridgeline.1')).best,92)
  const {ui,tick,down}=launch(program,html,storage)
  assert.equal(ui.steeringAssist.querySelector('b').textContent,'Off')
  ui.settings.click()
  assert.match(ui.body.innerHTML,/Steering assist<\/span><b>Off/)
  ui.buttons.firstChild.click()
  await ui.start.click()
  down('ArrowUp')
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

test('main menu camera previews and saves the selected view for the next ride',async()=>{
  assert.match(html,/id="menuCamera"[^>]+aria-keyshortcuts="C"/)
  const storage=new Map([['ridgeline.1','{"sound":false,"best":92}']])
  const menu=launch(program,html,storage)
  await Promise.resolve()
  const camera=menu.ui.menuCamera
  assert.equal(camera.querySelector('span').textContent,'First person')
  camera.click()
  assert.equal(camera.querySelector('span').textContent,'Third person')
  assert.equal(menu.tick(2).chase,true)
  assert.equal(menu.ui.game.dataset.mode,'home')
  assert.equal(JSON.parse(storage.get('ridgeline.1')).best,92)
  menu.down('KeyC')
  assert.equal(menu.tick(1).chase,false)
  menu.down('KeyC',true)
  assert.equal(menu.tick(1).chase,false)
  menu.down('KeyC')
  const ride=launch(program,html,storage)
  assert.equal(ride.ui.menuCamera.querySelector('span').textContent,'Third person')
  await ride.ui.start.click()
  assert.equal(ride.tick(1).chase,true)
  ride.down('KeyC')
  assert.equal(ride.tick(1).chase,false)
  assert.equal(ride.ui.menuCamera.querySelector('span').textContent,'First person')
})

test('finish plays a clean full-window recording, pauses and returns to the same results',async()=>{
  const {tick,ui,down}=await ride()
  down('ArrowUp')
  const rider=tick(205)
  assert.ok(rider.drone)
  const frame=rider.drone.eye.slice()
  const at=rider.s
  down(' ')
  tick(120)
  Object.assign(rider,{s:2399.99,v:20,section:2})
  tick(420)
  const results=ui.rideTime.textContent
  assert.equal(ui.game.dataset.mode,'finish')
  assert.equal(ui.watchFilm.hidden,false)
  ui.watchFilm.click()
  for(const name of ['hud','results','fps','cameraBtn','message','home','modal','tour'])assert.equal(ui[name].hidden,true,name)
  assert.equal(ui.game.dataset.mode,'replay')
  const shot=tick(52)
  assert.ok(shot.replay&&!shot.drone&&shot.chase)
  assert.ok(Math.abs(shot.s-at)<.8)
  assert.ok(Math.hypot(...frame.map((x,i)=>x-shot.replay.eye[i]))<1)
  down(' ')
  const paused=shot.s
  tick(100)
  assert.equal(shot.s,paused)
  down(' ')
  tick(12)
  assert.ok(shot.s>paused)
  down('Escape')
  assert.equal(ui.game.dataset.mode,'finish')
  assert.equal(ui.rideTime.textContent,results)
  assert.equal(tick(1),rider)
  assert.equal(ui.world.style.opacity,'')
  ui.watchFilm.click()
  tick(1200)
  assert.equal(ui.game.dataset.mode,'finish')
  assert.equal(ui.rideTime.textContent,results)
  ui.watchFilm.click()
  ui.game.emit('click',{target:ui.world})
  assert.equal(ui.game.dataset.mode,'finish')
  await ui.again.click()
  assert.equal(tick(2).s,0)
})

test('fullscreen follows the replay gesture and pauses in background and restores results on browser exit',async()=>{
  const {ui,document,dispatch,down,tick}=await ride()
  down('ArrowUp')
  const p=tick(250)
  Object.assign(p,{s:2399.99,v:20,section:2})
  tick(450)
  ui.game.requestFullscreen=async()=>{document.fullscreenElement=ui.game}
  document.exitFullscreen=async()=>{document.fullscreenElement=null}
  ui.watchFilm.click()
  await Promise.resolve()
  const shot=tick(18)
  assert.equal(document.fullscreenElement,ui.game)
  const beforeHitch=shot.filmTime
  tick(1,4)
  assert.ok(Math.abs(shot.filmTime-beforeHitch-.25)<.0001)
  const before=shot.s
  document.hidden=true;dispatch('visibilitychange')
  tick(1200)
  assert.equal(shot.s,before)
  document.hidden=false;dispatch('visibilitychange')
  tick(10)
  assert.ok(shot.s>before&&shot.s-before<3)
  document.fullscreenElement=null;dispatch('fullscreenchange')
  assert.equal(ui.game.dataset.mode,'finish')
  ui.watchFilm.click()
  await Promise.resolve()
  down('Escape')
  assert.equal(document.fullscreenElement,null)
  assert.equal(ui.game.dataset.mode,'finish')
  ui.game.requestFullscreen=async()=>{throw new Error('Unsupported')}
  ui.watchFilm.click()
  await Promise.resolve()
  assert.equal(ui.game.dataset.mode,'replay')
  down('Escape')
  assert.equal(ui.game.dataset.mode,'finish')
})

test('pause and finish download the same local ride, including manual marks and a separate replay',async()=>{
  const {ui,down,tick,document}=await ride()
  const create=document.createElement,files=[]
  document.body={append(){}}
  document.createElement=tag=>tag!=='a'?create(tag):{
    click(){
      const file=resolveObjectURL(this.href)
      URL.revokeObjectURL(this.href)
      files.push({file,name:this.download})
    },remove(){}
  }
  down('ArrowUp')
  const p=tick(244)
  tick(1,5)
  down('KeyM')
  down('Escape')
  assert.equal(files.length,0)
  ui.dialogLog.click()
  assert.match(files[0].name,/^ridgeline-mx-pc-.*\.json$/)
  const during=JSON.parse(await files[0].file.text())
  assert.equal(during.summary.race.maxMs,200)
  assert.equal(during.markers.length,1)
  assert.equal(during.summary.race.worstFrames[0].id,during.markers[0].id)
  tick(10,1)
  ui.buttons.firstChild.click()
  tick(90)
  Object.assign(p,{s:2399.99,v:20,section:2})
  tick(450)
  assert.equal(ui.saveLog.hidden,false)
  ui.watchFilm.click()
  tick(30)
  down('KeyM')
  down('Escape')
  ui.saveLog.click()
  const after=JSON.parse(await files[1].file.text())
  assert.equal(after.summary.race.maxMs,200)
  assert.ok(after.summary.coast.samples>0)
  assert.ok(after.summary.replay.samples>0)
  assert.equal(after.markers.length,2)
  assert.equal(after.markers[0].id,during.markers[0].id)
  assert.ok(after.frames.length>during.frames.length)
  await ui.again.click()
  tick(200)
  down('Escape')
  ui.dialogLog.click()
  const next=JSON.parse(await files[2].file.text())
  assert.equal(next.markers.length,0)
  assert.equal(next.summary.replay.samples,0)
})

test('live presentation follows high refresh, peak timing and the saved Ultra setting',async()=>{
  const storage=new Map([['ridgeline.1','{"sound":false}']])
  const {ui,tick,down}=launch(program,html,storage,false,livePose())
  await new Promise(resolve=>setImmediate(resolve))
  ui.settings.click()
  assert.match(ui.body.innerHTML,/Supersampling<\/span><b>Adaptive/)
  ui.row6.click()
  assert.equal(JSON.parse(storage.get('ridgeline.1')).adaptiveUltra,false)
  assert.match(ui.body.innerHTML,/Supersampling<\/span><b>Fixed/)
  ui.buttons.firstChild.click()
  await ui.start.click()
  down('ArrowUp')
  const s=tick(300).s
  assert.ok(s>0)
  assert.match(ui.fps.dataset.peak,/16\.7 ms peak/)
  let previous=s
  for(let n=0;n<40;n++){
    const current=tick(1,240).s
    assert.ok(current>previous)
    previous=current
  }
  ui.pauseBtn.click()
  ui.buttons.firstChild.click()
  down('ArrowUp')
  assert.ok(tick(80).s>previous)
})

test('the course selector, coastal menu, full ride and local scores use the selected route',async()=>{
  const storage=new Map([['ridgeline.1',JSON.stringify({best:95,splits:[27,67,95],chase:true,sound:false})]])
  const {tick,ui,down}=launch(program,html,storage,false,undefined,'?track=blacktide&renderer=webgl2')
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(ui.trackPicker.children.length,tracks.length)
  assert.equal(ui.trackPicker.children[1].attr['aria-current'],'page')
  assert.match(ui.trackPicker.children[0].href,/track=eagle&renderer=webgl2/)
  assert.equal(ui.bestTime.parentNode.hidden,true)
  assert.equal(ui['track h1'].textContent,'Blacktide')
  assert.equal(tick(2).tour.index,2)
  await ui.start.click()
  down('ArrowUp')
  const grid=tick(2)
  assert.equal(grid.chase,true)
  assert.ok(grid.y>96)
  tick(5500)
  assert.equal(ui.game.dataset.mode,'finish')
  const save=JSON.parse(storage.get('ridgeline.1'))
  assert.deepEqual(save.splits,[27,67,95])
  assert.equal(save.best,95)
  assert.equal(save.records.blacktide.splits.length,3)
  assert.ok(save.records.blacktide.best>65&&save.records.blacktide.best<90)
  ui.watchFilm.click()
  const atHull=tick(2070)
  assert.ok(atHull.replay&&atHull.s>920&&atHull.s<1100)
  down('Escape')
  const eagle=launch(program,html,storage)
  assert.equal(eagle.ui.bestTime.textContent,'01:35.00')
  assert.equal(eagle.ui['track h1'].textContent,'Eagle Pass')
})
