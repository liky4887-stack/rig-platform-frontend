(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?crew=1',main=document.querySelector('main');
const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok){if(r.status!==403)main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
const d=await r.json(),out=el('p');main.append(out);
const css='display:block;width:100%;padding:8px;margin:4px 0';
const card=(text,box=main)=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';a.append(el('div',{textContent:text}));box.append(a);return a};
const field=(box,hint,type)=>{const i=el('input',{placeholder:hint,type:type||'text'});i.style.cssText=css;box.append(i);return i};
const select=(box,pairs)=>{const s=el('select');s.append(...pairs.map(([v,t])=>new Option(t,v)));s.style.cssText=css;box.append(s);return s};
const tab=title=>{const h=el('details'),s=el('summary',{textContent:title});s.style.cssText='font-weight:bold;padding:10px 0';h.append(s);main.append(h);return h};
const button=(box,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;
 try{const x=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body())}),j=await x.json();out.textContent=x.ok?j.ok:j.error;window.scrollTo(0,0);if(x.ok)setTimeout(()=>location.reload(),1200);else if(x.status===409)b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
const go=(href,text)=>{const a=el('a',{href,textContent:text});a.style.cssText='display:inline-block;background:#26384B;color:#fff;border-radius:6px;padding:9px 12px;margin:4px';main.append(a)};
main.prepend(el('b',{textContent:(d.rig?d.rig+' | ':'')+d.who+(d.pob?' | POB '+d.pob:'')}));
if(d.who==='CAMP'){go('/site','طلب إعاشة / تموين');go('/sub','تأكيد استلام الإعاشة')}
const types=Object.entries(d.types);
if(types.length){const t=tab('تسجيل جديد'),type=select(t,types),eq=field(t,'المعدة / الموقع'),text=field(t,'الوصف'),val=field(t,'القراءة / الساعات');
 const boxes=d.send.map(x=>{const l=el('label',{textContent:' '+x}),c=el('input',{type:'checkbox',value:x});l.prepend(c);l.style.marginLeft='12px';t.append(l);return c});
 button(t,'تسجيل',()=>({action:'crew-add',type:type.value,equipment:eq.value,text:text.value,value:val.value,to:boxes.filter(c=>c.checked).map(c=>c.value)}))}
const stockForm=(title,action,list,warranty)=>{if(!list.length)return;const t=tab(title),item=select(t,list),qty=field(t,'الكمية','number'),eq=field(t,'المعدة'),text=field(t,'السبب');let w;
 if(warranty){const l=el('label',{textContent:' مشتبه أنها تحت الضمان'});w=el('input',{type:'checkbox'});l.prepend(w);t.append(l)}
 button(t,title,()=>({action,item:item.value,qty:qty.value,equipment:eq.value,text:text.value,warranty:!!w&&w.checked}))};
stockForm('طلب قطع','crew-order',d.order);stockForm('تسليم رابش','crew-scrap',d.scrap,true);
const rows=(title,list)=>{if(!list.length)return;const t=tab(title+' ('+list.length+')');for(const x of list)card(x,t)};
rows('الطلبات',d.requests.map(x=>x.name+' | '+x.state+' | '+x.text));rows('الطوارئ',d.emergencies);rows('العُهد والمعايرة',d.custody);
main.append(el('h3',{textContent:'السجلات والأعطال'}));if(!d.entries.length)card('لا توجد سجلات');
for(const e of d.entries){const a=card(e.rig+' | '+e.at.slice(0,16)+' | '+e.by+(e.to.length?' ← '+e.to.join('، '):'')+' | '+e.equipment+' | '+e.text+(e.value?' | '+e.value:'')+(e.status==='closed'?' | مغلق':e.type==='campfault'?(e.progress?' | قيد التنفيذ':' | مفتوح'):''));
 for(const l of e.log)a.append(el('small',{textContent:l,style:'display:block'}));
 if(e.start)button(a,'بدء التنفيذ',()=>({action:'crew-start',code:e.code,text:'بدء التنفيذ'}));
 if(e.close){const n=field(a,'ملاحظة');button(a,'إضافة ملاحظة',()=>({action:'crew-note',code:e.code,text:n.value}));button(a,'إغلاق',()=>({action:'crew-close',code:e.code,text:n.value}));
  if(e.refer){const s=select(a,d.send.map(x=>[x,x]));button(a,'إحالة',()=>({action:'crew-refer',code:e.code,target:s.value,text:n.value}))}}}
})();
// Camp: daily meals / occupancy and fault reports
(async()=>{
const url='/api/rig-records/wh?drl=1&crew=1&camp=1',KEY='campQueue';
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;d=await r.json()}catch{return}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/offline-sw.js',{scope:'/crew'}).catch(()=>{});
const el=(t,p={})=>Object.assign(document.createElement(t),p),box=el('section'),out=el('p'),status=el('div');
box.style.cssText='padding:0 12px';document.body.append(box);box.append(status,out);
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return []}},write=q=>localStorage.setItem(KEY,JSON.stringify(q));
const mine=()=>read().filter(x=>x.body.rig===d.rig),drop=op=>write(read().filter(y=>y.body.op!==op));
const post=(body,at)=>fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':at},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
const button=(p,text,fn)=>{const b=el('button',{type:'button',textContent:text,onclick:()=>fn(b)});b.style.cssText='padding:9px 12px;margin:4px';p.append(b);return b};
const paint=()=>{const q=d.rig?mine():[];status.replaceChildren();if(!q.length)return;status.append(el('p',{textContent:'محفوظة على الجهاز ولم ترسل: '+q.length}));
 for(const x of q.filter(x=>x.error)){status.append(el('div',{textContent:(x.body.date||x.body.place||'الأسرّة')+': '+x.error}));button(status,'تجاهل هذا الإدخال (لم يرسل)',()=>{if(confirm('إزالة الإدخال من الجهاز؟')){drop(x.body.op);paint()}})}};
