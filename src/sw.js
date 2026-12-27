const CACHE='ridgeline-'+__VERSION__,FILES=__FILES__
const root=new URL('./',self.location)
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE)
    await cache.addAll(FILES.map(url=>new Request(new URL(url,root),{cache:'reload'})))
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
    const cache=await caches.open(CACHE)
    return await cache.match(new URL(path,root))||fetch(req)
  })())
})
