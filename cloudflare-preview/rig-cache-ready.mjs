// Bound the cold start: loading still works if storage or service workers are off.
export async function previewCacheReady(){
 if(!('serviceWorker' in navigator))return;
 const sw=navigator.serviceWorker;
 try{
  if(sw.controller)return;
  await Promise.race([new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);sw.removeEventListener('controllerchange',done);resolve();};
   const timer=setTimeout(done,480);
   sw.addEventListener('controllerchange',done,{once:true});
   sw.register('/rig-preview-cache.js',{updateViaCache:'none'}).catch(done);
  }),sw.ready.then(()=>sw.controller?undefined:new Promise(()=>{}))]);
 }catch{}
}