const reload=()=>setTimeout(()=>location.reload(),1500);
let busy=false;
const sync=async()=>{if(busy||!d.rig)return 0;busy=true;let sent=0;
 for(const x of mine()){try{const r=await post(x.body,x.at),j=await r.json();
   if(r.ok){drop(x.body.op);sent++;out.textContent=j.ok}
   else if(r.status===409){write(read().map(y=>y.body.op===x.body.op?{...y,error:j.error}:y));out.textContent=j.error}
   else break}catch{break}}
 busy=false;paint();return sent};
const queue=async body=>{try{write([...read(),{body:{...body,rig:d.rig,op:crypto.randomUUID()},at:new Date().toISOString()}])}catch{out.textContent='تعذر الحفظ على الجهاز';return false}
 paint();out.textContent='حفظت على الجهاز، ترسل عند توفر الشبكة';out.scrollIntoView();if(await sync())reload();return true};
const line=(a,t)=>a.append(el('div',{textContent:t}));
const block=(p,t)=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';if(t)line(a,t);p.append(a);return a};
const tab=t=>{const h=el('details'),s=el('summary',{textContent:t});s.style.cssText='font-weight:bold;padding:10px 0';h.append(s);box.append(h);return h};
const put=(p,hint,n)=>{p.append(el('small',{textContent:hint,style:'display:block'}),n);n.style.cssText='display:block;width:100%;padding:8px';return n};
const field=(p,hint,type)=>put(p,hint,el('input',{type:type||'text'}));
const select=(p,hint,pairs)=>{const s=el('select');s.append(new Option(hint,''),...pairs.map(([v,t])=>new Option(t,v)));return put(p,hint,s)};
const NUM=[['breakfast','فطور'],['lunch','غداء'],['dinner','عشاء'],['night','وجبة ليل'],['residents','المقيمين']];
if(d.rig){
 let t=tab('سجل الوجبات والإشغال');const date=field(t,'التاريخ','date');date.value=d.today;date.max=d.today;
 const nums=NUM.map(([k,n])=>{const i=field(t,n,'number');i.min=0;return [k,i]}),note=field(t,'ملاحظة');
 button(t,'حفظ اليوم',async()=>{if(!date.value||nums.some(([,i])=>i.value==='')){alert('أكمل التاريخ وكل الأعداد (0 لو لا يوجد)');return}
  if(await queue({action:'camp-day',date:date.value,...Object.fromEntries(nums.map(([k,i])=>[k,i.value])),note:note.value}))for(const [,i] of nums)i.value=''});
 t=tab('بلاغ عطل مخيم');
 const cat=select(t,'نوع العطل',[['ac','تكييف'],['power','كهرباء'],['water','مياه'],['plumbing','سباكة'],['kitchen','مطبخ']]),route=select(t,'التوجيه',[['MECH','MECH'],['ELEC','ELEC']]),sev=select(t,'الشدة',[['normal','عادي'],['urgent','عاجل']]),place=field(t,'المكان في المخيم'),text=field(t,'وصف العطل');
 button(t,'إرسال البلاغ',async()=>{if(!cat.value||!route.value||!sev.value||!place.value.trim()||!text.value.trim()){alert('أكمل نوع العطل والتوجيه والشدة والمكان والوصف');return}
  if(await queue({action:'camp-fault',cat:cat.value,route:route.value,severity:sev.value,place:place.value,text:text.value}))for(const i of [cat,route,sev,place,text])i.value=''});
}
for(const x of d.alerts){const a=block(box,'🚨 '+x);a.style.borderColor=a.style.color='#B91C1C'}
if(d.rig){
 let t=tab('فحص نظافة المطبخ والسلامة الغذائية');const date=field(t,'التاريخ','date');date.value=d.today;date.max=d.today;
 const checks=Object.entries(d.checks).map(([k,n])=>[k,select(t,n,[['ok','سليم'],['bad','غير سليم']])]),result=select(t,'النتيجة',Object.entries(d.results)),note=field(t,'ملاحظات (إلزامية لغير المقبول)');
 button(t,'حفظ الفحص',async()=>{if(!date.value||!result.value||checks.some(([,s])=>!s.value)){alert('أكمل التاريخ وكل البنود والنتيجة');return}
  if(await queue({action:'camp-hyg',date:date.value,items:Object.fromEntries(checks.map(([k,s])=>[k,s.value])),result:result.value,note:note.value})){for(const [,s] of checks)s.value='';result.value=note.value=''}});
 t=tab('سجل الغرف والأسرّة');
 const nums=[['beds','الأسرّة المتاحة (بدون الغرف الخارجة عن الخدمة)'],['occupied','الأسرّة المشغولة'],['maint','غرف خارج الخدمة: صيانة'],['cleaning','غرف خارج الخدمة: تنظيف']].map(([k,n])=>{const i=field(t,n,'number');i.min=0;return [k,i]}),why=field(t,'ملاحظة');
 button(t,'حفظ الإشغال',async()=>{if(nums.some(([,i])=>i.value==='')){alert('أكمل كل الأعداد (0 لو لا يوجد)');return}
  if(await queue({action:'camp-beds',...Object.fromEntries(nums.map(([k,i])=>[k,i.value])),note:why.value})){for(const [,i] of nums)i.value='';why.value=''}});
}
const hygText=x=>x.rig+' | '+x.date+' | '+d.results[x.result]+' | '+Object.entries(d.checks).map(([k,n])=>n+': '+(x.items[k]==='ok'?'سليم':'غير سليم')).join('، ')+(x.note?' | '+x.note:'')+' | '+x.by;
const bedText=x=>x.rig+' | '+x.date+' | متاحة '+x.beds+' | مشغولة '+x.occupied+' | شاغرة '+(x.beds-x.occupied)+' | خارج الخدمة: صيانة '+x.maint+'، تنظيف '+x.cleaning+' | '+(x.pob===null?'POB اليوم غير مسجل':'POB اليوم '+x.pob+(x.short?' | عجز '+x.short:' | لا عجز'))+(x.note?' | '+x.note:'');
const hy=tab('فحوصات النظافة ('+d.hyg.length+')');if(!d.hyg.length)block(hy,'لا توجد سجلات');for(const x of d.hyg){const a=block(hy,hygText(x));if(x.result==='fail')a.style.borderColor='#B91C1C'}
if(d.role!=='003'){const oc=tab('الإشغال الحالي ('+d.occupancy.length+')');if(!d.occupancy.length)block(oc,'لا توجد سجلات');for(const x of d.occupancy){const a=block(oc,bedText(x));if(x.short)a.style.borderColor='#B91C1C'}}
button(box,'🖨 طباعة تقرير النظافة والإشغال',()=>{
 const latest=[...new Map([...d.hyg].reverse().map(x=>[x.rig,x])).values()].sort((a,b)=>a.rig.localeCompare(b.rig));
 const lines=['تقرير النظافة والإشغال | '+(d.rig||'كل الحفارات')+' | '+d.today,'','== آخر فحص نظافة لكل حفارة ==',...(latest.length?latest.map(hygText):['لا توجد سجلات']),
  ...(d.role==='003'?[]:['','== الإشغال ==',...(d.occupancy.length?d.occupancy.map(bedText):['لا توجد سجلات'])]),'','الاسم: ................   التوقيع: ................   التاريخ: ................'];
 const page=el('div',{className:'print',dir:'rtl'}),bar=el('p',{className:'noprint'}),css=el('style',{textContent:'@media print{body>*:not(.print),.noprint{display:none!important}}'}),text=el('pre',{textContent:lines.join('\n')}),hidden=[...document.body.children].filter(x=>!x.hidden);
 text.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.9 sans-serif;text-align:right';
 button(bar,'طباعة الآن',()=>window.print());button(bar,'رجوع',()=>{page.remove();for(const x of hidden)x.hidden=false});
 page.append(bar,text,css);for(const x of hidden)x.hidden=true;document.body.append(page);window.scrollTo(0,0)});
