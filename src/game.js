import {steeringPose} from './steering.js'
import {line,clamp,mix,LENGTH,GATES,NAMES,openRidge,placeName} from './course.js'
import {reset,practiceAt,step,STEP,beginCoast,coastStep} from './physics.js'
import {tourPlayer} from './tour-player.js'
import {openWorld} from './client-renderer.js'
import {Mix} from './audio.js'
import {release,handleReleases} from './update.js'
import {keepScreenAwake} from './awake.js'
import {paceControl,frameCounter,fpsMeter} from './pace.js'
import {rideClock} from './ride-clock.js'
const $=id=>document.getElementById(id)
const awake=keepScreenAwake(window,held=>{
  const status=$('screenState')
  if(status)status.textContent=held?' · Screen awake':''
})
const storage='ridgeline.1'
let data={edgeView:true,chase:false,sound:true,quality:'Auto',sensitivity:'Balanced',steeringAssist:true,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,fps:true,best:0,splits:[]}
try{Object.assign(data,JSON.parse(localStorage.getItem(storage)))}catch{}
if(data.quality==='Detail')data.quality='High'
// Earlier saves always wrote the old debug overlay's default of false.
if(!data.compactFPS){data.fps=true;data.compactFPS=true}
const params=new URLSearchParams(location.search)
const graphics={forceWebGL:params.get('renderer')==='webgl2'||params.has('forceWebGL'),software:params.get('renderer')==='wasm'}
const save=()=>{try{localStorage.setItem(storage,JSON.stringify(data))}catch{}}
const mixAudio=new Mix()
let p=reset(),mode='home',last,world,worldTask,rendererName='Preparing',acc=0
const clock=rideClock(loop)
let pose=[0,0,0],brightness=1,idleFrame=0,idleTime=-1000
let lookTouch,personal,lookTime=0,lookFrame=0
let manualHelmet=null
let touch=null,launchTime=0,hopQueued=false,steer=0,brake=0,count=0,elapsed=0,hintEnd=0,messageTimer
let pace,rememberedScale,completed
const meter=fpsMeter()
function beginMeter(){
  completed=frameCounter(world.renderer)
  meter.reset()
  $('fps').textContent='– FPS'
}
function updateMeter(dt,delivered){
  if(!data.fps)return
  const fps=meter.sample(dt,delivered)
  if(fps!==undefined)label('fps',fps+' FPS')
}
const keys=new Set()
function notify(message){
  $('message').textContent=message;$('message').hidden=false
  clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('message').hidden=true,2600)
}
const pad=x=>String(x).padStart(2,'0')
function time(t){
  const ticks=Math.round(t*100)
  return pad(Math.floor(ticks/6000))+':'+pad(Math.floor(ticks/100)%60)+'.'+pad(ticks%100)
}
function updateButtons(){
  const assist=$('steeringAssist')
  assist.setAttribute('aria-checked',String(data.steeringAssist))
  assist.querySelector('b').textContent=data.steeringAssist?'On':'Off'
  $('update').hidden=!release.ready||mode!=='home'
  if($('checkVersion'))$('checkVersion').textContent=release.ready?'Update game':'Check for updates'
  for(const id of ['sound','tourSound']){
    $(id).querySelector('use').setAttribute('href',data.sound?'#volume':'#quiet')
    $(id).setAttribute('aria-label',data.sound?'Mute sound':'Enable sound')
  }
  $('bestTime').textContent=time(data.best)
  $('bestTime').parentNode.hidden=!data.best
}
handleReleases(updateButtons,notify)
function toggleAssist(){
  data.steeringAssist=!data.steeringAssist
  launchTime=0
  save();updateButtons()
}
$('steeringAssist').onclick=toggleAssist
$('update').onclick=()=>release.apply()
function change(value){
  if(mode==='tour'&&value!=='tour')tour.end()
  mode=value;$('game').dataset.mode=mode
  cancelAnimationFrame(idleFrame)
  const live=mode==='count'||mode==='race'||mode==='coast'
  $('results').hidden=mode!=='finish'
  $('timerMark').setAttribute('href',mode==='coast'?'#flag':'#clock')
  if(mode!=='finish')lookTouch=null
  $('home').hidden=!['home','settings','loading','error'].includes(mode)
  $('tour').hidden=mode!=='tour'
  $('hud').hidden=!live
  $('cameraBtn').hidden=!(live||mode==='finish')
  $('load').hidden=mode!=='loading'
  $('modal').hidden=!['pause','settings','error','configure','install','installing'].includes(mode)
  $('fps').hidden=!((live||mode==='tour')&&data.fps)
  if(!live){clock.stop();releaseTouch();keys.clear();hopQueued=false;launchTime=0}
  updateButtons()
  mixAudio.drive(mode,p,data.sound)
}
function dialog(title,tag,second,body,actions,cancel){
  $('tag').textContent=tag;$('tag2').textContent=second;$('modalName').textContent=title
  $('body').innerHTML=body
  $('buttons').replaceChildren()
  actions.forEach(([text,fn],i)=>{
    const b=document.createElement('button');b.textContent=text;b.className=i===0?'primary':'secondary'
    b.addEventListener('click',fn);$('buttons').append(b)
  })
  $('dismiss').hidden=!cancel;$('dismiss').onclick=cancel||null
  $('modal').querySelector('.panel').scrollTop=0
  $('buttons').firstChild?.focus({preventScroll:true})
}
function toggle(){
  data.sound=!data.sound;save()
  if(data.sound)mixAudio.start()
  mixAudio.drive(mode,p,data.sound);updateButtons()
}
function placeBike([x,y,angle]){
  $('bike').style.transform='translate3d('+(x*100)+'%,'+(y*100)+'%,0) rotate('+angle+'deg)'
}
function render(){
  const menu=mode==='home'||mode==='settings'
  p.chase=!menu&&!p.tour&&data.chase
  p.edgeView=data.edgeView&&manualHelmet!==p.departure
  const external=p.chase||!!(p.departure&&p.edgeView)
  const view=p.tour?'tour':external?'chase':'helmet'
  if($('cameraBtn').dataset.view!==view){
    $('cameraBtn').dataset.view=$('game').dataset.view=view
    $('cameraBtn').setAttribute('aria-label',external?'Switch to helmet view':'Switch to chase view')
    $('world').setAttribute('aria-label',p.tour?'Panoramic track tour of Eagle Pass':external?'Chase view from behind the rider and bike':'Helmet view over the orange motocross handlebars')
  }
  world.draw(p,data.reduce,menu,pose,brightness)
  if(world.renderer.software&&!world.renderer.onframe)$('bike').hidden=world.snapshot.externalCamera
}
function switchCamera(){
  if(!['count','race','coast','finish'].includes(mode))return
  data.chase=$('cameraBtn').dataset.view!=='chase'
  // An explicit choice also wins during the automatic off-ridge shot.
  manualHelmet=data.chase?null:p.departure
  save()
  render()
}
$('cameraBtn').onclick=switchCamera
function idle(now){
  if(mode!=='home'||document.hidden||!world||data.reduce)return
  if(now-idleTime>(world.renderer.software?460:67)){render();idleTime=now}
  idleFrame=requestAnimationFrame(idle)
}
function menuView(alreadyDrawn=false){
  if(!world)return
  brightness=1;pose=[0,0,0]
  $('bike').style.opacity='';$('bike').style.filter='none';$('bike').style.transform='none'
  const software=world.renderer.software
  // The menu redraws at most 15 times a second. Avoid inheriting a
  // low racing resolution here after a demanding stretch of the ride.
  const scale=data.quality==='Auto'?Math.min(software?.70:1.62,ratio()):software?1:Math.min(1.86,ratio())
  world.resize(scale,data.quality)
  if(!alreadyDrawn)render()
  cancelAnimationFrame(idleFrame)
  idleTime=performance.now();idleFrame=requestAnimationFrame(idle)
}
function recoverRenderer(message){
  console.warn('Restarting local renderer',message)
  if(mode==='race'||mode==='count')pause()
  graphics.software=true;graphics.mainThread=true
  worldTask=null;world=null
  mount()
}
function mount(){
  if(!worldTask)worldTask=openWorld($('world'),name=>rendererName=name,{...graphics,quality:data.quality},recoverRenderer).then(w=>{
    world=w;pace=null;rememberedScale=undefined
    if(w.renderer.completedFrames!=null)w.renderer.onframe=frame=>{
      $('bike').hidden=frame.externalCamera
      if(!['home','settings'].includes(mode))placeBike(frame.cockpit)
    }
    if(mode==='home'||mode==='settings')menuView(w.renderer.completedFrames===0)
    else if(mode==='tour'){rideQuality();beginMeter();tour.resume()}
    else if(mode!=='loading'){rideQuality();render()}
    $('bike').hidden=!w.renderer.software
    $('preparing').hidden=true
    return w
  }).catch(err=>{
    worldTask=null;world=null;rendererName='Unavailable'
    $('preparing').textContent='Tap Start ride to reload the track'
    console.error(err);return null
  })
  return worldTask
}
Object.defineProperty(window,'RidgelineMX',{value:Object.freeze({
  engine:'Three.js r188',get renderer(){return rendererName},version:release.version,
  snapshot:()=>world?.snapshot?structuredClone(world.snapshot):null
})})
function ratio(){
  if(world?.renderer.software)return data.quality==='High'?1.14:data.quality==='Speed'?.47:.70
  return data.quality==='High'?2.35:data.quality==='Speed'?1.05:Math.min(devicePixelRatio<1.2?1.35:devicePixelRatio,1.78)
}
function rideQuality(){
  const ceiling=ratio()
  pace=data.quality==='Auto'?paceControl(world.renderer.software,ceiling,rememberedScale):null
  world.resize(pace?.scale??ceiling,data.quality)
}
function home(){
  p=reset();change('home');menuView();$('start').focus({preventScroll:true})
  release.check()
}
const tour=tourPlayer({
  draw(state,dt,playing){
    if(!world||mode!=='tour')return
    p=state
    const done=completed()
    updateMeter(dt,done)
    if(playing&&pace){
      const scale=pace.sample(dt,done)
      if(scale!==undefined)world.resize(scale,data.quality)
    }
    render()
    mixAudio.drive(mode,p,data.sound)
  },
  toggle,close:home,ride:station=>start(station)
})
async function explore(){
  if(mode!=='home')return
  if(data.sound)mixAudio.start()
  change('loading')
  const w=await mount()
  if(!w){home();notify('Could not load the track tour');return}
  rideQuality()
  beginMeter()
  pose=[0,0,0];brightness=1
  change('tour')
  tour.begin(data.reduce)
}
$('tourBtn').onclick=explore
function options(paused=false){
  const back=paused?pause:home
  change(paused?'configure':'settings')
  const rows=[
    ['Sound',data.sound?'On':'Off',toggle],
    ['Graphics',data.quality,()=>{
      const values=['Auto','High','Speed']
      data.quality=values[(values.indexOf(data.quality)+1)%3]
      if(world){if(paused){rideQuality();render()}else menuView()}
    }],
    ['Steering assist',data.steeringAssist?'On':'Off',toggleAssist],
    ['Steering sensitivity',data.sensitivity,()=>{const v=['Balanced','Quick','Gentle'];data.sensitivity=v[(v.indexOf(data.sensitivity)+1)%3]}],
    ['Chase on ridge launch',data.edgeView?'Auto':'Off',()=>data.edgeView=!data.edgeView],
    ['Reduced motion',data.reduce?'On':'Off',()=>data.reduce=!data.reduce],
    ['Show FPS',data.fps?'On':'Off',()=>data.fps=!data.fps]
  ]
  const actions=[['Done',back]]
  if(!release.installed()&&!paused)actions.push(['Install game',install])
  dialog('Settings','MX','Ridgeline',rows.map(([key,v],i)=>'<button class="row" id="row'+i+'"><span>'+key+'</span><b>'+v+'</b></button>').join('')+
    '<p class="note">Throttle is automatic. Drag to steer, pull down to brake and swipe up to jump. '+(data.steeringAssist?'With assist on, the bike follows bends. Flick left on the open ridge to launch.':'With assist off, releasing the bars holds your heading. Steer through every bend.')+'</p><p class="meta">v'+release.version+' · '+rendererName+(release.offline?' · Offline ready':'')+'<span id="screenState">'+(awake.held?' · Screen awake':'')+'</span></p>'+
    (paused?'':'<button id="checkVersion">'+(release.ready?'Update game':'Check for updates')+'</button>'),actions,back)
  if(!paused)$('checkVersion').onclick=()=>{if(release.ready)release.apply();else release.check(true)}
  rows.forEach(([,v,fn],i)=>$('row'+i).onclick=()=>{fn();save();options(paused);$('row'+i).focus({preventScroll:true})})
}
async function install(){
  if(release.native){await release.install();options();return}
  dialog('Install game','MX','Ridgeline','<p class="note">Open this page in Chrome on your Android phone. Open the three-dot menu, tap <b>Add to Home screen</b>, then choose <b>Install</b> if available.</p><p class="note">When a new version is ready, tap Update on the start screen.</p>',[['Got it',()=>options()]],()=>options())
}
function pause(){
  change('pause')
  dialog('Paused','Track 01','Eagle Pass','<div class="line">'+NAMES[p.section]+'<b>'+time(p.time)+'</b></div><div class="line">To finish<b>'+Math.ceil(LENGTH-p.s)+' m</b></div>',
    [['Resume',resume],['Restart ride',()=>start(p.start)],['Settings',()=>options(true)],['Exit ride',home]],resume)
}
function resume(){
  if(data.sound)mixAudio.start()
  change('count');count=1.1;revive()
}
function finish(){
  personal=!p.practice&&(!data.best||p.time<data.best)
  if(personal){data.best=p.time;data.splits=[...p.splits,p.time];save()}
  beginCoast(p)
  releaseTouch();keys.clear();hopQueued=false
  change('coast')
  const splits=[0,...p.splits,p.time]
  $('personal').textContent=p.practice?'PRACTICE':personal?'PERSONAL BEST':'FINISH'
  $('rideTime').textContent=time(p.time)
  const cell=(title,value)=>'<div><small>'+title+'</small><b>'+value+'</b></div>'
  $('splits').innerHTML=p.practice?'':NAMES.map((name,i)=>cell(name,time(splits[i+1]-splits[i]))).join('')
  $('viewSplits').hidden=!!p.practice
  $('metrics').innerHTML=cell('Top speed',Math.round(p.top*3.6)+' km/h')+
    cell('Airtime',p.airtime.toFixed(1)+' s')+cell('Best jump',p.bestAir.toFixed(1)+' s')
  $('splits').hidden=true
  $('viewSplits').setAttribute('aria-expanded','false')
  $('viewSplits').textContent='Splits'
  setStats(true)
  revive()
}
function setStats(show){
  $('summary').hidden=$('hideStats').hidden=!show
  $('showStats').hidden=show
}
$('hideStats').onclick=()=>setStats(false)
$('showStats').onclick=()=>setStats(true)
$('viewSplits').onclick=()=>{
  const visible=$('splits').hidden
  $('splits').hidden=!visible
  $('viewSplits').setAttribute('aria-expanded',String(visible))
  $('viewSplits').textContent=visible?'Less':'Splits'
}
$('again').onclick=()=>start(p.start)
$('exit').onclick=home
function stopAtLookout(){
  change('finish')
  lookTime=lookFrame=performance.now()
  world.resize(world.renderer.software?1:Math.min(1.86,ratio()),data.quality)
  render()
  notify('Drag to look around')
  idleFrame=requestAnimationFrame(lookAround)
}
function lookAround(now){
  if(mode!=='finish'||document.hidden)return
  const k=p.coast,dt=clamp((now-lookTime)*.001,0,.2)
  lookTime=now
  const dx=k.targetYaw-k.yaw,dy=k.targetLook-k.look
  const moved=Math.abs(dx)+Math.abs(dy)>.0005
  const follow=1-Math.exp(-dt*20)
  k.yaw+=dx*follow;k.look+=dy*follow
  if(moved||lookTouch||(!data.reduce&&now-lookFrame>(world.renderer.software?480:67))){
    const exploring=!!lookTouch||moved
    const scale=world.renderer.software?(exploring?.60:1):Math.min(1.86,ratio())
    if(k.scale!==scale){k.scale=scale;world.resize(scale,data.quality)}
    lookFrame=now
    const angle=Math.atan2(Math.sin(k.yaw),Math.cos(k.yaw))
    const offset=-clamp(angle,-1.3,1.3)*.84
    pose=[offset,Math.sin(k.look)*1.69,0]
    if(world.renderer.software){
      $('bike').style.opacity=String(clamp((1.28-Math.abs(angle))*2.8))
      if(!world.renderer.onframe)placeBike(pose)
    }
    render()
  }
  idleFrame=requestAnimationFrame(lookAround)
}
function revive(){
  acc=0;beginMeter()
  pace?.resume()
  last=clock.start(world.renderer.completedFrames!=null)
}
async function start(station){
  if(mode==='loading')return
  if(data.sound)mixAudio.start()
  $('bike').style.opacity=''
  p=Number.isFinite(station)?practiceAt(station):reset();elapsed=0;hintEnd=0;change('loading')
  const w=await mount()
  if(!w){
    change('error')
    dialog('Ride unavailable','MX','Eagle Pass','<p class="note">Chrome could not load the 3D course. Check your connection and graphics acceleration, then reload.</p>',[['Reload',()=>location.reload()],['Main menu',home]],home)
    return
  }
  if(document.hidden){pause();return}
  rideQuality()
  pose=[0,0,0];brightness=1
  count=2.55;change('count');paint();render()
  $('hint').innerHTML=p.practice?'Practice &nbsp;·&nbsp; Drag to steer':'<svg><use href="#drag"/></svg>Steer &nbsp;·&nbsp; ↑ Jump &nbsp;·&nbsp; ↓ Brake'
  hintEnd=4.4
  revive()
}
function releaseTouch(){
  steer=0;brake=0;touch=null;$('stick').hidden=true
}
const padEl=$('touch')
padEl.addEventListener('pointerdown',e=>{
  if(mode==='finish'){
    if(lookTouch)return
    padEl.setPointerCapture(e.pointerId)
    lookTouch={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:p.coast.targetYaw,pitch:p.coast.targetLook}
    $('message').hidden=true
    return
  }
  if(!['race','count'].includes(mode))return
  launchTime=0
  if(touch){if(mode==='race'&&e.pointerType==='touch')hopQueued=true;return}
  padEl.setPointerCapture(e.pointerId)
  const b=padEl.getBoundingClientRect()
  const scale={Quick:.143,Balanced:.205,Gentle:.286}[data.sensitivity]||.205
  touch={id:e.pointerId,initial:e.clientX,started:e.timeStamp,width:b.width,x:e.clientX,y:e.clientY,range:clamp(b.width*scale,48,146),jumpRange:clamp(b.height*.071,37,67),jumped:false}
  const stick=$('stick');stick.hidden=false;stick.style.left=e.clientX-b.left+'px';stick.style.top=e.clientY-b.top+'px'
  stick.firstChild.style.transform='none'
})
padEl.addEventListener('pointermove',e=>{
  if(mode==='finish'&&e.pointerId===lookTouch?.id){
    const c=p.coast
    c.targetYaw=lookTouch.yaw+(lookTouch.x-e.clientX)*2.65/padEl.clientWidth
    c.targetLook=clamp(lookTouch.pitch+(e.clientY-lookTouch.y)*1.9/padEl.clientHeight,-.48,.61)
    return
  }
  if(touch?.id!==e.pointerId)return
  const dx=e.clientX-touch.x,dy=e.clientY-touch.y
  const axis=clamp(dx/touch.range,-1,1)
  steer=Math.sign(axis)*clamp((Math.abs(axis)-.044)/.956)
  brake=clamp((dy-21)/78)
  if(dy < -touch.jumpRange&&!touch.jumped&&mode==='race'){
    hopQueued=true;touch.jumped=true
  }
  if(dy>-.32*touch.jumpRange)touch.jumped=false
  if(Math.abs(dx)>touch.range)touch.x=e.clientX-steer*touch.range
  $('stick').firstChild.style.transform='translate('+steer*43+'px,'+(brake*27-clamp(-dy/touch.jumpRange)*32)+'px)'
})
// A deliberate, long left flick is an accessible alternative to holding
// full lock. A new touch cancels it, and it releases as soon as we take off.
padEl.addEventListener('pointerup',e=>{
  if(!data.steeringAssist||mode!=='race'||touch?.id!==e.pointerId||!openRidge(line(p.s))||p.departure||p.resetTime)return
  const dx=touch.initial-e.clientX,dy=e.clientY-touch.y
  if(e.timeStamp-touch.started<460&&dx>touch.width*.34&&Math.abs(dy)<dx*.72&&dy<43){
    launchTime=p.v<5?1.88:1.04
  }
})
for(const type of ['pointerup','lostpointercapture','pointercancel'])padEl.addEventListener(type,e=>{if(touch?.id===e.pointerId)releaseTouch();if(lookTouch?.id===e.pointerId)lookTouch=null})
// Keep the countdown, hints and static labels out of the paint loop when
// their content hasn't changed. The timer still follows the physics clock.
function label(id,value){
  const element=$(id),text=String(value)
  if(element.textContent!==text)element.textContent=text
}
function paint(){
  label('count',mode==='count'?Math.ceil(count):p.time<.57?'GO!':'')
  label('time',time(p.time))
  label('kmh',Math.round(p.v*3.6));label('gear',p.gear)
  $('gear').nextElementSibling.firstChild.style.transform='scaleX('+clamp(p.rpm/8900)+')'
  $('progress').style.transform='scaleX('+p.s/LENGTH+')'
  $('pin').style.left=p.s/LENGTH*100+'%'
  label('left',mode==='coast'?'Eagle Pass':LENGTH-p.s>999?((LENGTH-p.s)/1000).toFixed(2)+' km':Math.ceil(LENGTH-p.s)+' m')
  label('section',mode==='coast'?(p.practice?'Practice':personal?'Personal best':'Finish'):placeName(p.s,p.section))
  $('brake').style.opacity=String(p.brake)
  const flight=p.air>.19&&!p.grounded&&!p.resetTime
  if($('flight').hidden===flight)$('flight').hidden=!flight
  if(flight)label('flight','AIR  '+p.air.toFixed(1)+' s')
  if($('recover').hidden===!!p.resetTime)$('recover').hidden=!p.resetTime
  if(p.resetTime)$('recover').style.opacity=String(clamp(Math.min((.76-p.resetTime)/.23,p.resetTime/.3)))
  if(data.steeringAssist&&mode==='race'&&!p.practice&&hintEnd===4.4&&p.time>2.65&&p.time<5.28&&!p.departure){
    label('hint','Flick left to launch off the ridge')
  }else if(elapsed>hintEnd||p.departure)label('hint','')
  const calm=data.reduce?.16:1
  const bob=(Math.sin(elapsed*77)*.28*(.2+p.rpm/8400)+Math.sin(p.s*1.9)*.54*p.rough+p.travel*9+p.kick*3)*calm
  const light=world.groundLight(p.s+1,p.u)
  p.shade=mix(p.shade,1-light,.41)
  const shade=Math.round((1-p.shade*.42)*24)/24
  brightness=shade
  if(world.renderer.software&&p.lastShade!==shade){$('bike').style.filter=shade===1?'none':'brightness('+shade+')';p.lastShade=shade}
  pose=steeringPose(p,calm,bob+Math.sin(elapsed*2)*.24*calm)
  if(world.renderer.software&&!world.renderer.onframe)placeBike(pose)
}
function loop(t){
  if(!['race','count','coast'].includes(mode))return
  const realDt=Math.max(0,(t-last)/1000)
  // A native callback just after a gap update needs no duplicate submission.
  if(world.renderer.completedFrames!=null&&realDt<.004)return
  let dt=clamp(realDt,0,.48)
  last=t;elapsed+=dt
  if(mode==='count'){
    count-=dt
    if(count<=0)change('race')
  }else if(mode==='coast'){
    acc+=dt
    while(acc>=STEP){
      acc-=STEP
      const stopped=coastStep(p,STEP)
      if(data.sound)mixAudio.contact(p)
      if(stopped){paint();stopAtLookout();return}
    }
  }else{
    const old=p.section
    acc+=dt
    const input={assist:data.steeringAssist ? .55 : 0,steer:steer+Number(keys.has('ArrowRight')||keys.has('d'))-Number(keys.has('ArrowLeft')||keys.has('a')),brake:brake||Number(keys.has('ArrowDown')||keys.has('s')||keys.has(' '))}
    while(acc>=STEP){
      acc-=STEP
      if(p.departure||p.resetTime||p.guard||input.steer>.5)launchTime=0
      if(launchTime>0){
        launchTime-=STEP
        input.steer=-1
      }else if(!touch&&!keys.size)input.steer=0
      input.jump=hopQueued
      hopQueued=false
      const crossed=step(p,STEP,input)
      if(data.sound)mixAudio.contact(p)
      if(crossed){finish();paint();render();return}
    }
    if(!p.practice&&old!==p.section){$('hint').textContent='Split '+p.section+'   ·   '+time(p.splits.at(-1));hintEnd=elapsed+2}
  }
  mixAudio.drive(mode,p,data.sound)
  const delivered=completed()
  if(pace&&(mode==='count'||mode==='race')){
    const scale=pace.sample(realDt,delivered,mode==='count')
    if(scale!==undefined)world.resize(scale,data.quality)
    if(mode==='race')rememberedScale=pace.scale
  }
  updateMeter(realDt,delivered)
  paint();render()
}
$('settings').onclick=()=>options()
$('sound').onclick=toggle
$('start').onclick=()=>start()
$('pauseBtn').onclick=pause
addEventListener('keydown',e=>{
  if(e.repeat)return
  if(mode==='tour'){tour.key(e);return}
  if(e.code==='KeyC'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){switchCamera();return}
  if(e.key==='Escape'){
    if(mode==='race'||mode==='count')pause()
    else if(mode==='finish')setStats($('summary').hidden)
    else if(!$('modal').hidden)$('dismiss').click()
    return
  }
  if(mode==='race'||mode==='count'){
    if(e.key===' '||e.key.startsWith('Arrow'))e.preventDefault()
    if(mode==='race'&&(e.key==='ArrowUp'||e.key==='w'))hopQueued=true
    keys.add(e.key)
  }
})
addEventListener('keyup',e=>keys.delete(e.key))
addEventListener('blur',()=>{releaseTouch();keys.clear();hopQueued=false})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    clock.stop()
    if(mode==='race'||mode==='count')pause()
    mixAudio.suspend()
  }else{
    if(mode==='finish'){cancelAnimationFrame(idleFrame);idleFrame=requestAnimationFrame(lookAround)}
    if(mode==='coast')revive()
    if(mode==='tour'&&world){beginMeter();tour.resume()}
    if(mode==='home'){cancelAnimationFrame(idleFrame);idleFrame=requestAnimationFrame(idle)}
    if(data.sound&&mixAudio.ctx){mixAudio.start();mixAudio.drive(mode,p,data.sound)}
  }
})
addEventListener('resize',()=>{
  if(!world)return
  world.resize()
  // The animation loop already has the next frame scheduled during play.
  if(mode!=='count'&&mode!=='race'&&mode!=='coast')render()
})
document.addEventListener('contextmenu',e=>e.preventDefault())
change('home')
mount()
