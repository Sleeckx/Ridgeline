import {test} from 'node:test'
import assert from 'node:assert/strict'
import {keepScreenAwake} from '../src/awake.js'

function setup(supported=true){
  const win=new EventTarget(),doc=new EventTarget(),requests=[],events=[],timers=new Map()
  let t=0
  const fire=type=>win.dispatchEvent(new Event(type))
  const state=value=>{doc.visibilityState=value;doc.dispatchEvent(new Event('visibilitychange'))}
  const call=type=>{
    assert.equal(type,'screen')
    const ask=Promise.withResolvers()
    requests.push(ask)
    return ask.promise
  }
  const grant=async()=>{
    const lock=Object.assign(new EventTarget(),{released:false,async release(){
      this.released=true;this.dispatchEvent(new Event('release'))
    }})
    requests.at(-1).resolve(lock)
    await requests.at(-1).promise
    return lock
  }
  Object.assign(win,{
    performance:{now:()=>t},navigator:supported?{wakeLock:{request:call}}:{},
    setTimeout:fn=>{timers.set(t,fn);return t},clearTimeout:id=>timers.delete(id),
    document:Object.assign(doc,{visibilityState:'visible'})
  })
  const wake=keepScreenAwake(win,x=>events.push(x))
  return {doc,grant,wake,requests,events,state,fire,timers,tick:x=>{t+=x}}
}
test('one visible lock, hidden release, Chrome resume and back-forward cache restore',async()=>{
  const a=setup()
  a.fire('pageshow');a.fire('focus')
  const first=await a.grant()
  assert.ok(a.wake.held)
  assert.equal(a.requests.length,1)
  a.state('hidden')
  assert.ok(first.released&&!a.wake.held)
  a.fire('focus')
  assert.equal(a.requests.length,1)
  a.state('visible')
  const second=await a.grant()
  a.fire('pagehide')
  assert.ok(second.released)
  a.fire('pageshow')
  await a.grant()
  assert.equal(a.requests.length,3)
  assert.ok(a.wake.held)
})
test('a late grant is released in background and denial waits for user input',async()=>{
  const a=setup()
  a.state('hidden')
  assert.ok((await a.grant()).released)
  a.state('visible')
  a.requests.at(-1).reject(new Error('Power saving'))
  await Promise.resolve()
  assert.equal(a.timers.size,0)
  a.tick(1900)
  a.doc.dispatchEvent(new Event('pointerdown'))
  const lock=await a.grant()
  assert.equal(a.requests.length,3)
  a.tick(8000)
  await lock.release()
  assert.equal(a.wake.held,false)
  assert.equal(a.timers.size,1)
  a.state('hidden')
  assert.equal(a.timers.size,0)
  const off=setup(false)
  off.fire('focus')
  assert.equal(off.requests.length,0)
})