const log=tab('سجلات المخيم اليومية ('+d.days.length+')');log.open=true;log.hidden=d.role==='003';if(!d.days.length)block(log,'لا توجد سجلات');
for(const x of d.days){const a=block(log,x.rig+' | '+x.date+(x.voided?' | معكوس: '+x.voided.why:''));
 line(a,NUM.map(([k,n])=>n+' '+x[k]).join(' | ')+(x.note?' | '+x.note:''));
 if(d.rig&&!x.voided){const why=field(a,'سبب العكس (للتصحيح)');button(a,'عكس السجل',async b=>{if(!why.value.trim()){alert('اكتب سبب العكس');return}if(!confirm('عكس سجل '+x.date+'؟'))return;b.disabled=true;
  try{const r=await post({action:'camp-void',ref:x.code,why:why.value,rig:d.rig,op:crypto.randomUUID()},new Date().toISOString()),j=await r.json();out.textContent=r.ok?j.ok:j.error;out.scrollIntoView();if(r.ok){await sync();reload()}else b.disabled=false}catch{out.textContent='العكس يحتاج إنترنت';b.disabled=false}})}}
if(!d.rig&&d.role!=='003'){const f=tab('بلاغات أعطال المخيمات ('+d.faults.length+')');for(const x of d.faults)block(f,x.rig+' | '+x.at.slice(0,10)+' | '+x.to.join('، ')+' | '+x.equipment+' | '+x.text+' | '+(x.status==='closed'?'مغلق':x.progress?'قيد التنفيذ':'مفتوح'))}
paint();addEventListener('online',async()=>{if(await sync())reload()});if(await sync())reload();
})();
// DDR, drilling summary, timesheet
(async()=>{
const url='/api/rig-records/wh?drl=1&crew=1',KEY='drlQueue';
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;d=await r.json()}catch{return}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/offline-sw.js',{scope:'/crew'}).catch(()=>{});
const el=(t,p={})=>Object.assign(document.createElement(t),p),box=el('section'),out=el('p'),status=el('p');
box.style.cssText='padding:0 12px';document.body.append(box);box.append(status,out);
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return []}},write=q=>localStorage.setItem(KEY,JSON.stringify(q));
const mine=()=>read().filter(x=>x.body.rig===d.rig);
const post=(body,at)=>fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':at},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
const paint=()=>{const q=mine();status.textContent=q.length?'محفوظة على الجهاز ولم ترسل: '+q.length+q.filter(x=>x.error).map(x=>' | '+(x.body.name||x.body.date)+': '+x.error).join(''):''};
const reload=()=>setTimeout(()=>location.reload(),1500);
let busy=false;
const sync=async()=>{if(busy||!d.rig)return 0;busy=true;let sent=0;
 for(const x of mine()){try{const r=await post(x.body,x.at),j=await r.json();
   if(r.ok){write(read().filter(y=>y.body.op!==x.body.op));sent++;out.textContent=j.ok}
   else if(r.status===409){write(read().map(y=>y.body.op===x.body.op?{...y,error:j.error}:y));out.textContent=j.error}
   else break}catch{break}}
 busy=false;paint();return sent};
