// The site opens #fleet with pushState, which fires no hashchange, so poll.
let busy=false;
async function go(){
 if(busy||location.hash!=='#fleet')return;
 busy=true;
 try{const r=await fetch('/api/rig-records/slots/1',{credentials:'same-origin',cache:'no-store'});
  if(r.ok||r.status===403)location.replace('/desk')}catch(e){}
 busy=false}
setInterval(go,1500);go();
