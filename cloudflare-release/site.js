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
if(d.role!=='003')main.append(el('h3',{textContent:'سجل POB'}));for(const p of d.pobs)card(p.rig+' | '+p.date+' | '+p.count);
})();
// hes-c: Arabic print preview; buttons never reach paper
function hsePrint(box,title,lines){
 const b=document.createElement('button');b.type='button';b.textContent='طباعة';b.style.cssText='padding:9px 12px;margin:4px';
 b.onclick=()=>{const page=document.createElement('div'),bar=document.createElement('p'),css=document.createElement('style'),text=document.createElement('pre'),hidden=[...document.body.children].filter(x=>!x.hidden);
  page.className='print';page.dir='rtl';bar.className='noprint';
  css.textContent='@media print{body>*:not(.print),.noprint{display:none!important}}';
  text.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.9 sans-serif;text-align:right';
  text.textContent=[title,'',...lines.filter(Boolean),'','الاسم: ................   التوقيع: ................   التاريخ: ................'].join('\n');
  for(const [label,fn] of [['طباعة الآن',()=>window.print()],['رجوع',()=>{page.remove();css.remove();for(const x of hidden)x.hidden=false}]]){const n=document.createElement('button');n.textContent=label;n.onclick=fn;n.style.cssText='padding:9px 12px;margin:4px';bar.append(n)}
  page.append(bar,text,css);for(const x of hidden)x.hidden=true;document.body.append(page);window.scrollTo(0,0)};
 box.append(b);
}
// hes-d: photos
async function hseShrink(f){const bm=await createImageBitmap(f);for(const [max,q] of [[1024,.6],[800,.55],[640,.5],[480,.45]]){const k=Math.min(1,max/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);const u=c.toDataURL('image/jpeg',q);if(u.length<=200000)return u}throw 0}
async function hsePick(input){if(!input.files[0])return {ok:true};try{return {ok:true,photo:await hseShrink(input.files[0])}}catch{alert('تعذر تجهيز الصورة');return {ok:false}}}
function hsePhotos(box,url,code){const b=document.createElement('button'),list=document.createElement('div');b.type='button';b.textContent='عرض الصور';b.style.cssText='padding:9px 12px;margin:4px';
 b.onclick=async()=>{list.textContent='جار التحميل';try{const r=await fetch(url+'&shot='+encodeURIComponent(code),{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw 0;const j=await r.json();list.textContent=j.photos.length?'':'لا توجد صور';for(const p of j.photos){const i=document.createElement('img');i.src=p.img;i.style.cssText='max-width:100%;border-radius:6px;display:block;margin:6px 0';list.append(i)}}catch{list.textContent='تعذر تحميل الصور. يحتاج إنترنت'}};box.append(b,list)}
// HSE: Stop Cards and incidents
(async()=>{
const url='/api/rig-records/wh?site=1&hse=1',KEY='hseQueue',main=document.querySelector('main');
const el=(t,p={})=>Object.assign(document.createElement(t),p);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/offline-sw.js',{scope:'/site'}).catch(()=>{});
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;d=await r.json()}catch{return}
const box=el('section'),out=el('p'),status=el('p');main.prepend(box);
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return []}},write=q=>localStorage.setItem(KEY,JSON.stringify(q));
const mine=()=>read().filter(x=>x.body.rig===d.rig);
const post=body=>fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
const paint=()=>{const q=d.rig?mine():[];status.textContent=q.length?'محفوظة على الجهاز ولم ترسل: '+q.length+q.filter(x=>x.error).map(x=>' | '+x.error).join(''):''};
let busy=false;
const sync=async()=>{if(busy||!d.rig)return 0;busy=true;let sent=0;
 for(const x of mine()){try{const r=await post(x.body),j=await r.json();
   if(r.ok){write(read().filter(y=>y.body.op!==x.body.op));sent++;out.textContent=j.ok}
   else if(r.status===409){write(read().map(y=>y.body.op===x.body.op?{...y,error:j.error}:y));out.textContent=j.error}
   else break}catch{break}}
 busy=false;paint();return sent};
const reload=()=>setTimeout(()=>location.reload(),1500);
const when=v=>new Date(v).toLocaleString('en-GB',{timeZone:'Africa/Tripoli',dateStyle:'short',timeStyle:'short'});
const block=(parent,text)=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';if(text)a.append(el('div',{textContent:text}));parent.append(a);return a};
const put=(p,node)=>{node.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';p.append(node);return node};
const field=(p,hint,type)=>{put(p,el('small',{textContent:hint}));return put(p,el('input',{type:type||'text'}))};
const select=(p,hint,map)=>{const s=el('select');s.append(new Option(hint,''),...Object.entries(map).map(([v,t])=>new Option(t,v)));return put(p,s)};
const button=(p,text,fn)=>{const b=el('button',{textContent:text,onclick:fn});b.style.cssText='padding:9px 12px;margin:4px';p.append(b);return b};
const TYPE={safe:'تصرف آمن (Safe)',act:'تصرف غير آمن (Unsafe Act)',condition:'ظرف غير آمن (Unsafe Condition)'};
const CLS={near:'Near Miss',aid:'First Aid',medical:'Medical',property:'Property',env:'Environmental',lti:'LTI'};
const SEV={low:'منخفضة',medium:'متوسطة',high:'عالية',critical:'حرجة'};
if(d.alerts.length){const a=block(box,'🚨 حوادث مفتوحة: '+d.alerts.length);for(const x of d.alerts)a.append(el('div',{textContent:x.rig+' | '+CLS[x.cls]+' | '+SEV[x.sev]+' | '+x.desc}))}
box.append(status,out);
const tabs=el('div'),filter=el('select'),pages={stop:el('div'),inc:el('div')},lists={stop:el('div'),inc:el('div')};
let current='stop';
const show=k=>{current=k;for(const n in pages)pages[n].hidden=n!==k};
button(tabs,'Stop Cards',()=>show('stop'));button(tabs,'الحوادث وشبه الحوادث',()=>show('inc'));
filter.append(new Option('المفتوحة','open'),new Option('المغلقة','closed'),new Option('الكل','all'));
box.append(tabs);put(box,filter);box.append(pages.stop,pages.inc);
const queue=async body=>{try{write([...read(),{body:{...body,rig:d.rig,op:crypto.randomUUID(),recorded_at:new Date().toISOString()}}])}catch{out.textContent='تعذر الحفظ على الجهاز. اتصل بالراديو/الهاتف';return false}
 paint();out.textContent='حفظت على الجهاز، ترسل عند توفر الشبكة';if(await sync())reload();return true};
const send=async(body,b)=>{b.disabled=true;try{const r=await post({...body,op:crypto.randomUUID(),recorded_at:new Date().toISOString()}),j=await r.json();out.textContent=r.ok?j.ok:j.error;out.scrollIntoView();if(r.ok)reload();else b.disabled=false}catch{out.textContent='يحتاج إنترنت';b.disabled=false}};
if(d.canAdd){
 let f=block(pages.stop,'بطاقة توقف جديدة');
 const type=select(f,'النوع',TYPE),place=field(f,'الموقع على الحفارة'),desc=field(f,'الوصف'),fix=field(f,'الإجراء الفوري');
 const shot1=field(f,'صورة (اختياري)','file');shot1.accept='image/*';
 button(f,'حفظ البطاقة',async()=>{if(!type.value||!place.value.trim()||!desc.value.trim()||!fix.value.trim()){alert('أكمل النوع والموقع والوصف والإجراء الفوري');return}
  const p=await hsePick(shot1);if(!p.ok)return;
  if(await queue({action:'site-hse-stop',type:type.value,place:place.value,desc:desc.value,fix:fix.value,photo:p.photo}))for(const i of [type,place,desc,fix,shot1])i.value=''});
 f=block(pages.inc,'بلاغ حادث / شبه حادث');
 const cls=select(f,'التصنيف',CLS),sev=select(f,'الشدة',SEV),where=field(f,'الموقع على الحفارة'),what=field(f,'الوصف'),rca=field(f,'السبب المبدئي (RCA)'),act=field(f,'الإجراء التصحيحي (CAPA)'),owner=field(f,'المسؤول'),due=field(f,'تاريخ الاستحقاق','date');
 const shot2=field(f,'صورة (اختياري)','file');shot2.accept='image/*';
 button(f,'حفظ البلاغ',async()=>{if(!cls.value||!sev.value||!where.value.trim()||!what.value.trim()){alert('أكمل التصنيف والشدة والموقع والوصف');return}
  const n=[act,owner,due].filter(i=>i.value.trim()).length;if(n&&n<3){alert('الإجراء التصحيحي يحتاج: الإجراء والمسؤول وتاريخ الاستحقاق');return}
  const p=await hsePick(shot2);if(!p.ok)return;
  if(await queue({photo:p.photo,action:'site-hse-inc',cls:cls.value,sev:sev.value,place:where.value,desc:what.value,rca:rca.value,action_text:act.value,owner:owner.value,due:due.value}))for(const i of [cls,sev,where,what,rca,act,owner,due,shot2])i.value=''});
}
pages.stop.append(lists.stop);pages.inc.append(lists.inc);
const today=new Date(Date.now()+72e5).toISOString().slice(0,10);
const render=()=>{for(const [k,rows] of [['stop',d.stops],['inc',d.incidents]]){
 lists[k].replaceChildren();const shown=rows.filter(x=>filter.value==='all'||(filter.value==='closed')===!!x.closed);
 if(!shown.length)block(lists[k],'لا توجد سجلات');
 for(const x of shown){const a=block(lists[k],x.rig+' | '+(k==='stop'?TYPE[x.type]:(x.serious?'🚨 ':'')+CLS[x.cls]+' | شدة '+SEV[x.sev])+' | '+x.place);
  const line=t=>a.append(el('div',{textContent:t}));
  hsePhotos(a,url,x.code);
  if(d.rig&&!x.closed){const s=field(a,'إضافة صورة (حتى 3)','file');s.accept='image/*';const up=button(a,'رفع الصورة',async()=>{if(!s.files[0]){alert('اختر صورة');return}const p=await hsePick(s);if(p.ok)send({action:'site-hse-photo',ref:x.code,photo:p.photo},up)})}
  if(k==='inc')hsePrint(a,'تقرير حادث / شبه حادث | '+x.rig,['رقم السجل: '+x.code,'التصنيف: '+CLS[x.cls]+' | الشدة: '+SEV[x.sev],'الموقع: '+x.place,'الوصف: '+x.desc,'RCA: '+((x.closed&&x.closed.rca)||x.rca||'-'),...x.capa.map(c=>'CAPA: '+c.action+' | '+c.owner+' | '+c.due),'سجل: '+x.by+' '+when(x.recorded_at)+' | وصل '+when(x.synced_at),x.closed?'مغلق: '+x.closed.by+' '+when(x.closed.recorded_at)+' | '+x.closed.note:'الحالة: مفتوح']);
  line(x.desc);if(k==='stop')line('إجراء فوري: '+x.fix);else{line('RCA: '+((x.closed&&x.closed.rca)||x.rca||'-'));for(const c of x.capa)line('CAPA: '+c.action+' | '+c.owner+' | '+c.due+(!x.closed&&c.due<today?' ⚠ متأخر':''))}
  line('سجل: '+x.by+' '+when(x.recorded_at)+' | وصل '+when(x.synced_at));
  if(x.closed){line('مغلق: '+x.closed.by+' '+when(x.closed.recorded_at)+' | '+x.closed.note);continue}
  line('الحالة: مفتوح');if(!d.canClose)continue;
  if(k==='inc'){const h=el('details');h.append(el('summary',{textContent:'إضافة إجراء تصحيحي'}));a.append(h);const t=field(h,'الإجراء'),o=field(h,'المسؤول'),u=field(h,'تاريخ الاستحقاق','date');
   const b=button(h,'إضافة',()=>send({action:'site-hse-capa',ref:x.code,action_text:t.value,owner:o.value,due:u.value},b))}
  const note=field(a,'ما تم (للإغلاق)'),cause=k==='inc'?field(a,x.serious?'RCA (إلزامي للإغلاق)':'RCA'):null;if(cause)cause.value=x.rca||'';
  const b=button(a,'إغلاق',()=>{if(!note.value.trim()){alert('اكتب ما تم قبل الإغلاق');return}if(cause&&x.serious&&!cause.value.trim()){alert('RCA إلزامي قبل إغلاق الحادث');return}if(confirm('إغلاق السجل؟'))send({action:'site-hse-close',ref:x.code,note:note.value,rca:cause?cause.value:''},b)})}}};
filter.onchange=render;render();show(current);paint();
addEventListener('online',async()=>{if(await sync())reload()});if(await sync())reload();
})();
// HSE: PTW, JSA, JMP (queued records are sent by the Stop Card queue above)
(async()=>{
const url='/api/rig-records/wh?site=1&hse=1',KEY='hseQueue',main=document.querySelector('main');
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;d=await r.json()}catch{return}
const el=(t,p={})=>Object.assign(document.createElement(t),p),box=el('section'),out=el('p');main.prepend(box);
const block=(parent,text)=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';if(text)a.append(el('div',{textContent:text}));parent.append(a);return a};
const put=(p,n)=>{n.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';p.append(n);return n};
const field=(p,hint,type)=>{put(p,el('small',{textContent:hint}));return put(p,el('input',{type:type||'text'}))};
const select=(p,pairs)=>{const s=el('select');s.append(...pairs.map(([v,t])=>new Option(t,v)));return put(p,s)};
const button=(p,text,fn)=>{const b=el('button',{type:'button',textContent:text,onclick:fn});b.style.cssText='padding:9px 12px;margin:4px';p.append(b);return b};
const when=v=>new Date(v).toLocaleString('en-GB',{timeZone:'Africa/Tripoli',dateStyle:'short',timeStyle:'short'});
const iso=i=>i.value?new Date(i.value).toISOString():'';
const stamp=()=>({rig:d.rig,op:crypto.randomUUID(),recorded_at:new Date().toISOString()});
const send=async(body,b)=>{b.disabled=true;try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,...stamp()})}),j=await r.json();out.textContent=r.ok?j.ok:j.error;out.scrollIntoView();if(r.ok)setTimeout(()=>location.reload(),1500);else b.disabled=false}catch{out.textContent='يحتاج إنترنت';b.disabled=false}};
const queue=body=>{try{const q=JSON.parse(localStorage.getItem(KEY))||[];q.push({body:{...body,...stamp()}});localStorage.setItem(KEY,JSON.stringify(q))}catch{out.textContent='تعذر الحفظ على الجهاز';return}out.textContent='حفظت على الجهاز، ترسل عند توفر الشبكة';out.scrollIntoView();dispatchEvent(new Event('online'))};
const TYPE={cold:'Cold',hot:'Hot',confined:'Confined Space',height:'Working at Height',isolation:'Isolation'};
const ST={draft:'Draft',submitted:'Submitted',approved:'Approved',active:'Active',closed:'Closed',cancelled:'Cancelled'};
const RISK={low:'منخفض',medium:'متوسط',high:'عالي'};
const tabs=el('div'),pages={},filters={tbt:[['all','الكل']],ptw:[['open','المفتوحة'],['all','الكل'],...Object.entries(ST)],jsa:[['open','المفتوحة'],['closed','المغلقة'],['all','الكل']],jmp:[['open','مفتوحة'],['closed','وصلت'],['all','الكل']]};
box.append(out,tabs);
const show=k=>{for(const n in pages)pages[n].hidden=n!==k};
const page=(k,title,create,rows,draw)=>{const p=pages[k]=el('div'),list=el('div');box.append(p);button(tabs,title,()=>show(k));
 if(d.rig)create(block(p,'إضافة '+title));
 const f=select(p,filters[k]);p.append(list);
 const render=()=>{list.replaceChildren();const shown=rows.filter(x=>{const done=k==='ptw'?['closed','cancelled'].includes(x.state):!!x.closed;return f.value==='all'||(f.value==='open'?!done:f.value==='closed'&&k!=='ptw'?done:x.state===f.value)});
  if(!shown.length)block(list,'لا توجد سجلات');for(const x of shown)draw(x,list)};f.onchange=render;render()};