const queue=async body=>{try{write([...read(),{body:{...body,rig:d.rig,op:crypto.randomUUID()},at:new Date().toISOString()}])}catch{out.textContent='تعذر الحفظ على الجهاز';return false}paint();out.textContent='حفظت على الجهاز، ترسل عند توفر الشبكة';out.scrollIntoView();if(await sync())reload();return true};
const send=async(body,b)=>{b.disabled=true;try{const r=await post({...body,rig:d.rig,op:crypto.randomUUID()},new Date().toISOString()),j=await r.json();out.textContent=r.ok?j.ok:j.error;out.scrollIntoView();if(r.ok)reload();else b.disabled=false}catch{out.textContent='يحتاج إنترنت';b.disabled=false}};
const line=(a,t)=>a.append(el('div',{textContent:t}));
const block=(p,t)=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';if(t)line(a,t);p.append(a);return a};
const tab=t=>{const h=el('details'),s=el('summary',{textContent:t});s.style.cssText='font-weight:bold;padding:10px 0';h.append(s);box.append(h);return h};
const put=(p,hint,n)=>{p.append(el('small',{textContent:hint,style:'display:block'}),n);n.style.cssText='display:block;width:100%;padding:8px';return n};
const field=(p,hint,type)=>put(p,hint,el('input',{type:type||'text',step:'any'}));
const select=(p,hint,pairs)=>{const s=el('select');s.append(...pairs.map(([v,t])=>new Option(t,v)));return put(p,hint,s)};
const button=(p,text,fn)=>{const b=el('button',{type:'button',textContent:text,onclick:()=>fn(b)});b.style.cssText='padding:9px 12px;margin:4px';p.append(b)};
const SHIFT=[['day','نهار'],['night','ليل']],ST={draft:'بانتظار الاعتماد',approved:'معتمد',returned:'أعيد للتصحيح',void:'ملغى'},today=new Date(Date.now()+72e5).toISOString().slice(0,10);
const decide=(a,x)=>{for(const h of x.acts)line(a,h.by+' | '+ST[{approve:'approved',return:'returned',void:'void'}[h.act]]+(h.note?' | '+h.note:''));
 if(!d.lead||x.state==='void'||x.state==='returned')return;const n=field(a,'السبب (للإعادة أو الإلغاء)');
 const go=(label,act)=>button(a,label,b=>{if(confirm(label+'؟'))send({action:'drl-act',ref:x.code,act,note:n.value},b)});
 if(x.state==='draft'){go('اعتماد','approve');if(x.kind!=='drl-ts')go('إعادة للتصحيح','return')}if(x.state==='approved'||x.kind==='drl-ts')go('إلغاء','void')};
