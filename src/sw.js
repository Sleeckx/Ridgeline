const CACHE='ridgeline-'+__VERSION__,FILES=__FILES__
const root=new URL('./',self.location)
const asset=path=>new URL(path==='index.html'?'./':path,root)
const cacheKey=path=>{const key=asset(path);key.searchParams.set('asset',FILES[path]);return key}
async function valid(response,path){
  if(!response?.ok||response.redirected)return false
  if(!path.endsWith('.js'))return true
  const bytes=await response.clone().arrayBuffer()
  const tag=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  const signature=Array.from(tag.subarray(0,8),n=>n.toString(16).padStart(2,'0')).join('')
  return signature===FILES[path]
}
async function stage(){
  const target=await caches.open(CACHE)
  // Fingerprinted keys let unchanged, large textures and audio migrate locally.
  // Never reuse an earlier shell or serve a redirect as a navigation.
  const queue=Object.keys(FILES)
  async function copy(){
    while(queue.length){
      const path=queue.shift(),key=cacheKey(path)
      let response=await caches.match(key,{ignoreVary:true})
      if(!await valid(response,path)){
        response=await fetch(key,{cache:'no-store',redirect:'error'})
        if(!await valid(response,path))throw Error('Incomplete asset '+path)
        if(path==='index.html'){
          const raw=await response.clone().text()
          if(!raw.includes('name="release" content="'+__VERSION__+'"'))throw Error('Deployment in progress')
        }
      }
      await target.put(key,response)
    }
  }
  await Promise.all(Array.from({length:5},copy))
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  await stage()
  // Recover a client whose initial module did not start, so it has no
  // working Update control. All interactive clients remain opt-in.
  if(new URL(self.location).searchParams.get('v')==='0.5.0'&&__VERSION__==='0.5.1')await self.skipWaiting()
})()))
self.addEventListener('message',e=>{
  if(e.data?.type==='activate')e.waitUntil(self.skipWaiting())
  if(e.data?.type==='version')e.ports[0]?.postMessage(__VERSION__)
})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('ridgeline-')&&name!==CACHE)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url)
  if(req.method!=='GET'||u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return
  const path=u.pathname.slice(root.pathname.length)||'index.html'
  if(!Object.hasOwn(FILES,path))return
  if(req.mode==='navigate'&&u.searchParams.has('update'))return
  event.respondWith((async()=>{
    const hit=await caches.match(cacheKey(path),{cacheName:CACHE,ignoreVary:true})
    if(hit&&!hit.redirected)return hit
    return fetch(req)
  })())
})
