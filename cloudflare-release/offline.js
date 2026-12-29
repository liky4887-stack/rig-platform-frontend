(()=>{
const real=window.fetch.bind(window),KEY='rigQueue';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return []}};
const write=q=>localStorage.setItem(KEY,JSON.stringify(q));
const role=()=>real('/api/rig-records/wh?parts=1',{credentials:'same-origin',cache:'no-store',headers:{'X-Live':'1'}}).then(r=>r.ok?r.json():null).then(j=>j&&j.role).catch(()=>null);
const queueable=(u,b)=>u.includes('?parts=1')?['return','scrap'].includes(b.action):u.includes('?count=1')?b.action==='submit':!u.includes('?')&&(b.action==='issue'||(!b.action&&!!b.transfer&&!!b.lines));
const reply=t=>new Response(JSON.stringify({ok:t}),{status:200,headers:{'Content-Type':'application/json'}});
window.fetch=async(u,o)=>{
 if(String(u).includes('/logout'))try{await caches.delete('rig-offline')}catch{}
 if(o?.method!=='POST'||!String(u).startsWith('/api/rig-records/wh'))return real(u,o);
 let b={};try{b=JSON.parse(o.body)}catch{}
 if(!queueable(String(u),b))return real(u,o);
 if(navigator.onLine&&!read().some(x=>!x.conflict)){try{return await real(u,{...o,signal:AbortSignal.timeout(20000)})}catch{}}
 const who=localStorage.getItem('rigRole'),id=o.headers?.['X-Op-Id'];
 if(!who||!id)throw Error('offline');
 const q=read();
 if(!q.some(x=>!x.conflict&&x.url===u&&x.body===o.body&&Date.now()-x.at<5000))q.push({id,url:u,body:o.body,role:who,at:Date.now()});
 write(q);paint();setTimeout(sync,1000);
 return reply('حفظت محلياً وسترسل عند عودة الشبكة');
};
let busy=false;
async function run(){
 const me=await role();if(!me)return;localStorage.setItem('rigRole',me);
 let sent=0;
 for(const x of read().filter(x=>!x.conflict&&x.role===me)){
  let r,j={};try{r=await real(x.url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Op-Id':x.id},body:x.body,signal:AbortSignal.timeout(20000)});j=await r.json()}catch{break}
  if(r.ok){write(read().filter(y=>y.id!==x.id));sent++}
  else if(r.status===409||r.status===423){write(read().map(y=>y.id===x.id?{...y,conflict:j.error||String(r.status)}:y))}
  else break;
 }
 paint();if(sent)location.reload();
}
async function sync(){
 if(busy||!navigator.onLine)return;busy=true;
 try{navigator.locks?await navigator.locks.request('rig-sync',run):await run()}finally{busy=false}
}
const bar=document.createElement('div');bar.style.cssText='position:sticky;top:0;z-index:9;padding:6px 12px;color:#fff;font-weight:bold';
const review=document.createElement('details');review.style.cssText='border:2px solid #B45309;border-radius:8px;padding:8px;margin:6px';
function paint(){
 const q=read(),wait=q.filter(x=>!x.conflict).length,bad=q.filter(x=>x.conflict&&!x.seen);
 bar.style.background=navigator.onLine?'#166534':'#B45309';
 bar.textContent=(navigator.onLine?'متصل':'بدون إنترنت')+(wait?' - '+wait+' عملية محفوظة محلياً':'')+(bad.length?' - '+bad.length+' للمراجعة':'');
 review.hidden=!bad.length;
 const s=document.createElement('summary');s.textContent='قائمة التعارضات: '+bad.length;review.replaceChildren(s);
 for(const x of bad){const d=document.createElement('div'),btn=document.createElement('button');d.textContent=new Date(x.at).toLocaleString('ar-LY')+' | '+x.conflict+' | '+x.body;btn.textContent='تمت المراجعة';btn.onclick=()=>{write(read().map(y=>y.id===x.id?{...y,seen:true}:y));paint()};d.append(' ',btn);review.append(d)}
}
document.body.prepend(bar,review);paint();
addEventListener('online',()=>{paint();sync()});addEventListener('offline',paint);
setInterval(sync,30000);sync();
if('serviceWorker' in navigator)navigator.serviceWorker.register('/offline-sw.js',{scope:location.pathname.startsWith('/count')?'/count':'/store'}).then(()=>navigator.serviceWorker.ready).then(async()=>{if(!navigator.serviceWorker.controller&&!sessionStorage.getItem('swReload')){sessionStorage.setItem('swReload','1');location.reload()}});
})();