const MS={active:'نشطة',completed:'مكتملة',cancelled:'ملغاة'},SN={rigdown:'Rig Down',move:'Move',rigup:'Rig Up'},SS={pending:'لم تبدأ',active:'جارية',done:'تمت'};
const filtered=(t,options,rows,match,draw)=>{const f=select(t,'الحالة',[...options,['all','الكل']]),list=el('div');t.append(list);
 const render=()=>{list.replaceChildren();const shown=rows.filter(x=>f.value==='all'||match(x,f.value));if(!shown.length)block(list,'لا توجد سجلات');for(const x of shown)draw(x,list)};f.onchange=render;render()};
const moves=()=>{const t=tab('خطط نقل الحفارة ('+d.moves.filter(m=>m.state==='active').length+' نشطة)');t.open=d.who==='014';
 if(d.lead){const f=block(t,'خطة نقل جديدة'),from=field(f,'من موقع / بئر'),to=field(f,'إلى موقع / بئر'),start=field(f,'تاريخ البدء','date'),target=field(f,'تاريخ الهدف','date'),note=field(f,'ملاحظة');
  button(f,'حفظ الخطة',async()=>{if(!from.value.trim()||!to.value.trim()||!start.value||!target.value){alert('أكمل من وإلى والتاريخين');return}if(await queue({action:'drl-move',date:today,from:from.value,to:to.value,start:start.value,target:target.value,note:note.value}))from.value=to.value=note.value=''})}
 filtered(t,Object.entries(MS),d.moves,(x,v)=>x.state===v,(x,list)=>{const a=block(list,x.rig+' | '+x.from+' → '+x.to+' | '+MS[x.state]+(x.late?' ⚠ تجاوزت الهدف':''));line(a,'البدء '+x.start+' | الهدف '+x.target+(x.note?' | '+x.note:''));
  for(const [k,n] of Object.entries(SN)){const s=x.stages[k];line(a,n+': '+SS[s.status]+(s.at?' | '+s.at.slice(0,16)+' | '+s.by:''))}
  for(const e of x.events)if(e.note)line(a,(SN[e.stage]||'إلغاء')+' | '+e.by+' | '+e.note);
  if(!d.lead||x.state==='cancelled')return;const stage=select(a,'المرحلة',Object.entries(SN)),st=select(a,'الحالة الجديدة',Object.entries(SS)),note=field(a,'ملاحظة / سبب');
  button(a,'تحديث المرحلة',b=>{if(confirm('تحديث؟'))send({action:'drl-stage',ref:x.code,stage:stage.value,status:st.value,note:note.value},b)});
  if(x.state==='active')button(a,'إلغاء الخطة',b=>{if(confirm('إلغاء الخطة؟'))send({action:'drl-stage',ref:x.code,stage:'cancel',note:note.value},b)})})};
if(d.who==='014'){moves();return}
const dr=tab('تقرير الحفر اليومي DDR ('+d.ddrs.length+')');
if(d.who==='DRL'){const f=block(dr,'مسودة جديدة'),date=field(f,'التاريخ','date'),shift=select(f,'الوردية',SHIFT),well=field(f,'البئر'),unit=select(f,'الوحدة',[['m','متر'],['ft','قدم']]),from=field(f,'العمق البدائي','number'),to=field(f,'العمق النهائي','number'),st=field(f,'حالة البئر / العملية'),h={};
 date.value=today;for(const [k,t] of [['drilling','Drilling'],['tripping','Tripping'],['rigdown','Rig-Down'],['npt','NPT']]){h[k]=field(f,'ساعات '+t,'number');h[k].value=0}
 const mw=field(f,'Mud Weight'),vis=field(f,'Viscosity'),notes=field(f,'ملاحظات');
 button(f,'حفظ المسودة',async()=>{if(!date.value||!well.value.trim()||!from.value||!to.value||!st.value.trim()){alert('أكمل التاريخ والبئر والأعماق والحالة');return}
  if(await queue({action:'drl-ddr',date:date.value,shift:shift.value,well:well.value,unit:unit.value,from:from.value,to:to.value,status:st.value,hours:Object.fromEntries(Object.entries(h).map(([k,i])=>[k,i.value])),mw:mw.value,vis:vis.value,notes:notes.value}))st.value=notes.value=''})}
