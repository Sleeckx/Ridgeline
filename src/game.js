import {tracks,track,route} from './tracks.js'
import {setupTracks,syncTrackLinks} from './track-menu.js'
import {tourPose} from './tour.js'
import {dronePath} from './drone-path.js'
import {raceFilm} from './race-film.js'
import {initialGraphics,graphicsPresets} from './pc-graphics.js'
import {steeringPose} from './steering.js'
import {mouseLook} from './mouse-look.js'
import {fitBike} from './viewport.js'
import {clamp,mix,LENGTH,NAMES,placeName} from './course.js'
import {reset,practiceAt,step,STEP,beginCoast,coastStep} from './physics.js'
import {tourPlayer} from './tour-player.js'
import {openWorld} from './client-renderer.js'
import {Mix} from './audio.js'
import {release,handleReleases} from './update.js'
import {keepScreenAwake} from './awake.js'
import {paceControl,frameCounter,fpsMeter} from './pace.js'
import {rideClock,motionClock} from './ride-clock.js'
import {performanceLog} from './performance-log.js'
const $=id=>document.getElementById(id)
const awake=keepScreenAwake(window,held=>{
  const status=$('screenState')
  if(status)status.textContent=held?' · Screen awake':''
})
const trackNumber=setupTracks(tracks,track)
const storage='ridgeline.1'
let data={adaptiveUltra:true,edgeView:true,chase:false,sound:true,quality:'Ultra',steeringAssist:true,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,fps:true,best:0,splits:[]}
try{Object.assign(data,JSON.parse(localStorage.getItem(storage)))}catch{}
// Keep existing Eagle Pass records intact when switching courses.
const records=data.records||={}
const personalRecord=route?(records[track.id]||={}):data
data.quality=initialGraphics(data)
data.pcGraphics=true
// Earlier saves always wrote the old debug overlay's default of false.
if(!data.compactFPS){data.fps=true;data.compactFPS=true}
const params=new URLSearchParams(location.search)
const graphics={forceWebGL:params.get('renderer')==='webgl2'||params.has('forceWebGL'),software:params.get('renderer')==='wasm'}
const save=()=>{try{localStorage.setItem(storage,JSON.stringify(data))}catch{}}
const mixAudio=new Mix()
let p=reset(),mode='home',last,world,worldTask,rendererName='Preparing',acc=0
const clock=rideClock(loop),motion=motionClock()
let film=null,filmTime=0,log
let pose=[0,0,0],brightness=1,idleFrame=0
let personal,lookTime=0,menuClock=0
const canLook=()=>mode==='count'||mode==='race'||mode==='coast'||mode==='finish'
const look=mouseLook($('lookArea'),canLook,()=>{$('message').hidden=true})
let manualHelmet=null
let hopQueued=false,count=0,elapsed=0,hintEnd=0,messageTimer
let pace,rememberedScale,completed
const meter=fpsMeter()
function beginMeter(){
  completed=frameCounter(world.renderer)
  meter.reset()
  $('fps').textContent='– FPS'
  $('fps').dataset.peak=''
}
function updateMeter(dt,delivered){
  if(!data.fps)return
  const fps=meter.sample(dt,delivered)
  if(fps!==undefined){
    label('fps',fps+' FPS')
    $('fps').dataset.peak=meter.peakMs.toFixed(1)+' ms peak'
  }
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
  syncTrackLinks($('trackPicker'),release.bypassCache)
  if($('cacheState'))$('cacheState').textContent=release.offline?' · Offline ready':''
  const camera=$('menuCamera'),view=data.chase?'Third person':'First person'
  camera.querySelector('span').textContent=view
  camera.title='Switch to '+(data.chase?'first':'third')+' person'
  camera.setAttribute('aria-label',view+'. '+camera.title)
  const assist=$('steeringAssist')
  assist.setAttribute('aria-checked',String(data.steeringAssist))
  assist.querySelector('b').textContent=data.steeringAssist?'On':'Off'
  $('update').hidden=!release.ready||mode!=='home'
  if($('checkVersion'))$('checkVersion').textContent=release.ready?'Update game':'Check for updates'
  for(const id of ['sound','tourSound']){
    $(id).querySelector('use').setAttribute('href',data.sound?'#volume':'#quiet')
    $(id).setAttribute('aria-label',data.sound?'Mute sound':'Enable sound')
  }
  $('bestTime').textContent=time(personalRecord.best||0)
  $('bestTime').parentNode.hidden=!personalRecord.best
}
handleReleases(updateButtons,notify)
function toggleAssist(){
  data.steeringAssist=!data.steeringAssist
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
  if(!canLook())look.reset()
  $('home').hidden=!['home','settings','loading','error'].includes(mode)
  $('tour').hidden=mode!=='tour'
  $('hud').hidden=!live
  $('cameraBtn').hidden=!(live||mode==='finish')
  $('load').hidden=mode!=='loading'
  $('modal').hidden=!['pause','settings','error','configure','install','installing'].includes(mode)
  $('fps').hidden=!((live||mode==='tour')&&data.fps)
  if(!live){clock.stop();keys.clear();hopQueued=false;log?.suspend()}
  fitBike($('bike'),$('game'),value==='home'||value==='settings')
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
  if(mode==='replay'){drawFilm();return}
  const shooting=mode==='count'||mode==='race'||mode==='coast'
  p.filmTime=shooting?filmTime:undefined
  const menu=mode==='home'||mode==='settings'
  p.viewYaw=look.yaw;p.viewPitch=look.pitch
  p.chase=!p.tour&&data.chase
  p.edgeView=data.edgeView&&manualHelmet!==p.departure
  const display=menu&&track.homeShot!=null
    ? tourPose(track.homeShot,.49+.41*Math.sin(menuClock*.091),menuClock)
    : shooting&&world.motion ? world.motion.sample(p,acc/STEP) : p
  display.drone=shooting?dronePath(display):null
  if(shooting)cockpit(display)
  const external=p.chase||!!(p.departure&&p.edgeView)
  const view=p.tour?'tour':external?'chase':'helmet'
  if($('cameraBtn').dataset.view!==view){
    $('cameraBtn').dataset.view=$('game').dataset.view=view
    $('cameraBtn').setAttribute('aria-label',external?'Switch to helmet view':'Switch to chase view')
    $('world').setAttribute('aria-label',p.tour?'Panoramic track tour of '+track.name:external?'Chase view from behind the rider and bike':'Helmet view over the orange motocross handlebars')
  }
  if(shooting&&log?.recording)log.draw(p,data,pose,brightness,display)
  else world.draw(display,data.reduce,menu,pose,brightness)
  if(world.renderer.software&&!world.renderer.onframe){
    $('bike').hidden=world.snapshot.externalCamera
    if(!menu)placeBike(world.snapshot.cockpit)
  }
}
function switchCamera(){
  if(!['home','count','race','coast','finish'].includes(mode))return
  data.chase=mode==='home'?!data.chase:$('cameraBtn').dataset.view!=='chase'
  // An explicit choice also wins during the automatic off-ridge shot.
  manualHelmet=data.chase?null:p.departure
  save()
  updateButtons()
  if(world)render()
}
$('menuCamera').onclick=switchCamera
$('cameraBtn').onclick=switchCamera
function idle(){
  if(mode!=='home'||document.hidden||!world||data.reduce)return
  menuClock=performance.now()*.001
  render()
  idleFrame=requestAnimationFrame(idle)
}
function menuView(alreadyDrawn=false){
  if(!world)return
  menuClock=data.reduce?0:performance.now()*.001
  brightness=1;pose=[0,0,0]
  $('bike').style.opacity='';$('bike').style.filter='none';$('bike').style.transform='none'
  const software=world.renderer.software
  world.setAdaptive?.(false)
  // Avoid inheriting a low racing resolution after a demanding stretch.
  const scale=data.quality==='Auto'?Math.min(software?.70:1.62,ratio()):sceneryScale()
  world.resize(scale,data.quality)
  if(!alreadyDrawn||software||data.chase||route)render()
  cancelAnimationFrame(idleFrame)
  idleFrame=requestAnimationFrame(idle)
}
function recoverRenderer(message){
  console.warn('Restarting local renderer',message)
  if(mode==='race'||mode==='count')pause()
  if(mode==='replay')endFilm(false)
  graphics.software=true;graphics.mainThread=true
  worldTask=null;world=null
  mount()
}
function mount(){
  if(!worldTask)worldTask=openWorld($('world'),name=>rendererName=name,{...graphics,quality:data.quality,initialScale:ratio()},recoverRenderer).then(w=>{
    world=w;pace=null;rememberedScale=undefined
    if(log)log.attach(w,$('world'))
    if(w.renderer.completedFrames!=null)w.renderer.onPerformanceFrame=sample=>log?.workerFrame(sample)
    if(w.renderer.completedFrames!=null)w.renderer.onframe=frame=>{
      $('bike').hidden=frame.externalCamera
      if(!['home','settings'].includes(mode))placeBike(frame.cockpit)
    }
    if(mode==='home'||mode==='settings')menuView(w.renderer.completedFrames===0)
    else if(mode==='tour'){rideQuality();beginMeter();tour.resume()}
    else if(mode==='finish')stopAtLookout(true)
    else if(mode!=='loading'){rideQuality();render()}
    $('bike').hidden=!w.renderer.software||!!(route&&mode==='home')
    $('preparing').hidden=true
    return w
  }).catch(err=>{
    worldTask=null;world=null;rendererName='Unavailable'
    $('preparing').textContent='Select Start ride to reload the track'
    console.error(err);return null
  })
  return worldTask
}
Object.defineProperty(window,'RidgelineMX',{value:Object.freeze({
  engine:'Three.js r188',get renderer(){return rendererName},version:release.version,
  snapshot:()=>world?.snapshot?structuredClone(world.snapshot):null
})})
function ratio(){
  if(data.quality==='Ultra')return world?.renderer.software?1.14:Math.max(2,devicePixelRatio)
  if(world?.renderer.software)return data.quality==='High'?1.14:data.quality==='Speed'?.47:.70
  return data.quality==='High'?2.35:data.quality==='Speed'?1.05:Math.min(devicePixelRatio<1.2?1.35:devicePixelRatio,1.78)
}
function sceneryScale(exploring=false){
  if(world.renderer.software)return exploring?.6:1
  return data.quality==='Ultra'?ratio():Math.min(1.86,ratio())
}
function rideQuality(){
  world.setAdaptive?.(data.quality==='Ultra'&&data.adaptiveUltra)
  const ceiling=ratio()
  pace=data.quality==='Auto'?paceControl(world.renderer.software,ceiling,rememberedScale):null
  world.resize(pace?.scale??ceiling,data.quality)
}
function home(){
  film=null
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
const logButton='<button id="dialogLog" class="saveLog"><svg aria-hidden="true"><use href="#download"/></svg>Save performance log</button>'
function saveLog(){
  if(!log?.length)return
  try{log.download()}
  catch(error){console.warn('Performance log download failed',error);notify('Could not save the log. Try again before restarting.')}
}
$('saveLog').onclick=saveLog
function options(paused=false){
  const back=paused?pause:home
  change(paused?'configure':'settings')
  const rows=[
    ['Sound',data.sound?'On':'Off',toggle],
    ['Graphics',data.quality,()=>{
      const values=graphicsPresets
      data.quality=values[(values.indexOf(data.quality)+1)%values.length]
      if(world){if(paused){rideQuality();render()}else menuView()}
    }],
    ['Steering assist',data.steeringAssist?'On':'Off',toggleAssist],
    ['Chase on ridge launch',data.edgeView?'Auto':'Off',()=>data.edgeView=!data.edgeView],
    ['Reduced motion',data.reduce?'On':'Off',()=>data.reduce=!data.reduce],
    ['Show FPS',data.fps?'On':'Off',()=>data.fps=!data.fps]
  ]
  if(data.quality==='Ultra'&&!world?.renderer.software){
    rows.push(['Supersampling',data.adaptiveUltra?'Adaptive':'Fixed',()=>{
      data.adaptiveUltra=!data.adaptiveUltra
      if(paused)world?.setAdaptive?.(data.adaptiveUltra)
    }])
  }
  const actions=[['Done',back]]
  if(!release.installed()&&!paused)actions.push(['Install game',install])
  dialog('Settings','MX','Ridgeline',rows.map(([key,v],i)=>'<button class="row" id="row'+i+'"><span>'+key+'</span><b>'+v+'</b></button>').join('')+
    '<p class="note">Hold ↑ to accelerate and ↓ to brake. Steer with ← and →. Drag to look around and release to face forward. Press Space to jump, C to switch cameras and Esc to pause. Press M to mark a stutter. Save the local performance log before starting another ride. '+(data.steeringAssist?'Steering assist helps you follow bends.':'With assist off, releasing the keys holds your heading.')+'</p><p class="meta">v'+release.version+' · '+rendererName+'<span id="cacheState">'+(release.offline?' · Offline ready':'')+'</span><span id="screenState">'+(awake.held?' · Screen awake':'')+'</span></p>'+
    (log?.length?logButton:'')+
    (paused?'':'<button id="checkVersion">'+(release.ready?'Update game':'Check for updates')+'</button>'),actions,back)
  if(log?.length)$('dialogLog').onclick=saveLog
  if(!paused)$('checkVersion').onclick=()=>{if(release.ready)release.apply();else release.check(true)}
  rows.forEach(([,v,fn],i)=>$('row'+i).onclick=()=>{fn();save();options(paused);$('row'+i).focus({preventScroll:true})})
}
async function install(){
  if(release.native){await release.install();options();return}
  dialog('Install game','MX','Ridgeline','<p class="note">In Chrome or Edge, select the install icon in the address bar if available, then choose <b>Install</b>.</p><p class="note">When a new version is ready, select Update on the start screen.</p>',[['Got it',()=>options()]],()=>options())
}
function pause(){
  change('pause')
  dialog('Paused','Track '+trackNumber,track.name,'<div class="line">'+NAMES[p.section]+'<b>'+time(p.time)+'</b></div><div class="line">To finish<b>'+Math.ceil(LENGTH-p.s)+' m</b></div>'+(log?.length?logButton:''),
    [['Resume',resume],['Restart ride',()=>start(p.start)],['Settings',()=>options(true)],['Exit ride',home]],resume)
  if(log?.length)$('dialogLog').onclick=saveLog
}
function resume(){
  if(data.sound)mixAudio.start()
  change('count');count=1.1;revive()
}
function finish(){
  personal=!p.practice&&(!personalRecord.best||p.time<personalRecord.best)
  if(personal){personalRecord.best=p.time;personalRecord.splits=[...p.splits,p.time];save()}
  beginCoast(p)
  keys.clear();hopQueued=false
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
// The finish pose and all timing data stay intact throughout playback.
// Use browser fullscreen on a user gesture, with the whole game viewport
// as the fallback when the host does not expose the Fullscreen API.
let showing=null
function drawFilm(){
  const show=showing
  if(!show||!world)return
  const frame=film.read(show.time,show.frame)
  $('world').style.opacity=String(film.opacity(show.time))
  if(log?.recording)log.draw(frame,data,[0,0,0],1)
  else world.draw(frame,data.reduce,false,[0,0,0],1)
  if(!show.paused&&data.sound)mixAudio.contact(frame)
  mixAudio.drive('replay',frame,data.sound&&!show.paused)
}
function projectFilm(now){
  if(mode!=='replay'||!showing||document.hidden||showing.paused)return
  const show=showing
  // A missed display frame should skip ahead by the full elapsed time.
  const dt=show.last===null?0:Math.max(0,(now-show.last)*.001)
  show.last=now
  const motionMs=motion.step(dt*1000,performance.now())
  show.time+=motionMs*.001
  if(show.time>=film.duration){endFilm();return}
  log?.begin('replay',now,true,show.time,motionMs)
  if(pace&&dt){
    const scale=pace.sample(dt,completed())
    if(scale!==undefined)world.resize(scale,data.quality)
  }
  drawFilm()
  log?.end()
  idleFrame=requestAnimationFrame(projectFilm)
}
function resumeFilm(){
  cancelAnimationFrame(idleFrame)
  showing.last=null
  motion.reset()
  if(!showing.paused)idleFrame=requestAnimationFrame(projectFilm)
}
function endFilm(redraw=true){
  if(!showing)return
  const exit=showing.fullscreen&&document.fullscreenElement===$('game')
  showing=null
  if(exit)document.exitFullscreen?.().catch(()=>{})
  $('world').style.opacity=''
  $('cameraBtn').dataset.view=''
  if(redraw)stopAtLookout(true)
  else change('finish')
  $('watchFilm').focus({preventScroll:true})
}
function watchFilm(){
  if(mode!=='finish'||!world||!film?.length)return
  if(data.sound)mixAudio.start()
  const show=showing={time:0,last:null,paused:false,frame:{},fullscreen:false}
  if(!document.fullscreenElement&&$('game').requestFullscreen){
    $('game').requestFullscreen({navigationUI:'hide'}).then(()=>{
      if(showing===show)show.fullscreen=true
      else if(!showing&&document.fullscreenElement===$('game'))document.exitFullscreen().catch(()=>{})
    }).catch(()=>{})
  }
  change('replay')
  $('game').dataset.view='drone'
  $('message').hidden=true
  $('world').setAttribute('aria-label','Drone footage of your ride. Space to pause or resume. Escape to return to results.')
  rideQuality();beginMeter()
  drawFilm()
  resumeFilm()
}
$('watchFilm').onclick=watchFilm
$('game').addEventListener('click',e=>{if(mode==='replay'&&e.target===$('world'))endFilm()})
document.addEventListener('fullscreenchange',()=>{
  if(showing?.fullscreen&&document.fullscreenElement!==$('game'))endFilm()
})
function playbackKey(e,key){
  if(key==='Escape'||key==='Enter'){
    e.preventDefault();endFilm()
  }else if(key===' '){
    e.preventDefault()
    showing.paused=!showing.paused
    log?.suspend()
    drawFilm()
    resumeFilm()
  }
}

function stopAtLookout(returning=false){
  $('watchFilm').hidden=!film?.length
  $('saveLog').hidden=!log?.length
  change('finish')
  lookTime=performance.now()
  pose=[0,0,0]
  world.resize(sceneryScale(),data.quality)
  render()
  if(!returning&&!look.dragging)notify('Drag to look around · Release to face forward')
  idleFrame=requestAnimationFrame(lookAround)
}
function lookAround(now){
  if(mode!=='finish'||document.hidden)return
  const k=p.coast,dt=clamp((now-lookTime)*.001,0,.2)
  lookTime=now
  const moved=look.step(dt)
  if(moved||look.dragging||!data.reduce){
    const exploring=look.dragging||!!(look.yaw||look.pitch)
    const scale=sceneryScale(exploring)
    if(k.scale!==scale){k.scale=scale;world.resize(scale,data.quality)}
    render()
  }
  idleFrame=requestAnimationFrame(lookAround)
}
function revive(){
  world.motion?.reset()
  acc=0;beginMeter()
  pace?.resume()
  last=clock.start(world.renderer.completedFrames!=null)
  motion.reset(last)
}
async function start(station){
  if(mode==='loading')return
  if(data.sound)mixAudio.start()
  $('bike').style.opacity=''
  log?.suspend()
  log=null
  film=raceFilm()
  filmTime=0
  p=Number.isFinite(station)?practiceAt(station):reset();elapsed=0;hintEnd=0;change('loading')
  const w=await mount()
  if(!w){
    change('error')
    dialog('Ride unavailable','MX',track.name,'<p class="note">Chrome could not load the 3D course. Check your connection and graphics acceleration, then reload.</p>',[['Reload',()=>location.reload()],['Main menu',home]],home)
    return
  }
  log=performanceLog(release.version,!!p.practice)
  log.attach(w,$('world'))
  if(document.hidden){pause();return}
  rideQuality()
  pose=[0,0,0];brightness=1
  count=2.55;change('count');paint();render()
  $('hint').textContent=(p.practice?'Practice  ·  ':'')+'Hold ↑ to accelerate'
  revive()
}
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
  label('left',mode==='coast'?track.name:LENGTH-p.s>999?((LENGTH-p.s)/1000).toFixed(2)+' km':Math.ceil(LENGTH-p.s)+' m')
  label('section',mode==='coast'?(p.practice?'Practice':personal?'Personal best':'Finish'):placeName(p.s,p.section))
  $('brake').style.opacity=String(p.brake)
  const flight=p.air>.19&&!p.grounded&&!p.resetTime
  if($('flight').hidden===flight)$('flight').hidden=!flight
  if(flight)label('flight','AIR  '+p.air.toFixed(1)+' s')
  if($('recover').hidden===!!p.resetTime)$('recover').hidden=!p.resetTime
  if(p.resetTime)$('recover').style.opacity=String(clamp(Math.min((.76-p.resetTime)/.23,p.resetTime/.3)))
  if(mode==='race'&&elapsed>hintEnd){
    label('hint',p.v<.1&&!p.departure&&!p.resetTime?'Hold ↑ to accelerate':'')
  }
  if(mode==='finish')cockpit(p)
}
function cockpit(visual){
  const calm=data.reduce?.16:1
  const bob=(Math.sin(elapsed*77)*.28*(.2+visual.rpm/8400)+Math.sin(visual.s*1.9)*.54*visual.rough+visual.travel*9+visual.kick*3)*calm
  const light=world.groundLight(p.s+1,p.u)
  p.shade=mix(p.shade,1-light,.41)
  const shade=Math.round((1-p.shade*.42)*24)/24
  brightness=shade
  if(world.renderer.software&&p.lastShade!==shade){$('bike').style.filter=shade===1?'none':'brightness('+shade+')';p.lastShade=shade}
  pose=steeringPose(visual,calm,bob+Math.sin(elapsed*2)*.24*calm)
}
function recordStep(){
  log?.step()
  filmTime+=STEP
  p.filmTime=filmTime
  film.record(p,STEP)
}
function loop(t,animation=true){
  if(!['race','count','coast'].includes(mode))return
  // Ignore coincident or stale timestamps without skipping fast refreshes.
  if(t<=last)return
  // Worker ticks already use performance.now(). Keep the original display
  // timestamps in the diagnostics, FPS meter, and resolution controller.
  const motionMs=Math.min(480,world.renderer.completedFrames==null?motion.step(t-last,performance.now()):t-last)
  log?.begin(mode,t,animation,undefined,motionMs)
  try{advanceRide(t,motionMs)}finally{log?.end()}
}
function advanceRide(t,motionMs){
  const realDt=(t-last)/1000
  const dt=motionMs*.001
  last=t;elapsed+=dt
  look.step(dt)
  if(mode==='count'){
    filmTime+=Math.min(count,dt)
    count-=dt
    if(count<=0){
      change('race')
      if(!film.length){p.filmTime=filmTime;film.record(p,0)}
    }
  }else if(mode==='coast'){
    acc+=dt
    while(acc>=STEP){
      acc-=STEP
      if(acc<STEP)world.motion?.capture(p)
      const stopped=coastStep(p,STEP)
      recordStep()
      if(data.sound)mixAudio.contact(p)
      if(stopped){paint();stopAtLookout();return}
    }
  }else{
    const old=p.section
    acc+=dt
    const held=(arrow,letter)=>Number(keys.has(arrow)||keys.has(letter))
    const brake=held('ArrowDown','s')
    const input={
      assist:data.steeringAssist?.55:0,
      steer:held('ArrowRight','d')-held('ArrowLeft','a'),
      throttle:brake?0:held('ArrowUp','w'),brake
    }
    while(acc>=STEP){
      acc-=STEP
      if(acc<STEP)world.motion?.capture(p)
      input.jump=hopQueued
      hopQueued=false
      const crossed=step(p,STEP,input)
      recordStep()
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
const rideKeys=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d',' '])
const keyName=e=>e.key.length===1?e.key.toLowerCase():e.key
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  const key=keyName(e)
  if((mode==='race'||mode==='count'||mode==='loading')&&rideKeys.has(key)){
    e.preventDefault()
    if(key===' '){
      if(mode==='race'&&!e.repeat)hopQueued=true
    }else keys.add(key)
    return
  }
  if(e.repeat)return
  if(e.code==='KeyM'&&log?.length&&['race','count','coast','replay'].includes(mode)){
    log.mark()
    if(mode!=='replay')notify('Marked in performance log')
    return
  }
  if(mode==='replay'){playbackKey(e,key);return}
  if(mode==='tour'){tour.key(e);return}
  if(e.code==='KeyC'){switchCamera();return}
  if(key==='Escape'){
    if(mode==='race'||mode==='count')pause()
    else if(mode==='finish')setStats($('summary').hidden)
    else if(!$('modal').hidden)$('dismiss').click()
  }
})
addEventListener('keyup',e=>keys.delete(keyName(e)))
addEventListener('blur',()=>{keys.clear();hopQueued=false;look.release()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    log?.suspend()
    look.release()
    clock.stop()
    if(mode==='race'||mode==='count')pause()
    if(mode==='replay')cancelAnimationFrame(idleFrame)
    mixAudio.suspend()
  }else{
    if(mode==='finish'){cancelAnimationFrame(idleFrame);idleFrame=requestAnimationFrame(lookAround)}
    if(mode==='coast')revive()
    if(mode==='replay'){if(data.sound)mixAudio.start();resumeFilm();return}
    if(mode==='tour'&&world){beginMeter();tour.resume()}
    if(mode==='home'){cancelAnimationFrame(idleFrame);idleFrame=requestAnimationFrame(idle)}
    if(data.sound&&mixAudio.ctx){mixAudio.start();mixAudio.drive(mode,p,data.sound)}
  }
})
function resizeViewport(){
  fitBike($('bike'),$('game'),mode==='home'||mode==='settings')
  if(!world)return
  world.resize()
  if(canLook()||mode==='replay')log?.viewport()
  // The animation loop already has the next frame scheduled during play.
  if(mode!=='count'&&mode!=='race'&&mode!=='coast')render()
}
if(typeof ResizeObserver==='function')new ResizeObserver(resizeViewport).observe($('game'))
else addEventListener('resize',resizeViewport)
document.addEventListener('contextmenu',e=>e.preventDefault())
change('home')
mount()
