const version=__VERSION__
let prompt,worker,registration,available=false
let applying=false
const installed=()=>matchMedia('(display-mode:standalone)').matches
export const release={version,installed,
  get ready(){return available},get native(){return !!prompt},
  get offline(){return !!registration?.active},
  async install(){if(!prompt)return;const p=prompt;prompt=null;await p.prompt();await p.userChoice}
}
addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event})
addEventListener('appinstalled',()=>{prompt=null})
export function handleReleases(changed,notify){
  const show=target=>{if(target)worker=target;available=true;changed()}
  const watch=w=>{
    if(!w)return
    const state=()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)show(w)}
    w.addEventListener('statechange',state);state()
  }
  const check=async()=>{
    if(!navigator.onLine||document.hidden||applying)return
    try{
      if(registration){
        await registration.update()
        if(registration.waiting)show(registration.waiting)
        if(registration.installing||registration.waiting)return
      }
      const result=await fetch('./version.json?check='+Date.now(),{cache:'no-store'})
      if(!result.ok)return
      const data=await result.json()
      if(data.version&&data.version.localeCompare(version,undefined,{numeric:true})>0)show()
    }catch{}
  }
  if('serviceWorker' in navigator&&isSecureContext){
    const sw=navigator.serviceWorker
    sw.addEventListener('controllerchange',()=>{if(applying)location.reload()})
    sw.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
      registration=reg
      if(reg.waiting&&sw.controller)show(reg.waiting)
      reg.addEventListener('updatefound',()=>watch(reg.installing))
      watch(reg.installing)
    }).catch(()=>{})
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
  addEventListener('online',check);setInterval(check,60000)
  release.check=check
  release.apply=async()=>{
    if(applying)return
    applying=true
    const pending=registration?.waiting||worker
    if(pending&&pending.state==='installed'){
      pending.postMessage({type:'activate'})
      setTimeout(()=>{if(applying)location.reload()},4500)
    }else{
      if(!navigator.onLine){notify('Connect to download this update.');applying=false;return}
      const url=new URL(location.href);url.searchParams.set('update',Date.now())
      location.replace(url)
    }
  }
}
