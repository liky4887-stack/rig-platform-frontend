async function go(){
 if(location.hash!=='#fleet')return;
 try{const r=await fetch('/api/rig-records/slots/1',{credentials:'same-origin',cache:'no-store'});if(r.ok||r.status===403){location.replace('/desk');return}}catch(e){}
 setTimeout(go,2500)}
addEventListener('hashchange',go);go();