for(const x of d.ddrs){const a=block(dr,x.rig+' | '+x.date+' '+(x.shift==='day'?'نهار':'ليل')+' | '+x.well+' | '+ST[x.state]);line(a,'العمق '+x.from+' → '+x.to+' | التقدم '+Math.round((x.to-x.from)*100)/100+' '+x.unit);
 line(a,'Drilling '+x.hours.drilling+' | Tripping '+x.hours.tripping+' | Rig-Down '+x.hours.rigdown+' | NPT '+x.hours.npt);line(a,x.status+(x.mw?' | MW '+x.mw:'')+(x.vis?' | Vis '+x.vis:'')+(x.notes?' | '+x.notes:''));decide(a,x)}
const sm=tab('ملخص الحفر');for(const s of d.summary)block(sm,s.rig+' | '+s.well+' | تقدم '+s.progress+' '+s.unit+' | آخر عمق '+s.depth+' ('+s.date+') | أيام '+s.days+' | NPT '+s.npt+' س | Rig-Down '+s.rigdown+' س');if(!d.summary.length)block(sm,'لا توجد تقارير معتمدة');
const tm=tab('ساعات العمل Timesheet');
if(d.rig){const f=block(tm,'تسجيل حضور'),date=field(f,'التاريخ','date'),shift=select(f,'الوردية',SHIFT),name=field(f,'الاسم'),job=field(f,'الوظيفة'),base=field(f,'ساعات أساسية','number'),extra=field(f,'إضافي','number');date.value=today;base.value=12;extra.value=0;
 button(f,'تسجيل',async()=>{if(!date.value||!name.value.trim()){alert('أكمل التاريخ والاسم');return}if(await queue({action:'drl-ts',date:date.value,shift:shift.value,name:name.value,job:job.value,base:base.value,extra:extra.value}))name.value=job.value=''})}
button(tm,'تصدير المعتمد CSV (لـ HR)',()=>{const safe=v=>{let s=String(v??'');if(/^[=+@-]/.test(s))s=String.fromCharCode(39)+s;return '"'+s.replaceAll('"','""')+'"'};
 const rows=[['rig','date','shift','name','job','base','overtime','approved_by'],...d.timesheet.filter(x=>x.state==='approved').map(x=>[x.rig,x.date,x.shift,x.name,x.job,x.base,x.extra,x.acts.at(-1).by])];
 const a=el('a',{href:URL.createObjectURL(new Blob([String.fromCharCode(65279)+rows.map(r=>r.map(safe).join(',')).join(String.fromCharCode(10))],{type:'text/csv'})),download:'timesheet-'+(d.rig||'all')+'-'+today+'.csv'});a.click()});
for(const x of d.timesheet){const a=block(tm,x.rig+' | '+x.date+' | '+x.name+(x.job?' ('+x.job+')':'')+' | '+x.base+' + '+x.extra+' س | '+ST[x.state]+' | POB '+(x.pob??'-'));decide(a,x)}
const FINAL={completed:'Completed',pa:'P&A',suspended:'Suspended',next:'Next Move'},PIPE={casing:'Casing',tubing:'Tubing',drillpipe:'Drill Pipe',other:'تقرير ميداني / أخرى'},DOC=Object.entries(ST);
const rl=tab('Release تحرير البئر ('+d.releases.length+')');
if(d.lead){const f=block(rl,'إقرار جديد'),well=field(f,'رقم البئر'),at=field(f,'تاريخ ووقت التحرير','datetime-local'),final=select(f,'الحالة النهائية',Object.entries(FINAL)),sum=field(f,'الملخص'),notes=field(f,'ملاحظات');
 button(f,'رفع الإقرار',async()=>{if(!well.value.trim()||!at.value||!sum.value.trim()){alert('أكمل البئر والوقت والملخص');return}if(await queue({action:'drl-rel',date:today,well:well.value,released:new Date(at.value).toISOString(),final:final.value,summary:sum.value,notes:notes.value}))well.value=sum.value=notes.value=''})}
