(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?photo=1';
const get=async q=>{const r=await fetch(url+q,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw 0;return r.json()};
let d;try{d=await get('')}catch{return}
const box=el('details'),s=el('select'),list=el('div'),out=el('p'),file=el('input',{type:'file',accept:'image/*'}),note=el('input',{placeholder:'وصف التلف'});
box.append(el('summary',{textContent:'📷 صور التلف'}),s,list,file,note);(document.querySelector('main')||document.body).append(box);
s.append(new Option('اختر الشحنة أو القطعة',''),...d.refs.map(r=>new Option(r.label,r.ref)));
for(const n of [s,note])n.style.cssText='display:block;width:100%;padding:8px;margin:6px 0';
const show=async()=>{list.replaceChildren();if(!s.value)return;try{for(const p of (await get('&ref='+encodeURIComponent(s.value))).photos){const i=el('img',{src:p.img,alt:p.note});i.style.cssText='max-width:100%;border-radius:6px';list.append(i,el('div',{textContent:p.at+' | '+p.by+' | '+p.note}))}}catch{out.textContent='تعذر تحميل الصور'}};
s.onchange=show;
const shrink=async f=>{const bm=await createImageBitmap(f);for(const [max,q] of [[1024,.6],[800,.55],[640,.5],[480,.45]]){const k=Math.min(1,max/Math.max(bm.width,bm.height)),c=el('canvas',{width:Math.round(bm.width*k),height:Math.round(bm.height*k)});c.getContext('2d').drawImage(bm,0,0,c.width,c.height);const u=c.toDataURL('image/jpeg',q);if(u.length<=200000)return u}throw 0};
const b=el('button',{textContent:'رفع الصورة',onclick:async()=>{if(!s.value||!file.files[0]){out.textContent='اختر المرجع والصورة';return}b.disabled=true;out.textContent='جارٍ الضغط والرفع…';
 try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref:s.value,note:note.value,img:await shrink(file.files[0])})}),j=await r.json();out.textContent=r.ok?j.ok:j.error;if(r.ok){file.value='';await show()}}
 catch{out.textContent='فشل الرفع. الصور تحتاج إنترنت'}b.disabled=false}});
b.style.cssText='padding:9px 12px';box.append(b,out);
})();
