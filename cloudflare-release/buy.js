(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?buy=1',main=document.querySelector('main');
const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok){main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
const d=await r.json(),role=d.role,wh=role==='013',boss=role==='001'||role==='002',out=el('p');main.append(out);
const card=(text,box=main)=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';a.append(el('div',{textContent:text}));box.append(a);return a};
const input=(box,label,type)=>{const l=el('label',{textContent:label}),i=el('input',{type:type||'text'});l.style.display='block';if(type!=='checkbox')i.style.cssText='display:block;width:100%;padding:8px';l.append(i);box.append(l);return i};
const vals=o=>Object.fromEntries(Object.entries(o).map(([k,i])=>[k,i.type==='checkbox'?i.checked:i.value]));
const button=(box,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;out.textContent='جارٍ الحفظ…';window.scrollTo(0,0);
 const send=async p=>{const x=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});return {x,j:await x.json()}};
 try{const p=body();let {x,j}=await send(p);
  if(x.status===409&&String(j.error).startsWith('SURPLUS: ')&&confirm(j.error.slice(9)+' - تتابع الشراء؟'))({x,j}=await send({...p,ack:true}));
  out.textContent=x.ok?j.ok:j.error;if(x.ok)setTimeout(()=>location.reload(),1500);else if(x.status===409)b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
if(wh){const f=card('طلب شراء جديد (PR)'),s=el('select');s.append(...d.items.map(i=>new Option(i.label,i.code)));f.append(s);
 const i={qty:input(f,'الكمية','number'),note:input(f,'السبب'),exceptional:input(f,'طلب استثنائي','checkbox')};button(f,'فتح PR',()=>({action:'pr-new',item:s.value,...vals(i)}));
 for(const t of d.waiting){const a=card('Backorder محول للشراء: '+t.rig+' | '+t.label+' × '+t.qty),n=input(a,'السبب');button(a,'فتح PR للباقي',()=>({action:'pr-new',transfer:t.name,note:n.value}))}}
const AR={approval:'ينتظر 002 و001',open:'عند 015',ordered:'أمر شراء مفتوح',closed:'مغلق',cancelled:'ملغى'};
for(const p of d.rows){const a=card(p.code+' | '+p.label+' × '+p.qty+' | '+AR[p.status]+' | '+p.note+(p.exceptional?' | استثنائي':'')+' | القيمة '+(p.value||'غير معروفة')+(p.approvals.length?' | وافق '+p.approvals:''));
 if(p.po)a.append(el('div',{textContent:'المورد '+p.po.supplier+' | السعر '+p.po.price+' | التسليم '+p.po.date+' | سليم '+p.received+' | معيب معلق '+p.defective+(p.credited?' | إشعار دائن '+p.credited:'')}));
 if(p.forced)a.append(el('div',{textContent:'مقفل: '+p.forced}));
 if(p.status==='ordered'&&p.closeReq){a.append(el('div',{textContent:'طلب إقفال: '+p.closeReq.reason}));if(boss){button(a,'موافقة على الإقفال',()=>({action:'pr-close-ok',code:p.code,pass:true}));button(a,'رفض الإقفال',()=>({action:'pr-close-ok',code:p.code,pass:false}))}}
 if(role==='015'&&p.status==='ordered'&&!p.closeReq){const n=input(a,'سبب الإقفال');button(a,'طلب إقفال المتبقي',()=>({action:'pr-close',code:p.code,note:n.value}))}
 if(boss&&p.status==='approval')button(a,'اعتماد',()=>({action:'pr-approve',code:p.code}));
 if((boss||wh)&&['approval','open'].includes(p.status)){const n=input(a,'سبب الإلغاء');button(a,'إلغاء',()=>({action:'pr-cancel',code:p.code,note:n.value}))}
 if(role==='015'&&p.status==='open'){const i={supplier:input(a,'المورد'),price:input(a,'سعر الوحدة','number'),date:input(a,'تاريخ التسليم','date')};button(a,'إصدار PO',()=>({action:'pr-po',code:p.code,...vals(i)}))}
 if(wh&&p.status==='ordered'){const it=d.items.find(x=>x.code===p.item)||{},i={good:input(a,'الكمية السليمة','number'),defect:input(a,'الكمية المعيبة','number'),note:input(a,'وصف العيب'),bin:input(a,'Bin'),qi:input(a,'يحتاج فحص QI','checkbox')};
  if(it.batch){i.batch=input(a,'رقم الدفعة');i.exp=input(a,'تاريخ الصلاحية','date')}if(it.serial)i.serials=input(a,'الأرقام التسلسلية (بفاصلة)');
  button(a,'استلام GRN',()=>({action:'pr-grn',code:p.code,...vals(i)}))}}
for(const q of d.qi){const a=card('فحص QI: '+q.label+' × '+q.qty+' | '+q.ref);if(!wh){const n=input(a,'ملاحظة / سبب الرفض');for(const [t,pass] of [['مقبول',true],['مرفوض إلى W',false]])button(a,t,()=>({action:'pr-qi',move:q.name,pass,note:n.value}))}}
for(const m of d.undo){const a=card('استلام: '+m.label),n=input(a,'سبب العكس');button(a,'قيد عكسي للاستلام',()=>({action:'pr-undo',move:m.name,note:n.value}))}
})();