filtered(rl,DOC,d.releases,(x,v)=>x.state===v,(x,list)=>{const a=block(list,x.rig+' | '+x.well+' | '+FINAL[x.final]+' | '+ST[x.state]);line(a,new Date(x.released).toLocaleString('en-GB',{timeZone:'Africa/Tripoli'})+' | '+x.summary+(x.notes?' | '+x.notes:''));line(a,'رفعه '+x.by);decide(a,x)});
const ml=tab('Mill Sheet ('+d.mills.length+')');
if(d.who==='DRL'){const f=block(ml,'مسودة جديدة'),well=field(f,'رقم البئر'),heat=field(f,'Heat No / الدفعة'),pipe=select(f,'النوع',Object.entries(PIPE)),size=field(f,'المقاس'),grade=field(f,'الدرجة'),weight=field(f,'الوزن'),qty=field(f,'عدد المواسير','number'),len=field(f,'الطول الإجمالي','number'),unit=select(f,'الوحدة',[['m','متر'],['ft','قدم']]),insp=field(f,'ملاحظات الفحص');
 button(f,'حفظ المسودة',async()=>{if(!well.value.trim()||!heat.value.trim()||!size.value.trim()||!grade.value.trim()||!qty.value||!len.value){alert('أكمل الحقول الأساسية');return}if(await queue({action:'drl-mill',date:today,well:well.value,heat:heat.value,pipe:pipe.value,size:size.value,grade:grade.value,weight:weight.value,qty:qty.value,length:len.value,unit:unit.value,inspection:insp.value}))heat.value=qty.value=len.value=insp.value=''})}
filtered(ml,DOC,d.mills,(x,v)=>x.state===v,(x,list)=>{const a=block(list,x.rig+' | '+x.well+' | Heat '+x.heat+' | '+ST[x.state]);line(a,PIPE[x.pipe]+' '+x.size+' | '+x.grade+(x.weight?' | '+x.weight:'')+' | '+x.qty+' ماسورة | '+x.length+' '+x.unit);if(x.inspection)line(a,'الفحص: '+x.inspection);decide(a,x)});
// drl-c: BHA / Bit, Casing / Cementing
const UNIT=[['m','متر'],['ft','قدم']],RES={pass:'ناجح',fail:'راسب'};
const bhaText=x=>[x.rig+' | '+x.date+' | '+x.well+' | '+ST[x.state],'Bit '+x.bit+' | '+x.type+' | '+x.size+(x.bha?' | BHA: '+x.bha:''),'العمق '+x.din+' → '+x.dout+' '+x.unit+' | '+x.hrs+' س | ROP '+x.rop+' | Dull '+x.dull];
const csgText=x=>[x.rig+' | '+x.date+' | '+x.well+' | '+ST[x.state],'Casing '+x.size+' | '+x.weight+' | عمق '+x.depth+' '+x.unit,'أسمنت '+x.volume+' bbl | '+x.density+' ppg | اختبار '+x.pressure+' psi '+RES[x.result]+(x.notes?' | '+x.notes:'')];
const bt=tab('BHA و Bit Record ('+d.bha.length+')');
if(d.who==='DRL'){const f=block(bt,'مسودة جديدة'),date=field(f,'التاريخ','date'),well=field(f,'البئر'),bit=field(f,'رقم البِت'),type=field(f,'النوع'),size=field(f,'المقاس'),bha=field(f,'مكونات BHA (مختصر)'),unit=select(f,'الوحدة',UNIT),din=field(f,'عمق الدخول','number'),dout=field(f,'عمق الخروج','number'),hrs=field(f,'ساعات البِت','number'),dull=field(f,'Dull Grading (IADC)');date.value=today;
 button(f,'حفظ المسودة',async()=>{if([well,bit,type,size,din,dout,hrs,dull].some(i=>!i.value.trim())){alert('أكمل الحقول الأساسية');return}if(await queue({action:'drl-bha',date:date.value,well:well.value,bit:bit.value,type:type.value,size:size.value,bha:bha.value,unit:unit.value,din:din.value,dout:dout.value,hrs:hrs.value,dull:dull.value}))bit.value=din.value=dout.value=hrs.value=dull.value=''})}
