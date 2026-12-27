import {line,clamp,mix,LENGTH,GATES,NAMES} from './course.js'
import {reset,step,STEP} from './physics.js'
import {makeWorld} from './world.js'
import {Mix} from './audio.js'
import {release,handleReleases} from './update.js'
const $=id=>document.getElementById(id)
const storage='ridgeline.1'
let data={sound:true,quality:'Auto',reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,fps:false,best:0,splits:[]}
try{Object.assign(data,JSON.parse(localStorage.getItem(storage)))}catch{}
const save=()=>{try{localStorage.setItem(storage,JSON.stringify(data))}catch{}}
const mixAudio=new Mix()
let p=reset(),mode='home',last,world,worldTask,rendererName='Preparing',acc=0,frameId=0
let touch=null,steer=0,brake=0,count=0,elapsed=0,hintEnd=0,messageTimer,quality=1.5,perfTime=0,frames=0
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
  $('update').hidden=!release.ready||mode!=='home'
  $('sound').querySelector('use').setAttribute('href',data.sound?'#volume':'#quiet')
  $('sound').setAttribute('aria-label',data.sound?'Mute sound':'Enable sound')
  $('bestTime').textContent=time(data.best)
  $('bestTime').parentNode.hidden=!data.best
}
handleReleases(updateButtons,notify)
$('update').onclick=()=>release.apply()
function change(value){
  mode=value;$('game').dataset.mode=mode
  const live=mode==='count'||mode==='race'
  $('home').hidden=!['home','settings','loading','error'].includes(mode)
  $('hud').hidden=!live
  $('load').hidden=mode!=='loading'
  $('modal').hidden=!['pause','finish','settings','error','configure','install','installing'].includes(mode)
  $('fps').hidden=!(live&&data.fps)
  if(!live){cancelAnimationFrame(frameId);releaseTouch();keys.clear()}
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
function mount(){
  if(!worldTask)worldTask=makeWorld($('world'),name=>rendererName=name).then(w=>{
    world=w;quality=ratio();w.resize(quality);w.draw(p,data.reduce)
    return w
  }).catch(err=>{worldTask=null;rendererName='Unavailable';console.error(err);return null})
  return worldTask
}
function ratio(){
  if(world?.renderer.software)return data.quality==='Detail'?1.18:data.quality==='Speed'?.62:.87
  return data.quality==='Detail'?2.35:data.quality==='Speed'?1.05:Math.min(devicePixelRatio<1.2?1.35:devicePixelRatio,1.78)
}
function home(){
  p=reset();change('home');$('start').focus({preventScroll:true})
  release.check()
}
function options(paused=false){
  const back=paused?pause:home
  change(paused?'configure':'settings')
  const rows=[
    ['Sound',data.sound?'On':'Off',toggle],
    ['Graphics',data.quality,()=>{const values=['Auto','Detail','Speed'];data.quality=values[(values.indexOf(data.quality)+1)%3];quality=ratio();world?.resize(quality)}],
    ['Reduced motion',data.reduce?'On':'Off',()=>data.reduce=!data.reduce],
    ['Show FPS',data.fps?'On':'Off',()=>data.fps=!data.fps]
  ]
  const actions=[['Done',back]]
  if(!release.installed()&&!paused)actions.push(['Install game',install])
  dialog('Settings','MX','Ridgeline',rows.map(([key,v],i)=>'<button class="row" id="row'+i+'"><span>'+key+'</span><b>'+v+'</b></button>').join('')+
    '<p class="note">Drag left or right to lean. Pull down to brake. Release to accelerate.</p><p class="meta">v'+release.version+' · '+rendererName+(release.offline?' · Offline ready':'')+'</p>',actions,back)
  rows.forEach(([,v,fn],i)=>$('row'+i).onclick=()=>{fn();save();options(paused);$('row'+i).focus({preventScroll:true})})
}
async function install(){
  if(release.native){await release.install();options();return}
  dialog('Install game','MX','Ridgeline','<p class="note">Open this page in Chrome on your Android phone. Open the three-dot menu, tap <b>Add to Home screen</b>, then choose <b>Install</b> if available.</p><p class="note">When a new version is ready, tap Update on the start screen.</p>',[['Got it',()=>options()]],()=>options())
}
function pause(){
  change('pause')
  dialog('Paused','Track 01','Eagle Pass','<div class="line">'+NAMES[p.section]+'<b>'+time(p.time)+'</b></div><div class="line">To finish<b>'+Math.ceil(LENGTH-p.s)+' m</b></div>',
    [['Resume',resume],['Restart ride',start],['Settings',()=>options(true)],['Exit ride',home]],resume)
}
function resume(){
  if(data.sound)mixAudio.start()
  change('count');count=1.1;revive()
}
function finish(){
  const personal=!data.best||p.time<data.best
  if(personal){data.best=p.time;data.splits=[...p.splits,p.time];save()}
  change('finish')
  let rows=''
  const splits=[0,...p.splits,p.time]
  for(let i=0;i<3;i++)rows+='<div class="line">'+NAMES[i]+'<b>'+time(splits[i+1]-splits[i])+'</b></div>'
  dialog('Finish','Track 01',personal?'Personal best':'Eagle Pass','<div class="record">'+time(p.time)+'</div>'+rows+
    '<div class="line">Top speed<b>'+Math.round(p.top*3.6)+' km/h</b></div><div class="line">Airtime<b>'+p.airtime.toFixed(1)+' s</b></div>',
    [['Ride again',start],['Main menu',home]],home)
}
function revive(){
  last=performance.now();acc=0;frames=0;perfTime=0
  cancelAnimationFrame(frameId);frameId=requestAnimationFrame(loop)
}
async function start(){
  if(mode==='loading')return
  if(data.sound)mixAudio.start()
  p=reset();elapsed=0;hintEnd=0;change('loading')
  const w=await mount()
  if(!w){
    change('error')
    dialog('Ride unavailable','MX','Eagle Pass','<p class="note">Chrome could not load the 3D course. Check your connection and graphics acceleration, then reload.</p>',[['Reload',()=>location.reload()],['Main menu',home]],home)
    return
  }
  if(document.hidden){pause();return}
  w.draw(p,data.reduce)
  count=2.55;change('count');paint()
  $('hint').innerHTML='<svg><use href="#drag"/></svg>Drag to steer • Pull down to brake'
  hintEnd=4.4
  revive()
}
function releaseTouch(){
  steer=0;brake=0;touch=null;$('stick').hidden=true
}
const padEl=$('touch')
padEl.addEventListener('pointerdown',e=>{
  if(touch||!['race','count'].includes(mode))return
  padEl.setPointerCapture(e.pointerId)
  const b=padEl.getBoundingClientRect()
  touch={id:e.pointerId,x:e.clientX,y:e.clientY,range:clamp(b.width*.208,60,106)}
  const stick=$('stick');stick.hidden=false;stick.style.left=e.clientX-b.left+'px';stick.style.top=e.clientY-b.top+'px'
  stick.firstChild.style.transform='none'
})
padEl.addEventListener('pointermove',e=>{
  if(touch?.id!==e.pointerId)return
  const dx=e.clientX-touch.x,dy=e.clientY-touch.y
  steer=clamp(dx/touch.range,-1,1);brake=clamp((dy-29)/87)
  if(Math.abs(dx)>touch.range)touch.x=e.clientX-steer*touch.range
  $('stick').firstChild.style.transform='translate('+steer*43+'px,'+brake*27+'px)'
})
for(const type of ['pointerup','lostpointercapture','pointercancel'])padEl.addEventListener(type,e=>{if(touch?.id===e.pointerId)releaseTouch()})
function paint(){
  $('count').textContent=mode==='count'?Math.ceil(count):p.time<.57?'GO!':''
  $('time').textContent=time(p.time)
  $('kmh').textContent=Math.round(p.v*3.6);$('gear').textContent=p.gear
  $('gear').nextElementSibling.firstChild.style.transform='scaleX('+clamp(p.rpm/8900)+')'
  $('progress').style.transform='scaleX('+p.s/LENGTH+')'
  $('pin').style.left=p.s/LENGTH*100+'%'
  $('left').textContent=LENGTH-p.s>999?((LENGTH-p.s)/1000).toFixed(2)+' km':Math.ceil(LENGTH-p.s)+' m'
  $('section').textContent=NAMES[p.section]
  $('brake').style.opacity=String(p.brake)
  if(elapsed>hintEnd)$('hint').textContent=''
  const calm=data.reduce?.16:1
  const bob=(Math.sin(elapsed*77)*.28*(.2+p.rpm/8400)+Math.sin(p.s*1.9)*.54*p.rough+p.travel*9+p.kick*3)*calm
  const turn=-p.roll*12+p.steer*2.2
  $('bike').style.transform='translate3d('+((-p.steer*2.5-p.roll*2.1)*calm)+'%,'+((p.pitch*7+Math.sin(elapsed*2)*.24)*calm+bob)+'%,0) rotate('+turn*calm+'deg)'
}
function loop(t){
  if(mode!=='race'&&mode!=='count')return
  let dt=clamp((t-last)/1000,0,.16)
  last=t;elapsed+=dt
  if(mode==='count'){
    count-=dt
    if(count<=0)change('race')
  }else{
    const old=p.section
    acc+=dt
    const input={steer:steer+Number(keys.has('ArrowRight')||keys.has('d'))-Number(keys.has('ArrowLeft')||keys.has('a')),brake:brake||Number(keys.has('ArrowDown')||keys.has('s')||keys.has(' '))}
    while(acc>=STEP){
      acc-=STEP
      if(step(p,STEP,input)){paint();world.draw(p,data.reduce);finish();return}
    }
    if(old!==p.section){$('hint').textContent='Split '+p.section+'   ·   '+time(p.splits.at(-1));hintEnd=elapsed+2}
  }
  mixAudio.drive(mode,p,data.sound)
  paint();world.draw(p,data.reduce)
  frames++;perfTime+=dt
  if(perfTime>1.3){
    const fps=frames/perfTime
    if(data.fps)$('fps').textContent=world.backend+' · '+Math.round(fps)+' FPS'
    if(data.quality==='Auto'&&mode==='race'){
      const q=clamp(quality+(fps<39?-.18:fps<50?-.08:fps>57?.05:0),world.renderer.software?.58:.78,ratio())
      if(Math.abs(q-quality)>.038)world.resize(quality=q)
    }
    frames=0;perfTime=0
  }
  frameId=requestAnimationFrame(loop)
}
$('settings').onclick=()=>options()
$('sound').onclick=toggle
$('start').onclick=start
$('pauseBtn').onclick=pause
addEventListener('keydown',e=>{
  if(e.repeat)return
  if(e.key==='Escape'){
    if(mode==='race'||mode==='count')pause()
    else if(!$('modal').hidden)$('dismiss').click()
    return
  }
  if(mode==='race'||mode==='count'){if(e.key===' ')e.preventDefault();keys.add(e.key)}
})
addEventListener('keyup',e=>keys.delete(e.key))
addEventListener('blur',releaseTouch)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    if(mode==='race'||mode==='count')pause()
    mixAudio.suspend()
  }else if(data.sound&&mixAudio.ctx){mixAudio.start();mixAudio.drive(mode,p,data.sound)}
})
addEventListener('resize',()=>{if(world){world.resize();world.draw(p,data.reduce)}})
document.addEventListener('contextmenu',e=>e.preventDefault())
change('home')
$('cover').decode().catch(()=>{}).then(()=>mount())