const line=(a,t)=>a.append(el('div',{textContent:t}));
page('ptw','PTW',f=>{const type=select(f,Object.entries(TYPE)),place=field(f,'موقع العمل'),desc=field(f,'الوصف'),loto=field(f,'رقم LOTO (اختياري)'),start=field(f,'البداية','datetime-local'),end=field(f,'النهاية','datetime-local');
 button(f,'حفظ مسودة',()=>{if(!place.value.trim()||!desc.value.trim()||!start.value||!end.value){alert('أكمل الموقع والوصف والوقت');return}queue({action:'site-hse-ptw',type:type.value,place:place.value,desc:desc.value,loto:loto.value,start:iso(start),end:iso(end)})})},
 d.ptws,(x,list)=>{const a=block(list,x.rig+' | '+TYPE[x.type]+' | '+ST[x.state]+(x.late?' ⚠ منتهي غير مغلق':'')+' | '+x.place);line(a,x.desc+(x.loto?' | LOTO '+x.loto:''));line(a,when(x.start)+' → '+when(x.end));
  if(x.state==='active'&&['hot','confined'].includes(x.type)&&!x.events.some(e=>e.gas)){const w=el('div',{textContent:'⚠ مفعّل بدون فحص غاز. أوقف العمل وراجع 003'});w.style.cssText='color:#B91C1C;font-weight:bold';a.append(w)}
  for(const e of x.events)line(a,when(e.recorded_at)+' | '+e.by+' | '+ST[{submit:'submitted',approve:'approved',activate:'active',close:'closed',cancel:'cancelled'}[e.e]]+(e.note?' | '+e.note:'')+(e.gas?' | غاز: O2 '+e.gas.o2+'% LEL '+e.gas.lel+'% H2S '+e.gas.h2s+' CO '+e.gas.co+' | فحص '+when(e.gas.at)+' | '+e.gas.tester:''));
  hsePrint(a,'تصريح عمل PTW | '+x.rig,['رقم التصريح: '+x.code,'النوع: '+TYPE[x.type]+' | الحالة: '+ST[x.state],'الموقع: '+x.place,'الوصف: '+x.desc,'LOTO: '+(x.loto||'-'),'الفترة: '+when(x.start)+' → '+when(x.end),...x.events.map(e=>when(e.recorded_at)+' | '+e.by+' | '+({submit:'تقديم',approve:'اعتماد',activate:'تفعيل',close:'إغلاق',cancel:'إلغاء'})[e.e]+(e.note?' | '+e.note:'')+(e.gas?' | غاز: O2 '+e.gas.o2+'% LEL '+e.gas.lel+'% H2S '+e.gas.h2s+' CO '+e.gas.co+' | فحص '+when(e.gas.at)+' | '+e.gas.tester:''))]);
  if(!d.canClose||['closed','cancelled'].includes(x.state))return;const n=field(a,'ملاحظة');
  const step=(label,s)=>{const b=button(a,label,()=>{if(confirm(label+'؟'))send({action:'site-hse-step',ref:x.code,step:s,note:n.value},b)})};
  if(x.state==='draft'&&d.rig)step('تقديم','submit');if(x.state==='submitted'&&d.role==='003')step('اعتماد','approve');if(x.state==='approved'){if(!['hot','confined'].includes(x.type))step('تفعيل','activate');else{const g={o2:field(a,'O2 %','number'),lel:field(a,'LEL %','number'),h2s:field(a,'H2S ppm','number'),co:field(a,'CO ppm','number'),at:field(a,'وقت فحص الغاز','datetime-local'),tester:field(a,'اسم الفاحص')};
   const b=button(a,'تفعيل بعد فحص الغاز',()=>{if(Object.values(g).some(i=>!i.value.trim())){alert('فحص الغاز إلزامي: أكمل كل الحقول');return}if(confirm('تفعيل التصريح؟'))send({action:'site-hse-step',ref:x.code,step:'activate',note:n.value,gas:{...Object.fromEntries(Object.entries(g).map(([k,i])=>[k,i.value])),at:iso(g.at)}},b)})}}if(x.state==='active')step('إغلاق','close');step('إلغاء','cancel')});
