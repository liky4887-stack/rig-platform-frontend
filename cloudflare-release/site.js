(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?site=1',main=document.querySelector('main');
const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok){main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
const d=await r.json(),out=el('p');main.append(out);
const card=t=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';a.append(el('div',{textContent:t}));main.append(a);return a};
const input=(box,label,type)=>{const l=el('label',{textContent:label}),i=el('input',{type:type||'text'});l.style.display='block';i.style.cssText='display:block;width:100%;padding:8px';l.append(i);box.append(l);return i};
const button=(box,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;
 try{const x=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body())}),j=await x.json();out.textContent=x.ok?j.ok:j.error;window.scrollTo(0,0);if(x.ok)setTimeout(()=>location.reload(),1500);else if(x.status===409)b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
if(d.hes){const a=card('POB اليوم '+d.today+' | '+d.rig),n=input(a,'عدد المتواجدين','number');button(a,'حفظ POB',()=>({action:'site-pob',count:n.value}))}
if(d.hes||d.camp){const a=card('طلب '+(d.hes?'PPE':'إعاشة / تموين / PPE')),s=el('select');s.append(...d.items.map(i=>new Option(i.label,i.code)));a.append(s);const q=input(a,'الكمية','number'),why=input(a,'السبب');button(a,'رفع الطلب',()=>({action:'site-request',item:s.value,qty:q.value,reason:why.value}))}
for(const t of d.requests){const a=card('طلب PPE من '+t.by+' | '+t.text+' | '+t.reason);button(a,'اعتماد',()=>({action:'site-approve',transfer:t.name,pass:true}));button(a,'رفض',()=>({action:'site-approve',transfer:t.name,pass:false}))}
main.append(el('h3',{textContent:'سجل POB'}));for(const p of d.pobs)card(p.rig+' | '+p.date+' | '+p.count);
})();
