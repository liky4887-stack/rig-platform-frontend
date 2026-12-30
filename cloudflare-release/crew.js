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
for(const e of d.entries){const a=card(e.rig+' | '+e.at.slice(0,16)+' | '+e.by+(e.to.length?' ← '+e.to.join('، '):'')+' | '+e.equipment+' | '+e.text+(e.value?' | '+e.value:'')+(e.status==='closed'?' | مغلق':''));
 for(const l of e.log)a.append(el('small',{textContent:l,style:'display:block'}));
 if(e.close){const n=field(a,'ملاحظة');button(a,'إضافة ملاحظة',()=>({action:'crew-note',code:e.code,text:n.value}));button(a,'إغلاق',()=>({action:'crew-close',code:e.code,text:n.value}));
  if(e.refer){const s=select(a,d.send.map(x=>[x,x]));button(a,'إحالة',()=>({action:'crew-refer',code:e.code,target:s.value,text:n.value}))}}}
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
 if(x.state==='draft'){go('اعتماد','approve');if(x.kind==='drl-ddr')go('إعادة للتصحيح','return')}if(x.state==='approved'||x.kind==='drl-ts')go('إلغاء','void')};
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
addEventListener('online',async()=>{if(await sync())reload()});paint();if(await sync())reload();
})();
