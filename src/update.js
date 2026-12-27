const version=__VERSION__
let prompt,worker,registration,available=false,latest=version
let applying=false,checking=false
const installed=()=>matchMedia('(display-mode:standalone)').matches
const compare=(a,b)=>a.localeCompare(b,undefined,{numeric:true})
export const release={version,installed,
  get ready(){return available},get native(){return !!prompt},
  get offline(){return !!registration?.active},
  async install(){if(!prompt)return;const p=prompt;prompt=null;await p.prompt();await p.userChoice}
}
addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event})
addEventListener('appinstalled',()=>{prompt=null})
function freshPage(){
  const url=new URL(location.href);url.searchParams.set('update',Date.now())
  location.replace(url)
}
export function handleReleases(changed,notify){
  if(new URL(location.href).searchParams.has('update')){
    const clean=new URL(location.href);clean.searchParams.delete('update')
    history.replaceState(null,'',clean)
  }
  const sw=navigator.serviceWorker,tracked=new WeakSet()
  const show=target=>{
    if(!target){available=true;changed();return}
    const channel=new MessageChannel()
    channel.port1.onmessage=e=>{
      channel.port1.close()
      if(compare(e.data,version)<=0)return
      latest=e.data;worker=target;available=true;changed()
    }
    target.postMessage({type:'version'},[channel.port2])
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
  async function register(v){
    const reg=await sw.register('./sw.js?v='+encodeURIComponent(v),{updateViaCache:'none'})
    if(reg!==registration){
      registration=reg
      reg.addEventListener('updatefound',()=>watch(reg.installing))
    }
    if(reg.waiting&&sw.controller)show(reg.waiting)
    watch(reg.installing)
    return reg
  }
  const check=async(manual=false)=>{
    if(registration?.waiting)show(registration.waiting)
    if(!navigator.onLine||applying||checking){
      if(manual===true)notify(navigator.onLine?'Checking for updates…':'You’re offline.')
      return
    }
    checking=true
    try{
      const answer=await fetch('./version.json?check='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(15000)})
      if(!answer.ok)throw Error('Unavailable')
      latest=(await answer.json()).version
      const newer=latest&&compare(latest,version)>0
      if(newer)show()
      if(registration){
        if(newer&&!registration.installing&&!registration.waiting)await register(latest)
        else if(manual===true&&!registration.installing)await registration.update()
        if(registration.waiting)show(registration.waiting)
      }
      if(manual===true)notify(newer?'Update available on the start screen.':'You’re on the latest version.')
    }catch{if(manual===true)notify('Couldn’t check for updates.')}
    finally{checking=false}
  }
  if(sw&&isSecureContext){
    sw.addEventListener('controllerchange',()=>{
      if(applying){applying=false;location.reload()}
      else if(compare(latest,version)>0)show()
    })
    register(version).then(()=>check()).catch(()=>check())
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
  addEventListener('focus',()=>check())
  addEventListener('online',()=>check())
  setInterval(()=>{if(!document.hidden)check()},20000)
  release.check=check
  release.apply=async()=>{
    if(applying)return
    applying=true
    try{
      let pending=registration?.waiting||worker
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
      if(pending&&pending.state==='installed'){
        notify('Applying update…')
        pending.postMessage({type:'activate'})
        setTimeout(()=>{if(applying){applying=false;navigator.onLine?freshPage():location.reload()}},5500)
      }else if(registration?.installing){
        applying=false;notify('Still downloading. Tap Update again shortly.')
      }else{
        if(!navigator.onLine){notify('Connect to download this update.');applying=false;return}
        freshPage()
      }
    }catch{applying=false;notify('Update interrupted. Tap Update to retry.')}
  }
}
