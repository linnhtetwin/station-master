// Keeps the game on the device, so an installed copy opens without a connection.
// The build fills in the version, which changes whenever the game does, and saves this as sw.js.
const version='__VERSION__',files=['/','/manifest.webmanifest','/favicon.ico','/icon-192.png','/icon-512.png','/apple-touch-icon.png']
const name='pine-valley-'+version

self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(name)
  await cache.addAll(files.map(f=>new Request(f,{cache:'no-cache'})))
  // The whole game is one page, so a new copy can take over without disturbing an open one.
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('pine-valley-')&&key!==name)await caches.delete(key)
})()))
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||url.origin!==location.origin||!files.includes(url.pathname))return
  e.respondWith((async()=>await (await caches.open(name)).match(url.pathname)??fetch(e.request))())
})
