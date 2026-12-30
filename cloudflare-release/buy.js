(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?buy=1',main=document.querySelector('main');
const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok){main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
const d=await r.json(),role=d.role,wh=role==='013',boss=role==='001'||role==='002',out=el('p');main.append(out);
const card=(text,box=main)=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';a.append(el('div',{textContent:text}));box.append(a);return a};
const input=(box,label,type)=>{const l=el('label',{textContent:label}),i=el('input',{type:type||'text'});l.style.display='block';if(type!=='checkbox')i.style.cssText='display:block;width:100%;padding:8px';l.append(i);box.append(l);return i};
const vals=o=>Object.fromEntries(Object.entries(o).map(([k,i])=>[k,i.type==='checkbox'?i.checked:i.value]));
const button=(box,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;out.textContent='جارٍ الحفظ…';window.scrollTo(0,0);
 const send=async p=>{const x=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':new Date().toISOString()},body:JSON.stringify(p)});return {x,j:await x.json()}};
 try{const p=body();let {x,j}=await send(p);
  if(x.status===409&&String(j.error).startsWith('SURPLUS: ')&&confirm(j.error.slice(9)+' - تتابع الشراء؟'))({x,j}=await send({...p,ack:true}));
  out.textContent=x.ok?j.ok:j.error;if(x.ok)setTimeout(()=>location.reload(),1500);else if(x.status===409)b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
if(wh){const f=card('طلب شراء جديد (PR)'),s=el('select');s.append(...d.items.map(i=>new Option(i.label,i.code)));f.append(s);
 const i={qty:input(f,'الكمية','number'),note:input(f,'السبب'),exceptional:input(f,'طلب استثنائي','checkbox')};button(f,'فتح PR',()=>({action:'pr-new',item:s.value,...vals(i)}));
 for(const t of d.waiting){const a=card('Backorder محول للشراء: '+t.rig+' | '+t.label+' × '+t.qty),n=input(a,'السبب');button(a,'فتح PR للباقي',()=>({action:'pr-new',transfer:t.name,note:n.value}))}}
const pick=(box,label,pairs,value)=>{const l=el('label',{textContent:label}),s=el('select');l.style.display='block';s.style.cssText='display:block;width:100%;padding:8px';s.append(new Option('اختر',''),...pairs.map(([v,t])=>new Option(t,v)));s.value=value||'';l.append(s);box.append(l);return s};
const active=d.suppliers.filter(s=>s.status==='active').map(s=>[s.code,s.name+' | '+d.cats[s.cat]]);
const quotes=(a,p)=>{const open=['approval','open'].includes(p.status),pur=role==='015',list=p.quotes||[];
 for(const q of list){const row=card('عرض '+q.n+': '+q.supplier+' | '+q.price+' | '+q.days+' يوم'+(q.note?' | '+q.note:'')+(q.voided?' | ملغى: '+q.voided.reason:p.award?.n===q.n?' | ✅ الفائز: '+p.award.reason:''),a);
  if(pur&&open&&!q.voided){const n=input(row,'سبب الاختيار أو الإلغاء');button(row,'اختيار',()=>({action:'rfq-award',code:p.code,n:q.n,note:n.value}));button(row,'إلغاء العرض',()=>({action:'rfq-void',code:p.code,n:q.n,note:n.value}))}}
 const w=p.waiver;if(w)a.append(el('div',{textContent:(w.emergency?'🚨 استثناء طوارئ Rig-Down: ':'استثناء RFQ: ')+w.reason+' | '+(w.ok?'معتمد':'ينتظر ('+w.approvals.map(x=>x.by).join('+')+')')}));
 if(!open)return;
 if(boss&&w&&!w.ok){button(a,'اعتماد الاستثناء',()=>({action:'rfq-waive-ok',code:p.code,pass:true}));button(a,'رفض الاستثناء',()=>({action:'rfq-waive-ok',code:p.code,pass:false}))}
 if(!pur)return;
 const h=el('details');h.append(el('summary',{textContent:'عروض الأسعار ('+list.filter(q=>!q.voided).length+'/3)'}));a.append(h);
 if(list.filter(q=>!q.voided).length<3){const s=pick(h,'المورد',active),i={price:input(h,'سعر الوحدة','number'),days:input(h,'مدة التوريد (يوم)','number'),note:input(h,'ملاحظات')};button(h,'تسجيل عرض',()=>({action:'rfq-quote',code:p.code,sid:s.value,...vals(i)}))}
 if(!w?.ok){const i={note:input(h,'سبب الاستثناء'),emergency:input(h,'طوارئ Rig-Down','checkbox')};button(h,'طلب استثناء من 001/002',()=>({action:'rfq-waive',code:p.code,...vals(i)}))}};
if(role==='015'||boss){const h=el('details');h.append(el('summary',{textContent:'سجل الموردين ('+d.suppliers.length+')'}));main.append(h);let code='',s,c,st,i,why;
 if(role==='015'){const f=card('إضافة / تعديل مورد',h);i={name:input(f,'الاسم'),phone:input(f,'الهاتف'),email:input(f,'البريد'),note:input(f,'ملاحظات')};c=pick(f,'التصنيف',Object.entries(d.cats));st=pick(f,'الحالة',[['active','نشط'],['stopped','موقوف']],'active');why=input(f,'سبب التعديل (للمورد المسجل)');
  button(f,'حفظ المورد',()=>({action:'sup-save',code,cat:c.value,status:st.value,reason:why.value,...vals(i)}))}
 for(const x of d.suppliers){const a=card(x.name+' | '+d.cats[x.cat]+' | '+(x.status==='active'?'نشط':'موقوف')+' | '+x.phone+' '+x.email+(x.note?' | '+x.note:''),h);
  if(role==='015'){const b=el('button',{textContent:'تعديل',onclick:()=>{code=x.code;for(const k in i)i[k].value=x[k]||'';c.value=x.cat;st.value=x.status;i.name.scrollIntoView()}});a.append(b)}}}
const AR={approval:'ينتظر 002 و001',open:'عند 015',ordered:'أمر شراء مفتوح',closed:'مغلق',cancelled:'ملغى'};
for(const p of d.rows){const a=card(p.code+' | '+p.label+' × '+p.qty+' | '+AR[p.status]+' | '+p.note+(p.exceptional?' | استثنائي':'')+' | القيمة '+(p.value||'غير معروفة')+(p.approvals.length?' | وافق '+p.approvals:''));
 if(p.po)a.append(el('div',{textContent:'المورد '+p.po.supplier+' | السعر '+p.po.price+' | التسليم '+p.po.date+' | سليم '+p.received+' | معيب معلق '+p.defective+(p.credited?' | إشعار دائن '+p.credited:'')}));
 if(p.forced)a.append(el('div',{textContent:'مقفل: '+p.forced}));
 if(p.status==='ordered'&&p.closeReq){a.append(el('div',{textContent:'طلب إقفال: '+p.closeReq.reason}));if(boss){button(a,'موافقة على الإقفال',()=>({action:'pr-close-ok',code:p.code,pass:true}));button(a,'رفض الإقفال',()=>({action:'pr-close-ok',code:p.code,pass:false}))}}
 if(role==='015'&&p.status==='ordered'&&!p.closeReq){const n=input(a,'سبب الإقفال');button(a,'طلب إقفال المتبقي',()=>({action:'pr-close',code:p.code,note:n.value}))}
 if(boss&&p.status==='approval')button(a,'اعتماد',()=>({action:'pr-approve',code:p.code}));
 if((boss||wh)&&['approval','open'].includes(p.status)){const n=input(a,'سبب الإلغاء');button(a,'إلغاء',()=>({action:'pr-cancel',code:p.code,note:n.value}))}
 quotes(a,p);
 if(role==='015'&&p.status==='open'){const win=(p.quotes||[]).find(q=>q.n===p.award?.n&&!q.voided),s=pick(a,'المورد (من السجل)',active,win?.sid),i={price:input(a,'سعر الوحدة','number'),date:input(a,'تاريخ التسليم','date')};if(win)i.price.value=win.price;button(a,'إصدار PO',()=>({action:'pr-po',code:p.code,sid:s.value,...vals(i)}))}
 if(wh&&p.status==='ordered'){const it=d.items.find(x=>x.code===p.item)||{},i={good:input(a,'الكمية السليمة','number'),defect:input(a,'الكمية المعيبة','number'),note:input(a,'وصف العيب'),bin:input(a,'Bin'),qi:input(a,'يحتاج فحص QI','checkbox')};
  if(it.batch){i.batch=input(a,'رقم الدفعة');i.exp=input(a,'تاريخ الصلاحية','date')}if(it.serial)i.serials=input(a,'الأرقام التسلسلية (بفاصلة)');
  button(a,'استلام GRN',()=>({action:'pr-grn',code:p.code,...vals(i)}))}}
for(const q of d.qi){const a=card('فحص QI: '+q.label+' × '+q.qty+' | '+q.ref);if(!wh){const n=input(a,'ملاحظة / سبب الرفض');for(const [t,pass] of [['مقبول',true],['مرفوض إلى W',false]])button(a,t,()=>({action:'pr-qi',move:q.name,pass,note:n.value}))}}
for(const m of d.undo){const a=card('استلام: '+m.label),n=input(a,'سبب العكس');button(a,'قيد عكسي للاستلام',()=>({action:'pr-undo',move:m.name,note:n.value}))}
})();