filtered(bt,DOC,d.bha,(x,v)=>x.state===v,(x,list)=>{const a=block(list);for(const t of bhaText(x))line(a,t);decide(a,x)});
const cs=tab('Casing و Cementing ('+d.casing.length+')');
if(d.lead){const f=block(cs,'سجل جديد'),date=field(f,'التاريخ','date'),well=field(f,'البئر'),size=field(f,'قطر التغليف'),weight=field(f,'الوزن'),unit=select(f,'وحدة العمق',UNIT),depth=field(f,'Casing Depth','number'),vol=field(f,'حجم الأسمنت bbl','number'),den=field(f,'كثافة الأسمنت ppg','number'),pr=field(f,'ضغط اختبار البطانة psi','number'),res=select(f,'نتيجة الاختبار',[['','اختر'],['pass','ناجح'],['fail','راسب']]),notes=field(f,'ملاحظات');date.value=today;
 button(f,'رفع السجل',async()=>{if([well,size,weight,depth,vol,den,pr,res].some(i=>!i.value.trim())){alert('أكمل الحقول الأساسية');return}if(await queue({action:'drl-csg',date:date.value,well:well.value,size:size.value,weight:weight.value,unit:unit.value,depth:depth.value,volume:vol.value,density:den.value,pressure:pr.value,result:res.value,notes:notes.value}))depth.value=vol.value=den.value=pr.value=res.value=notes.value=''})}
filtered(cs,DOC,d.casing,(x,v)=>x.state===v,(x,list)=>{const a=block(list);for(const t of csgText(x))line(a,t);decide(a,x)});
// dated archive and print
const preview=(title,lines)=>{const page=el('div',{className:'print',dir:'rtl'}),bar=el('p',{className:'noprint'}),css=el('style',{textContent:'@media print{body>*:not(.print),.noprint{display:none!important}}'}),text=el('pre',{textContent:[title,'',...lines,'','TP / NTP: ................   التوقيع: ................   التاريخ: ................'].join('\n')}),hidden=[...document.body.children].filter(x=>!x.hidden);
 text.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.9 sans-serif;text-align:right';
 for(const [label,fn] of [['طباعة الآن',()=>window.print()],['رجوع',()=>{page.remove();for(const x of hidden)x.hidden=false}]]){const n=el('button',{textContent:label,onclick:fn});n.style.cssText='padding:9px 12px;margin:4px';bar.append(n)}
 page.append(bar,text,css);for(const x of hidden)x.hidden=true;document.body.append(page);window.scrollTo(0,0)};
const REP={ddr:['DDR',x=>[x.rig+' | '+x.date+' '+(x.shift==='day'?'نهار':'ليل')+' | '+x.well+' | '+ST[x.state],'العمق '+x.from+' → '+x.to+' '+x.unit+' | Drilling '+x.hours.drilling+' | Tripping '+x.hours.tripping+' | Rig-Down '+x.hours.rigdown+' | NPT '+x.hours.npt,x.status+(x.mw?' | MW '+x.mw:'')+(x.vis?' | Vis '+x.vis:'')+(x.notes?' | '+x.notes:'')]],
 release:['Release',x=>[x.rig+' | '+x.well+' | '+FINAL[x.final]+' | '+ST[x.state],new Date(x.released).toLocaleString('en-GB',{timeZone:'Africa/Tripoli'})+' | '+x.summary+(x.notes?' | '+x.notes:'')]],
 mill:['Mill Sheet',x=>[x.rig+' | '+x.date+' | '+x.well+' | Heat '+x.heat+' | '+ST[x.state],PIPE[x.pipe]+' '+x.size+' | '+x.grade+' | '+x.qty+' ماسورة | '+x.length+' '+x.unit+(x.inspection?' | '+x.inspection:'')]],
 move:['Rig Move Plan',x=>[x.rig+' | '+x.from+' → '+x.to+' | '+MS[x.state],'البدء '+x.start+' | الهدف '+x.target,Object.entries(SN).map(([k,n])=>n+': '+SS[x.stages[k].status]).join(' | ')]],
 bha:['BHA / Bit',bhaText],casing:['Casing / Cementing',csgText]};
const ar=tab('الأرشيف والطباعة حسب التاريخ'),kind=select(ar,'التقرير',[['all','الكل'],...Object.entries(REP).map(([k,v])=>[k,v[0]])]),from=field(ar,'من تاريخ','date'),to=field(ar,'إلى تاريخ','date'),msg=el('div');
button(ar,'عرض وطباعة',async()=>{msg.textContent='جار التحميل';
 try{const r=await fetch(url+'&from='+from.value+'&to='+to.value,{credentials:'same-origin',cache:'no-store'}),j=await r.json();if(!r.ok){msg.textContent=j.error;return}msg.textContent='';
  const lines=['من '+from.value+' إلى '+to.value];for(const [k,[name,text]] of Object.entries(REP)){if(kind.value!=='all'&&kind.value!==k)continue;lines.push('','== '+name+' ('+j[k].length+') ==');for(const x of j[k])lines.push(...text(x),'')}
  preview('تقارير الحفر | '+(d.rig||'كل الحفارات'),lines)}catch{msg.textContent='تعذر التحميل. يحتاج إنترنت'}});ar.append(msg);
moves();
addEventListener('online',async()=>{if(await sync())reload()});paint();if(await sync())reload();
})();
