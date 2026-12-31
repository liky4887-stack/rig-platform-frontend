(()=>{
const real=window.fetch.bind(window),KEY='rigQueue';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return []}};
const write=q=>localStorage.setItem(KEY,JSON.stringify(q));
const ask=q=>real('/api/rig-records/wh?'+q,{credentials:'same-origin',cache:'no-store',headers:{'X-Live':'1'}}).then(r=>r.ok?r.json():null).then(j=>j&&(j.who||j.role)).catch(()=>null);
const role=async()=>location.pathname.startsWith('/mech')?(await ask('mechb=1'))||ask('mech=1'):ask('parts=1');
const queueable=(u,b)=>u.includes('?mech=1')?['mech-hours','mech-check'].includes(b.action):u.includes('?mechb=1')?b.action==='mech-oil':u.includes('?parts=1')?['return','scrap'].includes(b.action):u.includes('?count=1')?b.action==='submit':!u.includes('?')&&(b.action==='issue'||(!b.action&&!!b.transfer&&!!b.lines));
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
  let r,j={};try{r=await real(x.url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Op-Id':x.id,'X-Recorded-At':new Date(x.at).toISOString()},body:x.body,signal:AbortSignal.timeout(20000)});j=await r.json()}catch{break}
  if(r.ok){write(read().filter(y=>y.id!==x.id));sent++}
  else if(r.status===409||r.status===423){write(read().map(y=>y.id===x.id?{...y,conflict:j.error||String(r.status)}:y))}
  else break;
 }
 paint();if(sent){leaving=true;location.reload()}
}
async function sync(){
 if(busy||!navigator.onLine)return;busy=true;
 try{navigator.locks?await navigator.locks.request('rig-sync',run):await run()}finally{busy=false}
}
const bar=document.createElement('div');bar.style.cssText='position:sticky;top:0;z-index:9;padding:6px 12px;color:#fff;font-weight:bold';
const review=document.createElement('details');review.style.cssText='border:2px solid #B45309;border-radius:8px;padding:8px;margin:6px';
function paint(){
 const q=read(),wait=q.filter(x=>!x.conflict).length,bad=q.filter(x=>x.conflict&&!x.seen);
 bar.style.background=wait?'#EA580C':navigator.onLine?'#166534':'#B45309';bar.style.fontSize=wait?'18px':'14px';tools.hidden=!q.length;
 bar.textContent=(navigator.onLine?'متصل':'بدون إنترنت')+(wait?' - '+wait+' عملية محفوظة محلياً':'')+(bad.length?' - '+bad.length+' للمراجعة':'')+(wait||bad.length?'\n⚠ لديك عمليات غير مزامَنة — لا تمسح بيانات المتصفح قبل المزامنة':'');
 bar.style.whiteSpace='pre-line';
 review.hidden=!bad.length;
 const s=document.createElement('summary');s.textContent='قائمة التعارضات: '+bad.length;review.replaceChildren(s);
 for(const x of bad){const d=document.createElement('div'),btn=document.createElement('button');d.textContent=new Date(x.at).toLocaleString('ar-LY')+' | '+x.conflict+' | '+x.body;btn.textContent='تمت المراجعة';btn.onclick=()=>{write(read().map(y=>y.id===x.id?{...y,seen:true}:y));paint()};const up=document.createElement('button');up.textContent=x.raised?'رفع للإدارة ✓':'رفع التعارض للإدارة';up.disabled=!!x.raised;up.onclick=async()=>{up.disabled=true;try{const r=await real('/api/rig-records/wh?gate=1',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'gate-conflict',opId:x.id,error:x.conflict,body:x.body,at:new Date(x.at).toISOString()})});if(!r.ok)throw 0;write(read().map(y=>y.id===x.id?{...y,raised:true}:y));paint()}catch{up.disabled=false;up.textContent='فشل الرفع، أعد المحاولة'}};d.append(' ',btn,' ',up);review.append(d)}
}
const tools=document.createElement('div');tools.style.cssText='padding:4px 12px';
const save=document.createElement('button'),load=document.createElement('input');
save.textContent='تنزيل نسخة احتياطية JSON';load.type='file';load.accept='application/json';
save.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(read(),null,1)],{type:'application/json'}));a.download='rig-queue-'+new Date().toISOString().slice(0,19).replace(/:/g,'-')+'.json';a.click()};
load.onchange=async()=>{try{const rows=JSON.parse(await load.files[0].text()),q=read(),have=new Set(q.map(x=>x.id));
 const add=rows.filter(x=>x&&typeof x.id==='string'&&typeof x.body==='string'&&typeof x.role==='string'&&String(x.url).startsWith('/api/rig-records/wh')&&!have.has(x.id));
 if(confirm('استيراد '+add.length+' عملية؟')){write([...q,...add].sort((a,b)=>a.at-b.at));paint();sync()}}catch{alert('ملف غير صالح')}load.value=''};
const restore=document.createElement('details'),title=document.createElement('summary');title.textContent='استيراد نسخة';restore.append(title,load);
tools.append(save);
let leaving=false;
addEventListener('beforeunload',e=>{if(!leaving&&read().some(x=>!x.conflict)){e.preventDefault();e.returnValue=''}});
document.body.prepend(bar,tools,restore,review);paint();
addEventListener('online',()=>{paint();sync()});addEventListener('offline',paint);
setInterval(sync,30000);sync();
if('serviceWorker' in navigator)navigator.serviceWorker.register('/offline-sw.js',{scope:location.pathname.startsWith('/count')?'/count':location.pathname.startsWith('/mech')?'/mech':'/store'}).then(()=>navigator.serviceWorker.ready).then(async()=>{if(!navigator.serviceWorker.controller&&!sessionStorage.getItem('swReload')){sessionStorage.setItem('swReload','1');location.reload()}});
})();