page('jsa','JSA',f=>{const title=field(f,'عنوان العمل'),ptw=select(f,[['','بدون تصريح'],...d.ptws.filter(p=>!['closed','cancelled'].includes(p.state)).map(p=>[p.code,TYPE[p.type]+' | '+p.place])]),holder=el('div'),steps=[];f.append(holder);
 const add=()=>{const s=block(holder,'خطوة '+(steps.length+1));steps.push({step:field(s,'خطوة العمل'),hazard:field(s,'الخطر'),control:field(s,'إجراء التحكم'),risk:select(s,[['','الخطر المتبقي'],...Object.entries(RISK)])})};add();button(f,'+ خطوة',add);
 button(f,'حفظ JSA',()=>{if(!title.value.trim()||steps.some(s=>Object.values(s).some(i=>!i.value.trim()))){alert('أكمل العنوان وكل الخطوات');return}queue({action:'site-hse-jsa',title:title.value,ptw:ptw.value,steps:steps.map(s=>Object.fromEntries(Object.entries(s).map(([k,i])=>[k,i.value])))})})},
 d.jsas,(x,list)=>{const a=block(list,x.rig+' | '+x.title+(x.closed?' | مغلق':''));
  hsePrint(a,'تحليل المخاطر JSA | '+x.rig,['العمل: '+x.title,x.ptw?'التصريح: '+x.ptw:'',...x.steps.map((s,i)=>(i+1)+'. '+s.step+' | الخطر: '+s.hazard+' | التحكم: '+s.control+' | المتبقي: '+RISK[s.risk]),x.closed?'مغلق: '+x.closed.by:'مفتوح']);const p=d.ptws.find(p=>p.code===x.ptw);if(p)line(a,'PTW: '+TYPE[p.type]+' | '+p.place);x.steps.forEach((s,i)=>line(a,(i+1)+'. '+s.step+' | الخطر: '+s.hazard+' | التحكم: '+s.control+' | المتبقي: '+RISK[s.risk]));
  if(d.canClose&&!x.closed){const b=button(a,'إغلاق',()=>{if(confirm('إغلاق؟'))send({action:'site-hse-done',ref:x.code},b)})}});
