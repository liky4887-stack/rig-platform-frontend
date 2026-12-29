// Network first. Keeps the last good copy of the page and its data for offline use.
const C='rig-offline';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET'||new URL(r.url).origin!==location.origin||r.headers.has('X-Live'))return;
 e.respondWith((async()=>{
  const c=await caches.open(C);
  try{
   const res=await fetch(r);
   if(res.status===401)await caches.delete(C);
   else if(res.ok&&!res.redirected)await c.put(r,res.clone());
   return res;
  }catch(err){const hit=await c.match(r);if(hit)return hit;throw err;}
 })());
});
