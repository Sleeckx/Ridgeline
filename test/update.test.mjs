import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {setImmediate as settle} from 'node:timers/promises'
import {transformSync} from 'esbuild'
import {syncTrackLinks} from '../src/track-menu.js'

const source=readFileSync(new URL('../src/update.js',import.meta.url),'utf8')
const {code}=transformSync(source,{format:'iife',globalName:'updater',define:{__VERSION__:'"1.0"'}})
const page='https://local.test/?track=blacktide&renderer=webgl2'

async function setup(state='installed',recovered=false){
  const registrations=[],published=recovered?'1.0':'1.1'
  const visits=[],requests=[],timers=new Map()
  function worker(version,state){
    return Object.assign(new EventTarget(),{state,postMessage({type},ports){
      if(type==='version')ports[0].postMessage(version)
      if(type==='activate')requests.push(this)
    }})
  }
  const active=worker(recovered?'0.9':'1.0','activated'),target=worker(published,state)
  const reg=Object.assign(new EventTarget(),{active,
    waiting:state==='installed'?target:null,installing:state==='installing'?target:null})
  const sw=Object.assign(new EventTarget(),{controller:active,getRegistration:async()=>reg,
    register:async url=>{registrations.push(url);return reg}})
  const location={href:page+'&update=123',reload:()=>visits.push(location.href),replace:u=>visits.push(u.href)}
  const env={URL,AbortSignal,location,isSecureContext:true,navigator:{serviceWorker:sw,onLine:true},
    history:{replaceState(a,b,url){location.href=url.href}},
    document:new EventTarget(),addEventListener(){},setInterval(){},
    setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout:fn=>timers.delete(fn),
    MessageChannel:class{
      port1={close(){}}
      port2={postMessage:data=>this.port1.onmessage({data})}
    },
    fetch:async()=>({ok:true,json:async()=>({version:published})})}
  runInNewContext(code,env)
  const rail={dataset:{},children:[{href:page.replace('blacktide','eagle')}]}
  const {release}=env.updater
  env.updater.handleReleases(()=>syncTrackLinks(rail,release.bypassCache),()=>{})
  await settle()
  assert.equal(release.ready,!recovered)
  return {visits,requests,target,reg,registrations,release,nav:env.navigator,
    link:()=>new URL(rail.children[0].href),unrelated:worker('1.1','activated'),apply:env.updater.release.apply,
    control(w){sw.controller=w;sw.dispatchEvent(new Event('controllerchange'))},
    timeout(){for(const [fn,ms] of timers)if(ms===5500)fn()}}
}

test('only the requested staged worker can reload the current course',async()=>{
  const game=await setup('installing')
  const {reg,target,visits,requests}=game
  const applying=game.apply()
  game.control(game.unrelated)
  assert.deepEqual(visits,[])
  reg.installing=null;reg.waiting=target;target.state='installed'
  target.dispatchEvent(new Event('statechange'))
  await applying
  assert.deepEqual(requests,[target])
  game.control(reg.active)
  assert.deepEqual(visits,[])
  target.state='activated'
  game.control(target)
  game.timeout()
  assert.deepEqual(visits,[page])
})

test('an automatic controller change during play waits for explicit apply',async()=>{
  const game=await setup()
  game.reg.waiting=null
  game.target.state='activated'
  game.control(game.target)
  assert.deepEqual(game.visits,[])
  await game.apply()
  assert.deepEqual(game.visits,[page])
})

test('missing worker or activation timeout still uses the online recovery URL',async()=>{
  for(const state of ['missing','installed']){
    const game=await setup(state)
    await game.apply()
    game.timeout()
    game.control(game.target)
    assert.equal(game.visits.length,1)
    assert.ok(game.visits[0].startsWith(page+'&update='))
  }
})

test('track changes stay on the recovered build until its worker controls the tab',async()=>{
  const game=await setup('installing',true)
  const {release,reg,target,link,nav}=game
  assert.equal(release.offline,false)
  assert.equal(link().searchParams.get('track'),'eagle')
  assert.equal(link().searchParams.get('renderer'),'webgl2')
  assert.ok(link().searchParams.has('update'))
  nav.onLine=false
  assert.equal(release.bypassCache,false)
  nav.onLine=true
  reg.installing=null;reg.waiting=target;target.state='installed'
  target.dispatchEvent(new Event('statechange'))
  await settle()
  assert.deepEqual(game.requests,[target])
  target.state='activated';reg.active=target
  assert.equal(release.offline,false)
  game.control(target)
  await settle()
  assert.equal(release.offline,true)
  assert.equal(link().href,page.replace('blacktide','eagle'))
  assert.deepEqual(game.visits,[])
})

test('interrupted offline staging retries on the next check without prompting for an already running version',async()=>{
  const game=await setup('installing',true)
  game.target.state='redundant'
  game.reg.installing=null
  assert.deepEqual(game.registrations,[])
  await game.release.check()
  assert.deepEqual(game.registrations,['./sw.js?v=1.0'])
  assert.equal(game.release.ready,false)
  assert.equal(game.release.offline,false)
  assert.deepEqual(game.visits,[])
})
