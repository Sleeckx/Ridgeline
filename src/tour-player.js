import {clamp} from './course.js'
import {vistas,tourPose} from './tour.js'

// Keep presentation time separate from the fixed-step racing clock.
// Holding a view stops the camera but the river and ambient sound stay live.
export function tourPlayer({draw,close,ride,toggle}){
  const $=id=>document.getElementById(id)
  const lens=$('tourLens'),overlay=$('tourOverlay'),reel=$('tourReel')
  const pad=x=>String(x).padStart(2,'0')
  const n=vistas.length,contacts=new Map()
  let index=0,age=0,clock=0,playing=true,active=false,quiet=false
  let yaw=0,pitch=0,zoom=1,span=0,move=false,origin,request,last,dirty=false
  const tabs=vistas.map(({name},i)=>{
    const b=document.createElement('button')
    b.setAttribute('aria-label','View '+name)
    b.onclick=()=>go(i)
    reel.append(b)
    return b
  })
  function setZoom(v){
    zoom=clamp(v,1,2.4)
    $('zoom').textContent=Number(zoom.toFixed(1))+'×'
    dirty=true
  }
  function play(on){
    playing=on
    $('playTour').querySelector('use').setAttribute('href',on?'#pause':'#play')
    $('playTour').setAttribute('aria-label',on?'Pause tour':'Play tour')
    dirty=true
  }
  function go(i){
    index=(i+n)%n
    const scene=vistas[index]
    age=quiet&&!playing?scene.duration*.44:0
    yaw=0;pitch=0;setZoom(1)
    $('tourIndex').textContent=pad(index+1)+' / '+pad(n)
    $('tourMetres').textContent=scene.metres.toLocaleString('en-US')+' m'
    $('tourName').textContent=scene.name
    for(const [j,tab] of tabs.entries()){
      tab.toggleAttribute('aria-current',j===index)
      if(j===index)tab.setAttribute('aria-current','step')
      tab.style.setProperty('--progress',j<index?1:0)
    }
    dirty=true
  }
  function tick(now){
    if(!active||document.hidden)return
    request=requestAnimationFrame(tick)
    const real=Math.max(0,(now-last)*.001),dt=Math.min(.2,real)
    if(!dirty&&!playing&&(quiet||dt<.041))return
    last=now
    if(playing||!quiet)clock+=dt
    if(playing){
      age+=dt
      if(age>=vistas[index].duration)go(index+1)
    }
    const t=age/vistas[index].duration
    tabs[index].style.setProperty('--progress',Math.max(.05,t).toFixed(3))
    draw(tourPose(index,t,clock,yaw,pitch,zoom),real,playing)
    dirty=false
  }
  function resume(){
    cancelAnimationFrame(request)
    if(!active)return
    last=performance.now();dirty=true
    request=requestAnimationFrame(tick)
  }
  function begin(reduce){
    active=true;quiet=reduce;clock=5
    overlay.hidden=false
    play(!reduce);go(0)
    $('tourClose').focus({preventScroll:true})
    resume()
  }
  function end(){
    active=false;contacts.clear();cancelAnimationFrame(request)
  }
  $('tourClose').onclick=close
  $('tourSound').onclick=toggle
  $('prevView').onclick=()=>go(index-1)
  $('nextView').onclick=()=>go(index+1)
  $('rideHere').onclick=()=>ride(vistas[index].entry)
  $('playTour').onclick=()=>play(!playing)
  $('zoom').onclick=()=>setZoom(zoom>=1.94?1:zoom>=1.42?2:1.5)
  function distance(){
    const [a,b]=contacts.values()
    return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))
  }
  lens.onpointerdown=e=>{
    if(e.button!==0||contacts.size>=2)return
    lens.setPointerCapture(e.pointerId)
    const point={x:e.clientX,y:e.clientY}
    contacts.set(e.pointerId,point)
    if(contacts.size===2){span=distance();move=true;play(false)}
    else{move=false;origin=point}
  }
  lens.onpointermove=e=>{
    const prior=contacts.get(e.pointerId)
    if(!prior)return
    const x=e.clientX,y=e.clientY
    if(!move&&Math.hypot(x-origin.x,y-origin.y)<5)return
    if(!move){play(false);move=true}
    contacts.set(e.pointerId,{x,y})
    if(contacts.size===2){
      const current=distance()
      setZoom(zoom*current/span);span=current
    }else{
      const rate=1.69/(lens.clientHeight*zoom)
      yaw-=(x-prior.x)*rate
      pitch=clamp(pitch+(y-prior.y)*rate,-1.31,1.31)
      dirty=true
    }
  }
  lens.onpointercancel=e=>contacts.delete(e.pointerId)
  lens.onlostpointercapture=e=>contacts.delete(e.pointerId)
  lens.onpointerup=e=>{
    if(!contacts.delete(e.pointerId))return
    if(!move&&!contacts.size)overlay.hidden=!overlay.hidden
  }
  lens.onwheel=e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0017))}
  function key(e){
    if(e.key==='Escape')close()
    else if(e.key==='ArrowRight')go(index+1)
    else if(e.key==='ArrowLeft')go(index-1)
    else if(e.key==='+'||e.key==='=')setZoom(zoom+.25)
    else if(e.key==='-')setZoom(zoom-.25)
    else if(e.key==='h'||e.key==='H'||e.key==='Enter'&&e.target===lens)overlay.hidden=!overlay.hidden
    else if(e.key===' ')play(!playing)
    else return
    e.preventDefault()
  }
  return {begin,end,resume,key}
}
