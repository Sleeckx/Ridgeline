const CACHE='ridgeline-'+__VERSION__,FILES=__FILES__
const root=new URL('./',self.location)
const asset=path=>new URL(path==='index.html'?'./':path,root)
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE)
    // Sites canonicalizes index.html with a 307. A redirected Response is invalid
    // for a navigation intercepted by a service worker. Store the canonical URL.
    await cache.addAll(FILES.map(path=>new Request(asset(path),{cache:'reload',redirect:'error'})))
  })())
})
self.addEventListener('message',e=>{if(e.data?.type==='activate')e.waitUntil(self.skipWaiting())})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('ridgeline-')&&name!==CACHE)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url)
  if(req.method!=='GET'||u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return
  const path=u.pathname.slice(root.pathname.length)||'index.html'
  if(!FILES.includes(path))return
  if(req.mode==='navigate'&&u.searchParams.has('update'))return
  event.respondWith((async()=>{
    const hit=await caches.match(asset(path),{cacheName:CACHE,ignoreVary:true})
    if(hit&&!hit.redirected)return hit
    return fetch(req)
  })())
})
