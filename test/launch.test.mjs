import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {setImmediate as settle} from 'node:timers/promises'
import {runInNewContext} from 'node:vm'

const dist=new URL('../dist/',import.meta.url)
const read=path=>readFileSync(new URL(path,dist),'utf8')
const tag=read('index.html').match(/<script [^>]*data-game=[^>]+>/)[0]
const script=tag.match(/src="([^"]+)"/)[1]
const dataset=Object.fromEntries(Array.from(tag.matchAll(/data-(\w+)="([^"]+)"/g),m=>[m[1],m[2]]))
const files=dataset.repair.split(' ')
const dependency=files.find(path=>path!==dataset.game)

// Give each navigation a fresh module map. Load real built modules from
// disk and fail an import inside the game, leaving the launch bundle intact.
async function launch(t,search,initError=false){
  const origin='https://'+crypto.randomUUID()+'.test/'
  const ui={},downloads=[],visits=[],errors=[]
  const element=()=>({dataset:{},style:{},lastChild:{},children:[],
    setAttribute(k,v){this[k]=v},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]}})
  const select=key=>ui[key]??=element()
  globalThis.document={baseURI:origin,createElement:element,getElementById:id=>select('#'+id),
    querySelector:key=>key==='script[data-game]'?{dataset}:select(key)}
  globalThis.location={href:origin+search,replace:url=>visits.push(url)}
  const hooks=registerHooks({
    resolve(spec,context,next){
      if(spec.startsWith(origin)||context.parentURL?.startsWith(origin))
        return {url:new URL(spec,context.parentURL).href,shortCircuit:true}
      return next(spec,context)
    },
    load(url,context,next){
      if(!url.startsWith(origin))return next(url,context)
      const path='./'+url.slice(origin.length)
      if(path===dependency)throw new TypeError('Failed to fetch dynamically imported module: '+url)
      const source=initError&&path===dataset.game?'throw new TypeError("setup failed")':read(path)
      return {format:'module',source,shortCircuit:true}
    }
  })
  const request=t.mock.method(globalThis,'fetch',async(url,init)=>{
    downloads.push([url.href,init.cache])
    return new Response('fresh')
  })
  const logger=t.mock.method(console,'error',(...args)=>errors.push(args))
  t.after(()=>{hooks.deregister();logger.mock.restore();request.mock.restore();delete globalThis.document;delete globalThis.location})
  await import(new URL(script,origin))
  await settle()
  assert.equal(errors.length,1)
  assert.equal(ui['#track h1'].textContent,'Blacktide')
  assert.equal(ui['#trackPicker'].children[1]['aria-current'],'page')
  return {ui,visits,downloads,expected:files.map(path=>[new URL(path,origin).href,'reload'])}
}

test('a missing static dependency reloads the launch graph once and preserves the course',async t=>{
  assert.ok(dependency&&files.includes(dataset.game))
  const {downloads,expected,visits}=await launch(t,'?track=blacktide&renderer=webgl2&update=123')
  assert.deepEqual(downloads,expected)
  assert.equal(visits.length,1)
  assert.equal(visits[0].searchParams.get('track'),'blacktide')
  assert.equal(visits[0].searchParams.get('renderer'),'webgl2')
  assert.match(visits[0].searchParams.get('update'),/^retry-/)
})

test('a second failure leaves a working manual retry and no reload loop',async t=>{
  const {ui,downloads,expected,visits}=await launch(t,'?track=blacktide&update=retry-123')
  assert.equal(visits.length+downloads.length,0)
  assert.equal(ui['#start'].textContent,'Retry download')
  await ui['#start'].onclick()
  assert.deepEqual(downloads,expected)
  assert.equal(visits.length,1)
})

test('a JavaScript initialization error does not trigger automatic repairs',async t=>{
  const {ui,visits,downloads}=await launch(t,'?track=blacktide',true)
  assert.equal(ui['#preparing'].textContent,'Game could not start')
  assert.equal(visits.length+downloads.length,0)
})

test('explicit repair bypasses broken worker cache entries and replaces only verified bytes',async()=>{
  const root='https://local.test/',url=new URL(dependency,root)
  const events={},writes=[]
  let bytes='broken',lookups=0
  const self={location:new URL('sw.js',root),addEventListener:(type,fn)=>events[type]=fn}
  const caches={match(){lookups++;return new Response('broken')},
    open:async()=>({put:async(key,response)=>writes.push([key.pathname,await response.text()])})}
  runInNewContext(read('sw.js'),{self,URL,caches,Response,crypto,fetch:async()=>new Response(bytes)})
  function repair(){
    let response
    events.fetch({request:new Request(url,{cache:'reload'}),respondWith:value=>response=value})
    return response
  }
  assert.equal((await repair()).ok,false)
  assert.equal(writes.length,0)
  bytes=read(dependency)
  assert.equal(await (await repair()).text(),bytes)
  assert.deepEqual(writes,[[url.pathname,bytes]])
  assert.equal(lookups,0)
})