page('jmp','JMP',f=>{const route=field(f,'المسار (من - إلى)'),driver=field(f,'السائق'),vehicle=field(f,'المركبة'),depart=field(f,'وقت المغادرة','datetime-local'),eta=field(f,'الوصول المتوقع ETA','datetime-local');
 button(f,'حفظ الرحلة',()=>{if(!route.value.trim()||!driver.value.trim()||!vehicle.value.trim()||!depart.value||!eta.value){alert('أكمل كل الحقول');return}queue({action:'site-hse-jmp',route:route.value,driver:driver.value,vehicle:vehicle.value,depart:iso(depart),eta:iso(eta)})})},
 d.jmps,(x,list)=>{const a=block(list,x.rig+' | '+x.route+' | '+(x.closed?'وصلت':x.late?'⚠ تجاوزت ETA':'مفتوحة'));line(a,x.driver+' | '+x.vehicle+' | غادرت '+when(x.depart)+' | ETA '+when(x.eta));
  hsePrint(a,'خطة رحلة JMP | '+x.rig,['المسار: '+x.route,'السائق: '+x.driver+' | المركبة: '+x.vehicle,'المغادرة: '+when(x.depart),'ETA: '+when(x.eta),x.closed?'وصلت: '+when(x.closed.recorded_at)+' | '+x.closed.by:'لم يؤكد الوصول']);
  if(x.closed)line(a,'وصلت: '+when(x.closed.recorded_at)+' | '+x.closed.by);else if(d.canClose){const b=button(a,'تأكيد الوصول',()=>{if(confirm('وصلت؟'))send({action:'site-hse-done',ref:x.code},b)})}});
