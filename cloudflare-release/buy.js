(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?buy=1',main=document.querySelector('main');
const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok){main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
const d=await r.json(),role=d.role,wh=role==='013',boss=role==='001'||role==='002',out=el('p');main.append(out);
const card=(text,box=main)=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';a.append(el('div',{textContent:text}));box.append(a);return a};
const input=(box,label,type)=>{const l=el('label',{textContent:label}),i=el('input',{type:type||'text'});l.style.display='block';if(type!=='checkbox')i.style.cssText='display:block;width:100%;padding:8px';l.append(i);box.append(l);return i};
const vals=o=>Object.fromEntries(Object.entries(o).map(([k,i])=>[k,i.type==='checkbox'?i.checked:i.value]));
const button=(box,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;out.textContent='جارٍ الحفظ…';window.scrollTo(0,0);
 const send=async p=>{const x=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':new Date().toISOString()},body:JSON.stringify(p)});return {x,j:await x.json()}};
 let p;try{p=body()}catch{b.disabled=false;out.textContent='';return}
 try{let {x,j}=await send(p);
  if(x.status===409&&String(j.error).startsWith('SURPLUS: ')&&confirm(j.error.slice(9)+' - تتابع الشراء؟'))({x,j}=await send({...p,ack:true}));
  out.textContent=x.ok?j.ok:j.error;if(x.ok)setTimeout(()=>location.reload(),1500);else if(x.status===409)b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
if(wh){const f=card('طلب شراء جديد (PR)'),s=el('select');s.append(...d.items.map(i=>new Option(i.label,i.code)));f.append(s);
 const i={qty:input(f,'الكمية','number'),note:input(f,'السبب'),exceptional:input(f,'طلب استثنائي','checkbox')};button(f,'فتح PR',()=>({action:'pr-new',item:s.value,...vals(i)}));
 for(const t of d.waiting){const a=card('Backorder محول للشراء: '+t.rig+' | '+t.label+' × '+t.qty),n=input(a,'السبب');button(a,'فتح PR للباقي',()=>({action:'pr-new',transfer:t.name,note:n.value}))}}
const pick=(box,label,pairs,value)=>{const l=el('label',{textContent:label}),s=el('select');l.style.display='block';s.style.cssText='display:block;width:100%;padding:8px';s.append(new Option('اختر',''),...pairs.map(([v,t])=>new Option(t,v)));s.value=value||'';l.append(s);box.append(l);return s};
const active=d.suppliers.filter(s=>s.status==='active').map(s=>[s.code,s.name+' | '+d.cats[s.cat]]);
const quotes=(a,p)=>{const open=['approval','open'].includes(p.status),pur=role==='015',list=p.quotes||[];
 for(const q of list){const row=card('عرض '+q.n+': '+q.supplier+' | '+q.price+' LYD | '+q.days+' يوم'+(q.note?' | '+q.note:'')+(q.voided?' | ملغى: '+q.voided.reason:p.award?.n===q.n?' | ✅ الفائز: '+p.award.reason:''),a);
  if(pur&&open&&!q.voided){const n=input(row,'سبب الاختيار أو الإلغاء');button(row,'اختيار',()=>({action:'rfq-award',code:p.code,n:q.n,note:n.value}));button(row,'إلغاء العرض',()=>({action:'rfq-void',code:p.code,n:q.n,note:n.value}))}}
 const w=p.waiver;if(w)a.append(el('div',{textContent:(w.emergency?'🚨 استثناء طوارئ Rig-Down: ':'استثناء RFQ: ')+w.reason+' | '+(w.ok?'معتمد':'ينتظر ('+w.approvals.map(x=>x.by).join('+')+')')}));
 if(!open)return;
 if(boss&&w&&!w.ok){button(a,'اعتماد الاستثناء',()=>({action:'rfq-waive-ok',code:p.code,pass:true}));button(a,'رفض الاستثناء',()=>({action:'rfq-waive-ok',code:p.code,pass:false}))}
 if(!pur)return;
 const h=el('details');h.append(el('summary',{textContent:'عروض الأسعار ('+list.filter(q=>!q.voided).length+'/3)'}));a.append(h);
 if(list.filter(q=>!q.voided).length<3){const s=pick(h,'المورد',active),i={price:input(h,'سعر الوحدة (LYD)','number'),days:input(h,'مدة التوريد (يوم)','number'),note:input(h,'ملاحظات')};button(h,'تسجيل عرض',()=>({action:'rfq-quote',code:p.code,sid:s.value,...vals(i)}))}
 if(!w?.ok){const i={note:input(h,'سبب الاستثناء'),emergency:input(h,'طوارئ Rig-Down','checkbox')};button(h,'طلب استثناء من 001/002',()=>({action:'rfq-waive',code:p.code,...vals(i)}))}};
if(role==='015'||boss){const h=el('details');h.append(el('summary',{textContent:'سجل الموردين ('+d.suppliers.length+')'}));main.append(h);let code='',s,c,st,i,why;
 if(role==='015'){const f=card('إضافة / تعديل مورد',h);i={name:input(f,'الاسم'),phone:input(f,'الهاتف'),email:input(f,'البريد'),note:input(f,'ملاحظات')};c=pick(f,'التصنيف',Object.entries(d.cats));st=pick(f,'الحالة',[['active','نشط'],['stopped','موقوف']],'active');why=input(f,'سبب التعديل (للمورد المسجل)');
  button(f,'حفظ المورد',()=>({action:'sup-save',code,cat:c.value,status:st.value,reason:why.value,...vals(i)}))}
 for(const x of d.suppliers){const a=card(x.name+' | '+d.cats[x.cat]+' | '+(x.status==='active'?'نشط':'موقوف')+' | '+x.phone+' '+x.email+(x.note?' | '+x.note:''),h);
  const g=x.rating,pc=v=>v===null?'—':v+'%';a.append(el('div',{textContent:g?'التقييم: الالتزام بالموعد '+pc(g.onTime)+' | قبول الجودة '+pc(g.qi)+' | أوامر مكتملة '+g.done:'التقييم: لا توجد أوامر'}));
  if(role==='015'){const b=el('button',{textContent:'تعديل',onclick:()=>{code=x.code;for(const k in i)i[k].value=x[k]||'';c.value=x.cat;st.value=x.status;i.name.scrollIntoView()}});a.append(b)}}}
const TERMS={cash:'كاش',net30:'آجل 30',net60:'آجل 60',transfer:'تحويل'};
if(wh||role==='015'){const h=el('details');h.append(el('summary',{textContent:'اقتراحات حد الطلب ('+d.suggest.length+')'}));main.append(h);
 for(const x of d.suggest){const a=card(x.label+' | الرصيد '+x.qty+' | حد الطلب '+x.point+(x.qiQty?' | قيد الفحص '+x.qiQty:''),h),n=input(a,'الكمية','number');n.value=x.need;button(a,'إنشاء مسودة PR',()=>({action:'pr-draft',item:x.code,qty:n.value}))}}
if(d.overdue.length){const a=card('⚠ أوامر شراء متأخرة التوريد: '+d.overdue.length);a.style.borderColor='#B91C1C';for(const o of d.overdue)a.append(el('div',{textContent:o.no+' | '+o.supplier+' | '+o.item+' | الباقي '+o.rest+' | كان '+o.date+' (متأخر '+o.days+' يوم)'}))}
const AR={draft:'مسودة (تنتظر 013)',approval:'ينتظر 002 و001',open:'عند 015',ordered:'أمر شراء مفتوح',closed:'مغلق',cancelled:'ملغى'};
for(const p of d.rows){const a=card(p.code+' | '+p.label+' × '+p.qty+' | '+AR[p.status]+' | '+p.note+(p.exceptional?' | استثنائي':'')+' | القيمة '+(p.value?p.value+' LYD':'غير معروفة')+(p.approvals.length?' | وافق '+p.approvals:''));
 if(p.po)a.append(el('div',{textContent:(p.po.no?p.po.no+' | نسخة '+(p.po.v||1)+' | ':'')+(TERMS[p.po.terms]||'شروط غير محددة')+' | المورد '+p.po.supplier+' | السعر '+p.po.price+' LYD | التسليم '+p.po.date+' | سليم '+p.received+' | معيب معلق '+p.defective+(p.credited?' | إشعار دائن '+p.credited:'')}));
 if(p.forced)a.append(el('div',{textContent:'مقفل: '+p.forced}));
 if(p.status==='ordered'&&p.closeReq){a.append(el('div',{textContent:'طلب إقفال: '+p.closeReq.reason}));if(boss){button(a,'موافقة على الإقفال',()=>({action:'pr-close-ok',code:p.code,pass:true}));button(a,'رفض الإقفال',()=>({action:'pr-close-ok',code:p.code,pass:false}))}}
 if(role==='015'&&p.status==='ordered'&&!p.closeReq){const n=input(a,'سبب الإقفال');button(a,'طلب إقفال المتبقي',()=>({action:'pr-close',code:p.code,note:n.value}))}
 if(boss&&p.status==='approval')button(a,'اعتماد',()=>({action:'pr-approve',code:p.code}));
 if(p.versions?.length){const h=el('details');h.append(el('summary',{textContent:'نسخ أمر الشراء السابقة ('+p.versions.length+')'}));for(const v of p.versions)h.append(el('div',{textContent:'نسخة '+v.v+' | '+v.qty+' × '+v.price+' LYD | '+v.date+' | '+(TERMS[v.terms]||'-')+' | '+v.by+' | '+v.reason}));a.append(h)}
 if(p.pendingAmend){a.append(el('div',{textContent:'⚠ تعديل ينتظر اعتماد 001 و002'}));if(boss){const n=input(a,'سبب رفض التعديل');button(a,'رفض التعديل',()=>({action:'po-amend-reject',code:p.code,note:n.value}))}}
 if(role==='015'&&p.status==='ordered'&&!p.closeReq&&!p.pendingAmend){const h=el('details');h.append(el('summary',{textContent:'تعديل أمر الشراء'}));a.append(h);const i={qty:input(h,'الكمية','number'),price:input(h,'سعر الوحدة (LYD)','number'),date:input(h,'تاريخ التسليم','date')},t=pick(h,'شروط الدفع',Object.entries(TERMS),p.po.terms),why=input(h,'سبب التعديل');i.qty.value=p.qty;i.price.value=p.po.price;i.date.value=p.po.date;
  button(h,'حفظ التعديل',()=>({action:'po-amend',code:p.code,terms:t.value,note:why.value,...vals(i)}))}
 if(wh&&p.status==='draft'){const n=input(a,'الكمية','number');n.value=p.qty;button(a,'إرسال المسودة',()=>({action:'pr-submit',code:p.code,qty:n.value}))}
 if((boss||wh)&&!p.pendingAmend&&['draft','approval','open'].includes(p.status)){const n=input(a,'سبب الإلغاء');button(a,'إلغاء',()=>({action:'pr-cancel',code:p.code,note:n.value}))}
 quotes(a,p);
 if(role==='015'&&p.status==='open'){const win=(p.quotes||[]).find(q=>q.n===p.award?.n&&!q.voided),s=pick(a,'المورد (من السجل)',active,win?.sid),i={price:input(a,'سعر الوحدة (LYD)','number'),date:input(a,'تاريخ التسليم','date')},t=pick(a,'شروط الدفع',Object.entries(TERMS));if(win)i.price.value=win.price;button(a,'إصدار PO',()=>{if(!t.value){alert('اختر شروط الدفع');throw 0}return {action:'pr-po',code:p.code,sid:s.value,terms:t.value,...vals(i)}})}
 if(wh&&p.status==='ordered'){const it=d.items.find(x=>x.code===p.item)||{},i={good:input(a,'الكمية السليمة','number'),defect:input(a,'الكمية المعيبة','number'),note:input(a,'وصف العيب'),bin:input(a,'Bin'),qi:input(a,'يحتاج فحص QI','checkbox')};
  if(it.batch){i.batch=input(a,'رقم الدفعة');i.exp=input(a,'تاريخ الصلاحية','date')}if(it.serial)i.serials=input(a,'الأرقام التسلسلية (بفاصلة)');
  button(a,'استلام GRN',()=>({action:'pr-grn',code:p.code,...vals(i)}))}}
if(wh||boss||role==='015'){
 const style=el('style',{textContent:'#archive table{width:100%;border-collapse:collapse}#archive th,#archive td{border:1px solid #888;padding:4px;text-align:right}@media print{header,main>*:not(#archive),#archive .noprint,#archive summary{display:none!important}main{margin:0!important;padding:0!important}}'});document.head.append(style);
 const h=el('details',{id:'archive'});h.append(el('summary',{textContent:'أرشيف وطباعة PR / PO / GRN'}));main.append(h);const bar=el('div',{className:'noprint'}),view=el('div');h.append(bar,view);
 const kind=pick(bar,'النوع',[['PR','طلبات الشراء'],['PO','أوامر الشراء'],['GRN','الاستلام']],'PR'),from=input(bar,'من تاريخ','date'),to=input(bar,'إلى تاريخ','date');
 const day=v=>v?new Date(Date.parse(v)+72e5).toISOString().slice(0,10):'';
 const rows=()=>{if(kind.value==='PR')return [['رقم PR','التاريخ','الصنف','الكمية','القيمة (LYD)','الحالة'],d.rows.map(p=>[p.code,day(new Date(Number(p.code.slice(3))).toISOString()),p.label,p.qty,p.value||'-',AR[p.status]])];
  if(kind.value==='PO')return [['رقم PO','التاريخ','المورد','الصنف','الكمية','السعر (LYD)','الدفع','التسليم','الحالة'],d.rows.filter(p=>p.po).map(p=>[p.po.no||p.code,day(p.po.recorded_at),p.po.supplier,p.label,p.qty,p.po.price,TERMS[p.po.terms]||'-',p.po.date,AR[p.status]])];
  return [['PO / PR','التاريخ','المورد','الصنف','سليم','معيب','المستلم'],d.rows.flatMap(p=>(p.log||[]).map(l=>l.match(/^(\S+) (\S+) GRN سليم (\d+(?:\.\d+)?) معيب (\d+(?:\.\d+)?)$/)).filter(Boolean).map(m=>[p.po?.no||p.code,day(m[1]),p.po?.supplier||'-',p.label,m[3],m[4],m[2]]))]};
 const draw=()=>{const [cols,all]=rows(),shown=all.filter(r=>(!from.value||r[1]>=from.value)&&(!to.value||r[1]<=to.value)),tb=el('table');
  for(const [n,row] of [cols,...shown].entries()){const tr=el('tr');tr.append(...row.map(c=>el(n?'td':'th',{textContent:c})));tb.append(tr)}
  view.replaceChildren(el('h3',{textContent:'فياض برقن | أرشيف '+kind.value+(from.value?' من '+from.value:'')+(to.value?' إلى '+to.value:'')+' | '+shown.length+' سجل'}),tb)};
 for(const n of [kind,from,to])n.onchange=draw;draw();
 bar.append(el('button',{type:'button',textContent:'طباعة / PDF',onclick:()=>{h.open=true;window.print()}}))}
if(boss||role==='015'){
 const h=el('details');h.append(el('summary',{textContent:'تقرير الإنفاق الشهري (LYD)'}));main.append(h);const bar=el('div'),view=el('div');h.append(bar,view);
 const rep=el('div',{id:'spendrep'});document.body.append(rep);
 document.head.append(el('style',{textContent:'#spendrep{display:none}#spendrep table,#spendview table{width:100%;border-collapse:collapse;margin-bottom:10px}#spendrep th,#spendrep td,#spendview th,#spendview td{border:1px solid #888;padding:4px;text-align:right}@media print{body.pspend>*:not(#spendrep){display:none!important}body.pspend #spendrep{display:block!important;direction:rtl;color:#000;background:#fff}#spendrep tr{break-inside:avoid}}'}));view.id='spendview';
 const month=input(bar,'الشهر (فارغ = الكل)','month');let rows=null;
 const money=v=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const build=()=>{const shown=rows.filter(r=>!month.value||r.month===month.value),parts=[el('h3',{textContent:'تقرير الإنفاق (LYD) | '+(month.value||'كل الأشهر')})];
  for(const [key,title] of [['month','الشهر'],['supplier','المورد'],['cat','الفئة']]){const m=new Map();for(const r of shown){const t=m.get(r[key])||[0,0];t[0]+=r.committed;t[1]+=r.received;m.set(r[key],t)}
   const total=shown.reduce((t,r)=>[t[0]+r.committed,t[1]+r.received],[0,0]),tb=el('table');
   for(const [i,row] of [[title,'أوامر معتمدة','مستلم'],...[...m].map(([n,t])=>[n,money(t[0]),money(t[1])]),['الإجمالي',money(total[0]),money(total[1])]].entries()){const tr=el('tr');tr.append(...row.map(c=>el(i?'td':'th',{textContent:c})));tb.append(tr)}
   parts.push(tb)}
  return parts};
 const draw=()=>{if(!rows)return;view.replaceChildren(...build());rep.replaceChildren(...build())};month.onchange=draw;
 h.ontoggle=async()=>{if(!h.open||rows)return;view.textContent='جارٍ التحميل…';
  try{const x=await fetch(url+'&report=spend',{credentials:'same-origin',cache:'no-store'});if(!x.ok)throw 0;rows=(await x.json()).rows;draw()}catch{view.textContent='تعذر تحميل التقرير'}};
 bar.append(el('button',{type:'button',textContent:'طباعة التقرير',onclick:()=>{if(!rows)return;document.body.classList.add('pspend');window.addEventListener('afterprint',()=>document.body.classList.remove('pspend'),{once:true});window.print()}}));
}
for(const q of d.qi){const a=card('فحص QI: '+q.label+' × '+q.qty+' | '+q.ref);if(!wh){const n=input(a,'ملاحظة / سبب الرفض');for(const [t,pass] of [['مقبول',true],['مرفوض إلى W',false]])button(a,t,()=>({action:'pr-qi',move:q.name,pass,note:n.value}))}}
for(const m of d.undo){const a=card('استلام: '+m.label),n=input(a,'سبب العكس');button(a,'قيد عكسي للاستلام',()=>({action:'pr-undo',move:m.name,note:n.value}))}
})();
