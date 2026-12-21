// Cache only versioned visitor-facing media. Never intercept HTML, records or sign-in.
const PREFIX='rig-preview-media-';
const CACHE=`${PREFIX}v1`;
const pending=new Map();
const allow=/^\/media\/(?:landing-(?:wide|portrait)-(?:v[12]\.mp4|scrub-v[12]\.pack)|sp(?:0\d|1[0-6])\.pack|sw(?:[01]\d|2[01])\.pack)$/;
self.addEventListener('install', event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event=>event.waitUntil((async()=>{
 try{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);}catch{}
 await self.clients.claim();
})()));
function ready(response, movie){return (movie?/^video\/mp4\b/i:/^application\/octet-stream\b/i).test(response.headers.get('Content-Type')||'');}
function background(key, task){
 if(pending.has(key))return pending.get(key);
 const job=Promise.resolve().then(task).catch(()=>{}).finally(()=>pending.delete(key));pending.set(key,job);return job;
}
function sliced(blob, range, headers){
 const match=/^bytes=(\d*)-(\d*)$/i.exec(range);
 if(!match||(!match[1]&&!match[2]))return null;
 let first=match[1]?Number(match[1]):Math.max(0,blob.size-Number(match[2]));
 let last=match[1]&&match[2]?Math.min(Number(match[2]),blob.size-1):blob.size-1;
 headers.set('Accept-Ranges','bytes');headers.delete('Content-Encoding');
 if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first>=blob.size||last<first){
  headers.set('Content-Range',`bytes */${blob.size}`);headers.set('Content-Length','0');return new Response(null,{status:416,headers});
 }
 headers.set('Content-Range',`bytes ${first}-${last}/${blob.size}`);headers.set('Content-Length',String(last-first+1));
 return new Response(blob.slice(first,last+1),{status:206,headers});
}
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||url.search||!allow.test(url.pathname))return;
 const movie=url.pathname.endsWith('.mp4'),range=request.headers.get('Range');
 if(range&&!movie)return;
 const key=url.href;
 let completed;
 const outgoing=(async()=>{
  let cache;
  try{cache=await caches.open(CACHE);}catch{return fetch(request);}
  let hit;
  try{hit=await cache.match(key);}catch{}
  if(hit&&ready(hit,movie)){
   if(!range)return hit;
   const partial=sliced(await hit.blob(),range,new Headers(hit.headers));
   if(partial)return partial;
  }
  const response=await fetch(request);
  if(!ready(response,movie))return response;
  if(response.status===200){
   const copy=response.clone();completed=background(key,()=>cache.put(key,copy));
  }else if(movie&&response.status===206){
   const total=/^bytes 0-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range')||'');
   if(total&&Number(total[1])+1===Number(total[2])){
    const copy=response.clone(),headers=new Headers(copy.headers);
    headers.delete('Content-Range');headers.set('Content-Length',total[2]);
    completed=background(key,()=>cache.put(key,new Response(copy.body,{status:200,headers})));
   }else{
    // Safari may start with bytes=0-1. Keep that response streaming normally
    // while a single independent full response fills the visitor's cache.
    completed=background(key,async()=>{
     const full=await fetch(key,{credentials:'same-origin'});
     if(full.status===200&&ready(full,true))await cache.put(key,full);
    });
   }
  }
  return response;
 })();
 event.respondWith(outgoing);
 event.waitUntil(outgoing.then(()=>completed,()=>{}));
});
