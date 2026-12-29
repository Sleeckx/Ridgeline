const version=__VERSION__
let prompt,worker,registration,available=false,latest=version
let applying=false,checking=false,controller,cacheVersion
const installed=()=>matchMedia('(display-mode:standalone)').matches
const compare=(a,b)=>a.localeCompare(b,undefined,{numeric:true})
export const release={version,installed,
  get ready(){return available},get native(){return !!prompt},
  get offline(){return cacheVersion===version&&controller===navigator.serviceWorker?.controller},
  get bypassCache(){
    const current=navigator.serviceWorker?.controller
    return !!(navigator.onLine&&current&&(controller!==current||!cacheVersion||compare(cacheVersion,version)<0))
  },
  async install(){if(!prompt)return;const p=prompt;prompt=null;await p.prompt();await p.userChoice}
}
addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event})
addEventListener('appinstalled',()=>{prompt=null})
function freshPage(){
  if(!navigator.onLine){location.reload();return}
  const url=new URL(location.href);url.searchParams.set('update',Date.now())
  location.replace(url)
}
export function handleReleases(changed,notify){
  if(new URL(location.href).searchParams.has('update')){
    const clean=new URL(location.href);clean.searchParams.delete('update')
    history.replaceState(null,'',clean)
  }
  const sw=navigator.serviceWorker,tracked=new WeakSet()
  let activating=null
  const identify=target=>new Promise(resolve=>{
    if(!target||target.state==='redundant'){resolve(null);return}
    const channel=new MessageChannel()
    const done=value=>{clearTimeout(timer);channel.port1.close();resolve(value)}
    const timer=setTimeout(()=>done(null),3000)
    channel.port1.onmessage=e=>done(e.data)
    try{target.postMessage({type:'version'},[channel.port2])}catch{done(null)}
  })
  // A page loaded over the network can be ahead of its offline copy.
  // Only the controller for this tab actually serves the next track.
  async function verifyController(){
    const current=sw.controller
    const id=await identify(current)
    if(sw.controller!==current)return
    controller=current;cacheVersion=id
    changed()
  }
  const show=async target=>{
    if(!target){available=true;changed();return}
    const candidate=await identify(target)
    if(!candidate)return
    // Finish staging a recovered page even if the original install failed.
    // This is the already running release, so no reload is needed.
    if(candidate===version&&target.state==='installed'&&sw.controller&&
       controller===sw.controller&&cacheVersion&&compare(cacheVersion,version)<0){
      target.postMessage({type:'activate'})
      return
    }
    if(compare(candidate,version)<=0||compare(candidate,latest)<0)return
    latest=candidate;worker=target;available=true;changed()
  }
  const watch=w=>{
    if(!w||tracked.has(w))return
    tracked.add(w)
    const state=()=>{
      if(w.state==='installed'&&sw.controller)show(w)
      if(w.state==='activated'&&!applying&&compare(latest,version)>0)show()
    }
    w.addEventListener('statechange',state);state()
  }
  function observe(reg){
    if(reg!==registration){
      registration=reg
      reg.addEventListener('updatefound',()=>watch(reg.installing))
    }
    watch(reg.waiting)
    watch(reg.installing)
  }
  async function register(v){
    observe(await sw.register('./sw.js?v='+encodeURIComponent(v),{updateViaCache:'none'}))
  }
  const check=async(manual=false)=>{
    if(!navigator.onLine||applying||checking){
      if(manual===true)notify(navigator.onLine?'Checking for updates…':'You’re offline.')
      return
    }
    checking=true
    try{
      const answer=await fetch('./version.json?check='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(15000)})
      if(!answer.ok)throw Error('Unavailable')
      const published=(await answer.json()).version
      if(published&&compare(published,latest)>0)latest=published
      const newer=latest&&compare(latest,version)>0
      if(newer)show()
      if(registration){
        if(sw.controller&&(!cacheVersion||controller!==sw.controller))await verifyController()
        const pending=registration.waiting
        // Retry on a subsequent online check if staging was interrupted.
        if((newer||release.bypassCache)&&!registration.installing&&(!pending||await identify(pending)!==latest))await register(latest)
        else if(manual===true&&!registration.installing)await registration.update()
        watch(registration.waiting)
      }
      if(manual===true)notify(newer?'Update available on the start screen.':'You’re on the latest version.')
    }catch{if(manual===true)notify('Couldn’t check for updates.')}
    finally{checking=false}
  }
  if(sw&&isSecureContext){
    sw.addEventListener('controllerchange',()=>{
      // Only a requested handover can reload this tab. The normal route
      // lets that worker serve the shell it staged with its own modules.
      if(activating&&sw.controller===activating){
        activating=null;applying=false;location.reload()
      }else{
        verifyController()
        if(!applying&&compare(latest,version)>0)show()
      }
    })
    ;(async()=>{
      const reg=await sw.getRegistration()
      await verifyController()
      if(!reg||(!reg.active&&!reg.installing&&!reg.waiting))await register(version)
      else{
        observe(reg)
        if(reg.active)show(reg.active)
      }
    })().catch(()=>{}).finally(()=>check())
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
  addEventListener('focus',()=>check())
  addEventListener('online',()=>{changed();check()})
  addEventListener('offline',()=>changed())
  setInterval(()=>{if(!document.hidden)check()},20000)
  release.check=check
  release.apply=async()=>{
    if(applying)return
    applying=true
    try{
      let pending=registration?.waiting||worker
      if(pending&&await identify(pending)!==latest)pending=null
      if(!pending&&sw&&registration){
        notify('Preparing update…')
        if(!registration.installing&&navigator.onLine)await register(latest)
        const installing=registration.installing
        if(installing){
          await new Promise(resolve=>{
            const done=()=>{clearTimeout(timer);installing.removeEventListener('statechange',state);resolve()}
            const state=()=>{if(['installed','activated','redundant'].includes(installing.state))done()}
            const timer=setTimeout(done,28000)
            installing.addEventListener('statechange',state);state()
          })
        }
        pending=registration?.waiting||worker
      }
      if(pending&&await identify(pending)===latest){
        if(sw.controller===pending){location.reload();return}
        if(pending.state==='installed'){
          notify('Applying update…')
          activating=pending
          pending.postMessage({type:'activate'})
          setTimeout(()=>{
            if(activating!==pending)return
            activating=null;applying=false;freshPage()
          },5500)
          return
        }
      }
      if(registration?.installing){
        applying=false;notify('Still downloading. Tap Update again shortly.')
      }else{
        if(!navigator.onLine){notify('Connect to download this update.');applying=false;return}
        freshPage()
      }
    }catch{activating=null;applying=false;notify('Update interrupted. Tap Update to retry.')}
  }
}