page('tbt','المحاضرات والتمارين',f=>{const type=select(f,['Toolbox Talk','Fire Drill','H2S Drill','BOP Drill','Evacuation'].map(x=>[x,x])),date=field(f,'التاريخ','date'),topic=field(f,'الموضوع / السيناريو'),count=field(f,'عدد الحاضرين','number'),notes=field(f,'ملاحظات / نتائج');
 button(f,'حفظ',()=>{if(!date.value||!topic.value.trim()||!count.value){alert('أكمل التاريخ والموضوع وعدد الحاضرين');return}queue({action:'site-hse-tbt',type:type.value,date:date.value,topic:topic.value,count:count.value,notes:notes.value})})},
 d.tbts,(x,list)=>{const a=block(list,x.rig+' | '+x.date+' | '+x.type+' | '+x.topic);line(a,'الحاضرون: '+x.count+(x.notes?' | '+x.notes:''));line(a,x.by+' | سجل '+when(x.recorded_at)+' | وصل '+when(x.synced_at))});
{const a=block(box,'الأرشيف والطباعة حسب التاريخ'),from=field(a,'من تاريخ','date'),to=field(a,'إلى تاريخ','date'),res=el('div');
 button(a,'عرض',async()=>{res.textContent='جار التحميل';
  try{const r=await fetch(url+'&from='+from.value+'&to='+to.value,{credentials:'same-origin',cache:'no-store'}),j=await r.json();if(!r.ok){res.textContent=j.error;return}res.textContent='';
   const part=(title,list,text)=>['','== '+title+' ('+list.length+') ==',...list.map(text)],shut=x=>x.closed?'مغلق: '+x.closed.note:'مفتوح';
   const lines=['من '+from.value+' إلى '+to.value,
    ...part('Stop Cards',j.stops,x=>x.rig+' | '+when(x.recorded_at)+' | '+x.place+' | '+x.desc+' | إجراء: '+x.fix+' | '+shut(x)),
    ...part('الحوادث',j.incidents,x=>x.rig+' | '+when(x.recorded_at)+' | '+x.cls+' / '+x.sev+' | '+x.place+' | '+x.desc+' | RCA: '+((x.closed&&x.closed.rca)||x.rca||'-')+x.capa.map(c=>' | CAPA: '+c.action+' - '+c.owner+' - '+c.due).join('')+' | '+shut(x)),
    ...part('PTW',j.ptws,x=>x.rig+' | '+TYPE[x.type]+' | '+ST[x.state]+' | '+x.place+' | '+x.desc+' | '+when(x.start)+' → '+when(x.end)+x.events.map(e=>e.gas?' | غاز: O2 '+e.gas.o2+' LEL '+e.gas.lel+' H2S '+e.gas.h2s+' CO '+e.gas.co+' | '+e.gas.tester:'').join('')),
    ...part('JSA',j.jsas,x=>x.rig+' | '+when(x.recorded_at)+' | '+x.title+x.steps.map(s=>'\n   - '+s.step+' | '+s.hazard+' | '+s.control+' | '+RISK[s.risk]).join('')),
    ...part('JMP',j.jmps,x=>x.rig+' | '+x.route+' | '+x.driver+' | '+x.vehicle+' | '+when(x.depart)+' → '+when(x.eta)+' | '+(x.closed?'وصلت':'لم يؤكد الوصول')),
    ...part('Toolbox / Drills',j.tbts,x=>x.rig+' | '+x.date+' | '+x.type+' | '+x.topic+' | حضور '+x.count+(x.notes?' | '+x.notes:''))];
   const view=el('pre',{textContent:lines.join('\n'),dir:'rtl'});view.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.8 sans-serif';
   hsePrint(res,'أرشيف السلامة | '+(d.rig||'كل الحفارات'),lines);res.append(view);
  }catch{res.textContent='تعذر التحميل. يحتاج إنترنت'}})
 a.append(res)}
{const n=d.ptws.filter(x=>x.state==='active'&&['hot','confined'].includes(x.type)&&!x.events.some(e=>e.gas));if(n.length){const a=block(box,'⚠ تصاريح Active بدون فحص غاز: '+n.length+'. تحتاج مراجعة 003: '+n.map(x=>x.rig+' '+x.place).join('، '));a.style.cssText+=';border:2px solid #B91C1C;color:#B91C1C;font-weight:bold';box.prepend(a)}}
show('ptw');
if(d.role==='003')box.prepend(el('a',{href:'/dash',textContent:'لوحة تنبيهات السلامة'}));
})();
