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
  const sw=navigator.serviceWorker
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
    if(!w)return
    const state=()=>{if(w.state==='installed'&&sw.controller)show(w)}
    w.addEventListener('statechange',state);state()
  }
  const check=async(manual=false)=>{
    if(!navigator.onLine||document.hidden||applying||checking){
      if(manual===true)notify(navigator.onLine?'Checking for updates…':'You’re offline.')
      return
    }
    checking=true
    try{
      const answer=await fetch('./version.json?check='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(8000)})
      if(!answer.ok)throw Error('Unavailable')
      latest=(await answer.json()).version
      const newer=latest&&compare(latest,version)>0
      if(registration){
        if(newer&&!registration.installing&&!registration.waiting){
          registration=await sw.register('./sw.js?v='+encodeURIComponent(latest),{updateViaCache:'none'})
          watch(registration.installing)
        }else if(manual===true)await registration.update()
        if(registration.waiting)show(registration.waiting)
        if(registration.installing||registration.waiting){
          if(manual===true)notify(registration.waiting?'Update ready.':'Downloading the update…')
          return
        }
      }
      if(newer)show()
      if(manual===true)notify(newer?'Update ready.':'You’re on the latest version.')
    }catch{if(manual===true)notify('Couldn’t check for updates.')}
    finally{checking=false}
  }
  if(sw&&isSecureContext){
    sw.addEventListener('controllerchange',()=>{
      if(applying){applying=false;location.reload()}
      else if(compare(latest,version)>0)show()
    })
    sw.register('./sw.js?v='+encodeURIComponent(version),{updateViaCache:'none'}).then(reg=>{
      registration=reg
      if(reg.waiting&&sw.controller)show(reg.waiting)
      reg.addEventListener('updatefound',()=>watch(reg.installing))
      watch(reg.installing)
      check()
    }).catch(()=>check())
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
  addEventListener('online',()=>check());setInterval(check,20000)
  release.check=check
  release.apply=async()=>{
    if(applying)return
    applying=true
    const pending=registration?.waiting||worker
    if(pending&&pending.state==='installed'){
      notify('Applying update…')
      pending.postMessage({type:'activate'})
      setTimeout(()=>{if(applying){applying=false;navigator.onLine?freshPage():location.reload()}},4500)
    }else{
      if(!navigator.onLine){notify('Connect to download this update.');applying=false;return}
      freshPage()
    }
  }
}
