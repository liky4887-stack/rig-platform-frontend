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
if(['/wh','/desk'].includes(location.pathname.replace('.html',''))){const s=a.cloneNode();s.href='/stock';s.textContent='المخزون والتجميع';a.after(s)}
if(['/wh','/desk','/approve','/parts'].includes(location.pathname.replace('.html',''))){const p=a.cloneNode();p.href='/buy';p.textContent='المشتريات والفحص';a.after(p)}
})();
