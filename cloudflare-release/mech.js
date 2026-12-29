(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?mech=1',main=document.querySelector('main');
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw r.status;d=await r.json()}catch(e){if(e!==403)main.textContent=e===401||e===403?'لا توجد صلاحية أو انتهت الجلسة':'تعذر الاتصال بالنظام. حدث الصفحة';return}
const out=el('p');out.style.fontWeight='bold';main.append(el('b',{textContent:(d.rig||'كل الحفارات')+' | '+d.role}),out);
const css='display:block;width:100%;padding:8px;margin:4px 0';
const add=(box,node)=>{node.style.cssText=css;box.append(node);return node};
const field=(box,hint,type)=>add(box,el('input',{placeholder:hint,type:type||'text'}));
const select=(box,pairs)=>{const s=el('select');s.append(...pairs.map(([v,t])=>new Option(t,v)));return add(box,s)};
const card=(text,box=main)=>{const a=el('article',{textContent:text});a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';box.append(a);return a};
const tab=t=>{const h=el('details');h.append(el('summary',{textContent:t}));main.append(h);return h};
const button=(box,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;
 try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body())}),j=await r.json();out.textContent=r.ok?j.ok:j.error;window.scrollTo(0,0);if(r.ok)setTimeout(()=>location.reload(),1000);else b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
if(d.role==='MECH'){
 let t=tab('قراءة ساعات التشغيل');const e1=field(t,'المعدة'),v=field(t,'قراءة العداد','number'),n1=field(t,'السبب (إذا أقل من السابقة)');
 button(t,'تسجيل القراءة',()=>({action:'mech-hours',equipment:e1.value,value:v.value,note:n1.value}));
 t=tab('الفحص اليومي');const e2=field(t,'المعدة'),picks=Object.entries(d.checks).map(([k,name])=>[k,select(t,[['',name+': اختر'],['ok',name+': سليم'],['bad',name+': غير سليم']])]),n2=field(t,'ملاحظة');
 button(t,'تسجيل الفحص',()=>({action:'mech-check',equipment:e2.value,note:n2.value,...Object.fromEntries(picks.map(([k,s])=>[k,s.value]))}));
 t=tab('أمر شغل جديد');const e3=field(t,'المعدة'),type=select(t,[['CM','CM إصلاح'],['PM','PM وقائي']]),n3=field(t,'وصف العمل'),hz=select(t,[['yes','عمل خطر (يلزم PTW + LOTO)'],['no','غير خطر']]);
 button(t,'فتح أمر الشغل',()=>({action:'mech-wo',equipment:e3.value,type:type.value,note:n3.value,hazard:hz.value==='yes'}));
}
const rows=(title,list)=>{if(!list.length)return;const t=tab(title+' ('+list.length+')');for(const x of list)card(x,t)};
rows('آخر قراءات الساعات',d.hours.map(h=>h.rig+' | '+h.eq+' | '+h.value+' | '+h.at.slice(0,10)+(h.note?' | '+h.note:'')));
rows('فحوصات اليوم',d.today.map(c=>c.rig+' | '+c.eq+' | '+Object.entries(c.result).map(([k,v])=>d.checks[k]+': '+(v==='ok'?'سليم':'غير سليم')).join('، ')+(c.note?' | '+c.note:'')));
const NAME={open:'مفتوح',working:'قيد العمل',waiting:'بانتظار قطعة',closed:'مغلق',cancelled:'ملغى'};
main.append(el('h3',{textContent:'أوامر الشغل'}));if(!d.wos.length)card('لا توجد أوامر');
for(const w of d.wos){const a=card(w.rig+' | '+w.eq+' | '+w.type+' | '+w.text+' | '+NAME[w.state]+' | إصلاح '+w.mttr+' د | انتظار '+w.waiting+' د'+(w.hazard?' | '+(w.ptw?'PTW '+w.ptw.no:w.loto?'بانتظار HES':'يلزم تصريح'):'')+(w.loto?' | العزل: '+w.loto:''));
 if(d.role==='VIEW'||['closed','cancelled'].includes(w.state))continue;
 const n=field(a,d.role==='HES'?'رقم التصريح PTW':'ملاحظة / نقاط العزل / القطعة'),act=(text,action)=>button(a,text,()=>({action,code:w.code,note:n.value,ptw:n.value}));
 if(d.role==='HES'){if(w.loto&&!w.ptw)act('تأكيد PTW والعزل','mech-permit');else n.remove();continue}
 if(w.state==='working'){act('إيقاف مؤقت: بانتظار قطعة','mech-wait');act('إغلاق','mech-close')}
 else{if(w.hazard&&!w.ptw)act('طلب تصريح من HES','mech-loto');else act(w.state==='waiting'?'استئناف العمل':'بدء العمل','mech-start');if(w.state==='open')act('إلغاء','mech-cancel')}}
})();
