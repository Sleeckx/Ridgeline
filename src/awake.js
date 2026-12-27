// One sentinel per visible game. Chrome may revoke it on a visibility
// change or for power saving. Never retry a denial in a busy loop.
export function keepScreenAwake(win,report){
  const doc=win.document,api=win.navigator.wakeLock
  let sentinel=null,acquiring=null,active=true,retry=0,lastAttempt=-Infinity
  const foreground=()=>active&&doc.visibilityState==='visible'
  function release(lock){
    if(lock&&!lock.released)lock.release().catch(()=>{})
  }
  function hide(){
    win.clearTimeout(retry)
    const lock=sentinel
    sentinel=null
    release(lock)
    report(false)
  }
  async function acquire(){
    if(!foreground()||!api?.request||sentinel&&!sentinel.released||acquiring)return
    win.clearTimeout(retry)
    lastAttempt=win.performance.now()
    try{
      acquiring=api.request('screen')
      const lock=await acquiring
      if(!foreground()||lock.released){release(lock);return}
      sentinel=lock
      lock.addEventListener('release',()=>{
        if(sentinel!==lock)return
        sentinel=null
        report(false)
        // A system revocation may be transient. Try once after a stable
        // lock. Otherwise let Chrome wait for a new user gesture or resume.
        if(foreground()&&win.performance.now()-lastAttempt>4000)retry=win.setTimeout(acquire,1250)
      },{once:true})
      report(true)
    }catch{report(false)}
    finally{acquiring=null}
  }
  const resume=()=>{active=true;return acquire()}
  doc.addEventListener('visibilitychange',()=>foreground()?acquire():hide())
  win.addEventListener('pagehide',()=>{active=false;hide()})
  win.addEventListener('pageshow',resume)
  win.addEventListener('focus',acquire)
  const gesture=()=>{
    if(!sentinel&&win.performance.now()-lastAttempt>850)acquire()
  }
  doc.addEventListener('pointerdown',gesture,{passive:true,capture:true})
  doc.addEventListener('keydown',gesture,{passive:true,capture:true})
  acquire()
  return {acquire,get held(){return !!sentinel&&!sentinel.released}}
}
