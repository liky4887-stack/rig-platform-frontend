(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?count=1',main=document.querySelector('main');
const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok){main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
const d=await r.json(),out=el('p'),boss=d.role==='001'||d.role==='002';main.append(out);
const name=c=>{const i=d.items.find(x=>x.item_code===c)||{};return c+' - '+(i.name_ar||i.name_en||'')};
const button=(text,body,parent)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;out.textContent='جارٍ الحفظ…';
 try{const x=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body())}),j=await x.json();out.textContent=x.ok?j.ok:j.error;if(x.ok)setTimeout(()=>location.reload(),1500);else if(x.status===409)b.disabled=false;window.scrollTo(0,0)}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';parent.append(b)};
if(!boss){const s=el('select'),m=el('select',{multiple:true,size:6});s.append(...d.sites.map(x=>new Option(x,x)));m.append(...d.items.map(i=>new Option(name(i.item_code),i.item_code)));m.style.width='100%';
 main.append(el('h3',{textContent:'جرد جديد'}),s,el('div',{textContent:'أصناف محددة (اتركها فارغة = الكل)'}),m);
 button('بدء الجرد وتجميد الموقع',()=>({action:'start',site:s.value,items:[...m.selectedOptions].map(o=>o.value)}),main)}
for(const c of d.rows){const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';
 a.append(el('b',{textContent:c.code+' | '+(c.status==='open'?'قيد العد':c.big?'فرق كبير: 002 و001':'ينتظر 002 أو 001')+(c.approvals?.length?' | وافق '+c.approvals:'')}));
 const inputs={};
 if(c.status==='open'&&!boss){for(const code of c.items){const l=el('label',{textContent:name(code)}),i=el('input',{type:'number',min:0,step:'any'});l.style.display='block';l.append(i);a.append(l);inputs[code]=i}
  button('رفع محضر العد',()=>({action:'submit',code:c.code,actual:Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value]))}),a)}
 for(const l of c.lines||[])a.append(el('div',{textContent:name(l.item)+' | دفتري '+l.book+' | فعلي '+l.actual+' | الفرق '+l.diff}));
 if(boss&&c.status==='review')button('اعتماد التسوية',()=>({action:'approve',code:c.code}),a);
 button('إلغاء المحضر',()=>({action:'cancel',code:c.code}),a);main.append(a)}
if(d.role==='013')main.append(el('h3',{textContent:'سقف الجرد: '+d.cfg.value+' LYD | سقف PR: '+d.cfg.pr+' LYD'}));
if(boss){main.append(el('h3',{textContent:'حد الفرق الكبير: أكثر من '+d.cfg.qty+' وحدة أو '+d.cfg.pct+'% | سقف الجرد: '+d.cfg.value+' LYD | سقف PR: '+d.cfg.pr+' LYD'+(d.cfg.pending?' | مقترح من '+d.cfg.pending.by+': '+d.cfg.pending.qty+' / '+d.cfg.pending.pct+'% / '+(d.cfg.pending.value??'-')+' / '+(d.cfg.pending.pr??'-'):'')}));
 const q=el('input',{type:'number',min:0,placeholder:'وحدات'}),p=el('input',{type:'number',min:0,placeholder:'نسبة %'});const v=el('input',{type:'number',min:0,placeholder:'سقف الجرد LYD',value:d.cfg.value});const pr=el('input',{type:'number',min:0,placeholder:'سقف PR LYD',value:d.cfg.pr});q.value=d.cfg.qty;p.value=d.cfg.pct;main.append(q,p,v,pr);button('حفظ الحد',()=>({action:'config',qty:q.value,pct:p.value,value:v.value,pr:pr.value}),main)}
})();
