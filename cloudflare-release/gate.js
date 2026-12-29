(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?gate=1',main=document.querySelector('main');
const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok){main.textContent='لـ 001 و002 فقط';return}
const d=await r.json(),out=el('p');main.append(out);
const card=t=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0;word-break:break-word';a.append(el('div',{textContent:t}));main.append(a);return a};
const button=(box,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;
 try{const x=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body())}),j=await x.json();out.textContent=x.ok?j.ok:j.error;window.scrollTo(0,0);if(x.ok)setTimeout(()=>location.reload(),1200);else if(x.status===409)b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة'}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
const title=t=>main.append(el('h3',{textContent:t}));
title('استلام بدون PO');for(const x of d.nopo){const a=card(x.code+' | '+x.body.item+' × '+x.body.qty+' @ '+x.body.price+' | '+x.body.ref+' | '+x.why);button(a,'موافقة',()=>({action:'gate-nopo',code:x.code,pass:true}));button(a,'رفض',()=>({action:'gate-nopo',code:x.code,pass:false}))}
title('دفعات منتهية');for(const x of d.expired){const a=card(x.item+' | دفعة '+x.batch+' | '+x.exp+(x.ok?' | لها استثناء ساري':''));if(!x.ok){const n=el('input',{placeholder:'سبب الاستثناء'});a.append(n);button(a,'استثناء 7 أيام',()=>({action:'gate-exp',item:x.item,batch:x.batch,reason:n.value}))}}
title('تعارضات المزامنة');for(const x of d.conflicts){const a=card(x.from+' | '+x.happened+' | '+x.error+' | '+x.body+(x.status==='seen'?' | اطلع '+x.seen:''));if(x.status==='open')button(a,'تم الاطلاع',()=>({action:'gate-seen',code:x.code}))}
})();
