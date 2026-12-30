(()=>{
const real=window.fetch.bind(window);
window.fetch=async(u,o)=>{
 if(o?.method!=='POST'||!String(u).startsWith('/api/rig-records/wh'))return real(u,o);
 const k='op:'+u+o.body;let id;try{id=sessionStorage.getItem(k)}catch{}
 id=id||crypto.randomUUID();try{sessionStorage.setItem(k,id)}catch{}
 const r=await real(u,{...o,headers:{...o.headers,'X-Op-Id':id}});
 if(r.ok||r.status===409)try{sessionStorage.removeItem(k)}catch{}
 return r};
if(location.pathname.startsWith('/count'))return;
const a=Object.assign(document.createElement('a'),{href:'/count',textContent:'الجرد الدوري'});
a.style.cssText='display:inline-block;background:#26384B;color:#fff;border-radius:6px;padding:9px 12px;margin:4px';
(document.querySelector('main')||document.body).prepend(a);
const here=location.pathname.replace('.html','');
if(here==='/store')real('/api/rig-records/wh?mechb=1',{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(!r.ok)return;for(const t of (await r.json()).rigdowns||[]){const x=document.createElement('p');x.textContent='🚨 '+t;x.style.cssText='background:#B91C1C;color:#fff;border-radius:6px;padding:10px;font-weight:bold';(document.querySelector('main')||document.body).prepend(x)}}).catch(()=>{});
const link=(href,text)=>{const x=a.cloneNode();x.href=href;x.textContent=text;a.after(x)};
if(['/wh','/store','/desk'].includes(here))link('/print','طباعة النماذج');
if(['/desk','/store'].includes(here))real('/api/rig-records/wh?mechb=probe').then(r=>r.ok?r:real('/api/rig-records/wh?mech=probe')).then(r=>{if(r.ok)link('/mech','شغل الميكانيكا')}).catch(()=>{});
if(here==='/desk')real('/api/rig-records/wh?elec=probe').then(async r=>{if(!r.ok)return;const n=(await r.json()).alerts;link('/elec',n?'🚨 بلاغ Blackout / Rig-Down: '+n:'الكهرباء')}).catch(()=>{});
if(here==='/desk')real('/api/rig-records/wh?crew=probe').then(r=>{if(r.ok)link('/crew','شاشة الطاقم')}).catch(()=>{});
if(here==='/desk')real('/api/rig-records/wh?dash=probe').then(r=>{if(r.ok)link('/dash','لوحتي')}).catch(()=>{});
if(['/desk','/approve','/store'].includes(here))real('/api/rig-records/wh?site=1').then(r=>{if(r.ok)link('/site','POB ومهمات السلامة')}).catch(()=>{});
if(['/wh','/store','/approve','/desk'].includes(here)){const x=a.cloneNode();x.href='/r2r';x.textContent='تحويل بين الحفارات';a.after(x)}
if(here==='/desk')real('/api/rig-records/wh?sub=1').then(async r=>{if(r.ok&&(await r.json()).who){const x=a.cloneNode();x.href='/sub';x.textContent='استلام بالنيابة';a.after(x)}}).catch(()=>{});
if(['/wh','/desk'].includes(location.pathname.replace('.html',''))){const s=a.cloneNode();s.href='/stock';s.textContent='المخزون والتجميع';a.after(s)}
if(['/wh','/desk','/approve','/parts'].includes(location.pathname.replace('.html',''))){const p=a.cloneNode();p.href='/buy';p.textContent='المشتريات والفحص';a.after(p)}
})();
