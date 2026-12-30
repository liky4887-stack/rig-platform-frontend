(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?mech=1',main=document.querySelector('main');
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw r.status;d=await r.json()}catch(e){if(e!==403)main.textContent=e===401||e===403?'لا توجد صلاحية أو انتهت الجلسة':'تعذر الاتصال بالنظام. حدث الصفحة';return}
const PRI=['عالية','متوسطة','منخفضة'],JS={open:'ينتظر الأولوية',prioritized:'ينتظر 005',approved:'معتمد',rejected:'مرفوض',lifted:'مرفوع'};
const jobText=j=>j.rig+' | '+(j.type==='stop'?'Stop Job':'Paper Job')+' | '+j.eq+' | '+j.text+' | '+JS[j.state]+(j.priority?' | أولوية '+j.priority:'');
const out=el('p');out.style.fontWeight='bold';main.append(el('b',{textContent:(d.rig||'كل الحفارات')+' | '+(d.role==='LEAD'?'أولوية طلبات Stop / Paper':d.role)}),out);
const css='display:block;width:100%;padding:8px;margin:4px 0';
const add=(box,node)=>{node.style.cssText=css;box.append(node);return node};
const field=(box,hint,type)=>add(box,el('input',{placeholder:hint,type:type||'text'}));
const select=(box,pairs)=>{const s=el('select');s.append(...pairs.map(([v,t])=>new Option(t,v)));return add(box,s)};
const card=(text,box=main)=>{const a=el('article',{textContent:text});a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';box.append(a);return a};
const tab=t=>{const h=el('details');h.append(el('summary',{textContent:t}));main.append(h);return h};
const button=(box,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;
 try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body())}),j=await r.json();out.textContent=r.ok?j.ok:j.error;window.scrollTo(0,0);if(r.ok)setTimeout(()=>location.reload(),1000);else b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
if(d.role==='LEAD'){if(!d.jobs.length)card('لا توجد طلبات');for(const j of d.jobs){const a=card(jobText(j));if(j.state==='open'){const p=select(a,PRI.map(x=>[x,x]));button(a,'تحديد الأولوية',()=>({action:'mech-job-pri',code:j.code,priority:p.value}))}}return}
const worker=d.role==='MECH'||d.role==='ELEC';
const openRefs=x=>['005','006'].includes(x.id)?x.wos.filter(w=>w.elec&&!w.elec.ack&&!['closed','cancelled'].includes(w.state)):[];
const count=x=>(x.alerts?x.alerts.checks.length+x.alerts.pm.length:0)+openRefs(x).length;
const red=text=>{const a=card(text);a.style.cssText+=';border:2px solid #B91C1C;color:#B91C1C;font-weight:bold';return a};
for(const c of d.alerts?.checks||[])button(red('⚠️ فحص مرفوض: '+c.text),'اطلعت',()=>({action:'mech-chk-ack',code:c.code}));
for(const t of d.alerts?.pm||[])red('🔧 '+t);
for(const w of openRefs(d))red('⚡ إحالة كهرباء: '+w.rig+' | '+w.eq+' | '+w.elec.note+(w.elec.photo?' | 📷 الصورة داخل أمر الشغل':''));
if(d.id==='005'||d.id==='006')setInterval(async()=>{try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(r.ok&&count(await r.json())>count(d))out.textContent='تنبيه جديد. حدّث الصفحة'}catch{}},60000);
for(const t of d.alerts?.tests||[])red('🧪 '+t);
const PN={daily:'يومي',weekly:'أسبوعي',monthly:'شهري'};
for(const p of d.alerts?.due||[])red('📋 الفحص ال'+PN[p]+' مستحق');
if(d.role==='MECH'&&d.rig!=='BASE'){
 for(const [p,list] of Object.entries(d.periodic)){const t=tab('فحص '+PN[p]),e=field(t,'المعدة / المجموعة'),picks=list.map(k=>[k,select(t,[['',k+': اختر'],['ok',k+': سليم'],['bad',k+': غير سليم'],['na',k+': لا ينطبق']])]),n=field(t,'ملاحظة');
  button(t,'تسجيل الفحص ال'+PN[p],()=>({action:'mech-pcheck',period:p,equipment:e.value,note:n.value,result:Object.fromEntries(picks.map(([k,s])=>[k,s.value]))}))}
 let t=tab('معايرة PRV / اختبار BOP');const ty=select(t,[['PRV','PRV'],['BOP','BOP']]),e=field(t,'المعدة'),dt=field(t,'تاريخ الاختبار','date'),pr=field(t,'الضغط psi','number'),rs=select(t,[['','النتيجة'],['pass','ناجح'],['fail','راسب']]),nx=field(t,'الاستحقاق القادم','date'),nt=field(t,'ملاحظة');
 button(t,'تسجيل الاختبار',()=>({action:'mech-test',type:ty.value,equipment:e.value,date:dt.value,pressure:pr.value,result:rs.value,next:nx.value,note:nt.value}));
 t=tab('Stop Job / Paper Job');const jt=select(t,[['stop','Stop Job: إيقاف عمل'],['paper','Paper Job']]),je=field(t,'المعدة'),jn=field(t,'السبب');
 button(t,'إرسال',()=>({action:'mech-job',type:jt.value,equipment:je.value,note:jn.value}));
}
if(d.tests?.length){const t=tab('سجل PRV / BOP');for(const x of d.tests)card(x.rig+' | '+x.type+' '+x.eq+' | '+x.date+' | '+x.pressure+' psi | '+(x.result==='pass'?'ناجح':'راسب')+' | القادم '+x.next,t)}
if(d.jobs?.length){const t=tab('طلبات Stop / Paper ('+d.jobs.length+')');for(const j of d.jobs){const a=card(jobText(j),t);if(d.id!=='005'||!['prioritized','approved'].includes(j.state))continue;const n=field(a,'السبب (للرفض أو الرفع)'),go=(label,action,pass)=>button(a,label,()=>({action,code:j.code,pass,note:n.value}));
 if(j.state==='prioritized'){go('اعتماد','mech-job-ok',true);go('رفض','mech-job-ok',false)}else go('رفع / إنهاء','mech-job-lift')}}
if(d.role!=='HES'){
 const t=tab('سجل الأصل'),e=field(t,'رقم الأصل (Equipment ID)'),box=el('div');box.style.whiteSpace='pre-line';
 const show=el('button',{textContent:'عرض السجل',onclick:async()=>{if(!e.value.trim())return;box.textContent='جارٍ التحميل…';
  try{const r=await fetch(url+'&asset='+encodeURIComponent(e.value.trim()),{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw 0;const a=await r.json(),s=a.stats,v=(x,u)=>x===null?'—':x+' '+u;
   box.textContent=[a.asset+' | أعطال '+s.failures+' | MTBF '+v(s.mtbf,'ساعة تشغيل')+' | MTTR '+v(s.mttr,'د')+' | انتظار القطع '+v(s.waiting,'د'),
    ...[['ساعات التشغيل',a.hours],['أعطال وأوامر مفتوحة',a.open],['صيانات مغلقة',a.closed],['عينات الزيت',a.oil],['قطع مستهلكة',a.parts],['BOM المعتمد',a.bom]].map(([h,l])=>'\n'+h+':\n'+(l.join('\n')||'لا يوجد'))].join('\n')}
  catch{box.textContent='تعذر تحميل السجل'}}});show.style.cssText='padding:9px 12px';t.append(show,box);
}
if(d.id==='005'){
 const t=tab('BOM المعتمد للأصل'),e=field(t,'رقم الأصل'),it=select(t,[['','اختر الصنف'],...d.items]),q=field(t,'الكمية القياسية','number'),why=field(t,'سبب التعديل أو التعطيل');
 button(t,'حفظ الصنف',()=>({action:'mech-bom',equipment:e.value,item:it.value,qty:q.value,note:why.value}));
 button(t,'تعطيل الصنف',()=>({action:'mech-bom',equipment:e.value,item:it.value,active:false,note:why.value}));
}
if(worker){
 const t=tab('تسجيل PM منفذة'),e=field(t,'المعدة'),n=select(t,d.cfg.intervals.map(x=>[x,'PM '+x+'h'])),v=field(t,'قراءة العداد (فارغ = آخر قراءة)','number');
 button(t,'تسجيل PM',()=>({action:'mech-pm-done',equipment:e.value,interval:n.value,value:v.value}));
}
if(d.id==='005'){
 const t=tab('إعداد فترات PM'),i=field(t,'الفترات بالساعات'),m=field(t,'تنبيه قبل (ساعة)','number');i.value=d.cfg.intervals.join(',');m.value=d.cfg.warn;
 button(t,'حفظ الفترات',()=>({action:'mech-pm-config',intervals:i.value,warn:m.value}));
 for(const p of d.alerts.pmDone){const a=card(p.text,t),why=field(a,'سبب الإلغاء');button(a,'قيد عكسي',()=>({action:'mech-pm-undo',code:p.code,note:why.value}))}
}
if(d.role==='MECH'&&d.rig!=='BASE'){
 const t=tab('🚨 Rig-Down / طوارئ');t.style.cssText='border:2px solid #B91C1C;border-radius:8px;padding:10px;margin:8px 0;color:#B91C1C;font-weight:bold';
 const eq=field(t,'المعدة المتوقفة'),why=field(t,'وصف التوقف');
 button(t,'إرسال بلاغ Rig-Down',()=>({action:'mech-rigdown',equipment:eq.value,note:why.value}));
}
if(worker){
 let t=tab('قراءة ساعات التشغيل');const e1=field(t,'المعدة'),v=field(t,'قراءة العداد','number'),n1=field(t,'السبب (إذا أقل من السابقة)');
 button(t,'تسجيل القراءة',()=>({action:'mech-hours',equipment:e1.value,value:v.value,note:n1.value}));
 t=tab('الفحص اليومي');const e2=field(t,'المعدة'),picks=Object.entries(d.checks).map(([k,name])=>[k,select(t,[['',name+': اختر'],['ok',name+': سليم'],['bad',name+': غير سليم']])]),n2=field(t,'ملاحظة');
 button(t,'تسجيل الفحص',()=>({action:'mech-check',equipment:e2.value,note:n2.value,...Object.fromEntries(picks.map(([k,s])=>[k,s.value]))}));
 t=tab('أمر شغل جديد');const e3=field(t,'رقم المعدة (إلزامي)'),type=select(t,[['CM','CM إصلاح'],['PM','PM وقائي']]),n3=field(t,'وصف العمل'),hz=select(t,[['yes','عمل خطر (يلزم PTW + LOTO)'],['no','غير خطر']]);
 button(t,'فتح أمر الشغل',()=>({action:'mech-wo',equipment:e3.value,type:type.value,note:n3.value,hazard:hz.value==='yes'}));
 const openBtn=t.lastChild,send=openBtn.onclick;openBtn.onclick=()=>{if(!e3.value.trim()){alert('رقم المعدة (Equipment ID) إلزامي. اكتب رقم المعدة ثم أعد المحاولة');return}return send.call(openBtn)};
}
const when=t=>new Date(t).toLocaleString('ar-LY',{timeZone:'Africa/Tripoli'});
function printer(box,label,text){const b=el('button',{textContent:label,onclick:()=>{const s=el('pre',{textContent:text,className:'print',dir:'rtl'});s.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.8 sans-serif;text-align:right';document.body.append(s);window.print();s.remove()}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)}
if(d.fl&&d.role!=='LEAD'&&d.role!=='HES'){
 const F=d.fl,mech=d.role==='MECH'&&d.rig!=='BASE',send=(box,label,action,get)=>button(box,label,()=>({action,...get()}));
 for(const x of F.dl.filter(x=>x.warn))red('🛢️ سلك الحفر '+x.rig+': '+x.total+' من '+x.limit+' Ton-Miles');
 for(const p of F.pumps.filter(p=>p.warn))red('⚙️ '+p.rig+' '+p.eq+' '+p.part+' '+p.pos+': '+p.life+' من '+p.limit+' ساعة');
 for(const g of F.grease.filter(g=>g.warn))red('🧴 تشحيم مستحق: '+g.rig+' '+g.eq+' | '+g.point);
 let t=tab('سلك الحفر Drilling Line');
 for(const x of F.dl)card(x.rig+' | منذ آخر قص '+x.total+' Ton-Miles | الحد '+(x.limit??'لم يحدد')+' | آخر قص '+(x.cut??'لا يوجد'),t);
 if(mech){const v=field(t,'Ton-Miles للعملية','number');send(t,'إضافة Ton-Miles','mech-dl-tm',()=>({value:v.value}));const m=field(t,'طول القص (متر)','number'),n=field(t,'ملاحظة القص');send(t,'تسجيل Slip-and-Cut','mech-dl-cut',()=>({value:m.value,note:n.value}))}
 if(d.id==='005'){const r=field(t,'الحفارة R01'),v=field(t,'حد Ton-Miles','number');send(t,'حفظ الحد','mech-dl-limit',()=>({rig:r.value,value:v.value}))}
 t=tab('مستهلكات مضخات الطين');
 for(const p of F.pumps)card(p.rig+' | '+p.eq+' | '+p.part+' '+p.pos+' | العمر '+(p.life??'يلزم قراءة ساعات')+(p.limit?' / '+p.limit:'')+(p.prev!=null?' | السابقة عاشت '+p.prev:''),t);
 if(mech){const e=field(t,'المضخة (نفس اسمها في قراءة الساعات)'),part=select(t,['Liner','Piston','Valve','Seat'].map(x=>[x,x])),pos=field(t,'الموضع 1-12','number'),h=field(t,'ساعات المضخة عند التركيب','number'),l=field(t,'العمر المتوقع (اختياري)','number'),n=field(t,'ملاحظة');send(t,'تسجيل تركيب','mech-pp',()=>({equipment:e.value,part:part.value,pos:pos.value,hours:h.value,limit:l.value,note:n.value}))}
 t=tab('جدول التشحيم Greasing Route');
 for(const g of F.grease){const a=card(g.rig+' | '+g.eq+' | '+g.point+' | '+g.lube+' | كل '+g.every+' يوم | آخر '+(g.last??'لم ينفذ')+' | المستحق '+g.due,t);if(mech)send(a,'تم التشحيم','mech-gr-done',()=>({code:g.code}))}
 if(mech){const e=field(t,'المعدة'),p=field(t,'نقطة التشحيم'),l=field(t,'نوع الشحم/الزيت'),ev=field(t,'كل كم يوم','number');send(t,'إضافة نقطة','mech-gr-point',()=>({equipment:e.value,point:p.value,lube:l.value,every:ev.value}))
  t=tab('تصحيح: قيد عكسي');for(const x of F.log){const a=card(x.text,t),n=field(a,'سبب الإلغاء');send(a,'قيد عكسي','mech-rev',()=>({code:x.code,note:n.value}))}}
}
if(d.role!=='HES'&&d.role!=='LEAD'){
 const t=tab('الأرشيف والطباعة حسب التاريخ');card('من تاريخ',t);const from=field(t,'من','date');card('إلى تاريخ',t);const to=field(t,'إلى','date'),res=el('div');
 const show=el('button',{textContent:'عرض',onclick:async()=>{res.textContent='جار التحميل';
  try{const r=await fetch(url+'&from='+from.value+'&to='+to.value,{credentials:'same-origin',cache:'no-store'}),j=await r.json();res.textContent='';if(!r.ok){res.textContent=j.error;return}
   const text=['أرشيف الميكانيكا | '+(d.rig||'كل الحفارات'),'من '+from.value+' إلى '+to.value,'أوامر الشغل: '+j.wos.length+' | الفحوصات: '+j.checks.length,'',
    ...j.wos.map(w=>[w.rig+' | '+w.eq+' | '+w.type+' | '+NAME[w.state],w.text,'إصلاح '+w.mttr+' د | انتظار '+w.waiting+' د | توقف '+w.stopped+' د',...w.events.map(e=>when(e.at)+' | '+e.by+' | '+NAME[e.s]+(e.note?' | '+e.note:'')),''].join('\n')),
    ...j.checks.map(c=>when(c.at)+' | '+c.rig+' | '+c.eq+' | '+Object.entries(c.result).map(([k,v])=>(d.checks[k]||k)+': '+(v==='ok'?'سليم':'غير سليم')).join('، ')+(c.note?' | '+c.note:''))].join('\n');
   printer(res,'طباعة الأرشيف',text);const view=el('pre',{textContent:text,dir:'rtl'});view.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.8 sans-serif';res.append(view);
  }catch{res.textContent='تعذر التحميل. يحتاج إنترنت'}}});
 show.style.cssText='padding:9px 12px;margin:4px';t.append(show,res);
}
if(d.sheets?.length){const t=tab('بطاقات الفحص الدوري');for(const c of d.sheets){const head=c.rig+' | '+c.eq+' | '+{daily:'يومي',weekly:'أسبوعي',monthly:'شهري'}[c.period]+' | '+when(c.at),a=card(head,t);printer(a,'طباعة البطاقة',['بطاقة فحص دوري',head,...Object.entries(c.result).map(([k,v])=>(d.checks[k]||k)+': '+(v==='ok'?'سليم':'غير سليم')),'ملاحظة: '+c.note,'المنفذ: '+c.by,'التوقيع: ........'].join('\n'))}}
if(d.handovers?.length){const t=tab('تسليمات مؤكدة وملاحقها');for(const h of d.handovers){const text=['تسليم مناوبة '+h.rig+' | '+when(h.at),'المسلم: '+h.from+' | المستلم: '+h.ack.name,...[['مفتوحة',h.open],['بانتظار قطع',h.waiting],['بانتظار PTW/LOTO',h.ptw],['حرجة',h.critical]].map(([n,l])=>n+': '+(l.join('، ')||'لا يوجد')),'ملاحظات: '+h.note,...h.addenda.map(x=>'ملحق | '+x.by+' | '+when(x.at)+' | '+x.note)].join('\n'),a=card(text,t);a.style.whiteSpace='pre-line';printer(a,'طباعة مع الملاحق',text);
 if(d.role==='MECH'){const n=field(a,'ملحق (الأصل لا يتغير)');button(a,'إضافة ملحق',()=>({action:'mech-ho-add',code:h.code,note:n.value}))}}}
const rows=(title,list)=>{if(!list.length)return;const t=tab(title+' ('+list.length+')');for(const x of list)card(x,t)};
const late=x=>x.synced_at&&Date.parse(x.synced_at)-Date.parse(x.recorded_at)>6e4?' | زومن '+new Date(x.synced_at).toLocaleString('ar-LY'):'';
rows('آخر قراءات الساعات',d.hours.map(h=>h.rig+' | '+h.eq+' | '+h.value+' | '+h.at.slice(0,10)+(h.note?' | '+h.note:'')+late(h)));
rows('فحوصات اليوم',d.today.map(c=>c.rig+' | '+c.eq+' | '+Object.entries(c.result).map(([k,v])=>(d.checks[k]||k)+': '+(v==='ok'?'سليم':'غير سليم')).join('، ')+(c.note?' | '+c.note:'')+late(c)));
const NAME={stopped:'متوقف: Stop Job',open:'مفتوح',working:'قيد العمل',waiting:'بانتظار قطعة',closed:'مغلق',cancelled:'ملغى'};
main.append(el('h3',{textContent:'أوامر الشغل'}));if(!d.wos.length)card('لا توجد أوامر');
for(const w of d.wos){const a=card(w.rig+' | '+w.eq+' | '+w.type+' | '+w.text+' | '+NAME[w.state]+' | إصلاح '+w.mttr+' د | انتظار '+w.waiting+' د | توقف '+w.stopped+' د'+(w.hazard?' | '+(w.ptw?'PTW '+w.ptw.no:w.loto?'بانتظار HES':'يلزم تصريح'):'')+(w.loto?' | العزل: '+w.loto:'')+(w.waive?' | استثناء التالفة: '+w.waive.reason+(w.waive.ok?' (معتمد)':' (بانتظار '+(d.rig==='BASE'&&w.disc==='ELEC'?'006':'005')+')'):''));
 if(w.rca)card('RCA: '+w.rca.cause+' ← '+w.rca.fix,a);
 if(w.elec){card('⚡ للكهرباء: '+w.elec.note+(w.elec.ack?' | استلمت':' | لم تستلم'),a);
  if(w.elec.photo){const s=el('button',{textContent:'📷 عرض الصورة',onclick:async()=>{s.disabled=true;try{const r=await fetch(url+'&photo='+encodeURIComponent(w.elec.photo),{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw 0;const i=el('img',{src:(await r.json()).img});i.style.cssText='max-width:100%';s.replaceWith(i)}catch{s.disabled=false;out.textContent='تعذر تحميل الصورة'}}});a.append(s)}}
  printer(a,'طباعة تقرير أمر الشغل',['تقرير أمر شغل '+w.code,w.rig+' | '+w.eq+' | '+w.type,w.text,'الحالة: '+NAME[w.state],'إصلاح '+w.mttr+' د | انتظار '+w.waiting+' د | توقف '+w.stopped+' د',w.rca?'RCA: '+w.rca.cause+' ← '+w.rca.fix:'',...w.events.map(e=>when(e.at)+' | '+e.by+' | '+NAME[e.s]+(e.ptw?' | PTW '+e.ptw:'')+(e.note?' | '+e.note:'')),'','توقيع الميكانيكي: ........   المشرف: ........'].join('\n'));
 if(['closed','cancelled'].includes(w.state))continue;
 if(d.role==='MECH'&&d.rig!=='BASE'&&!w.elec){
  const why=field(a,'سبب الإحالة للكهرباء'),file=add(a,el('input',{type:'file',accept:'image/*'}));let img='';
  file.onchange=async()=>{img='';try{const bm=await createImageBitmap(file.files[0]);for(const [max,q] of [[1024,.6],[800,.55],[640,.5],[480,.45]]){const k=Math.min(1,max/Math.max(bm.width,bm.height)),c=el('canvas',{width:Math.round(bm.width*k),height:Math.round(bm.height*k)});c.getContext('2d').drawImage(bm,0,0,c.width,c.height);const u=c.toDataURL('image/jpeg',q);if(u.length<=200000){img=u;break}}}catch{}if(!img){file.value='';out.textContent='تعذر تجهيز الصورة'}};
  button(a,'إحالة للكهرباء',()=>({action:'mech-refer',code:w.code,note:why.value,img}));
 }
 if(d.role==='VIEW'){
  if(d.id==='005'&&w.cancelAsk){card('طلب إلغاء Rig-Down: '+w.cancelAsk.reason,a);const p=field(a,'سبب رفض الإلغاء');for(const [l,pass] of [['اعتماد الإلغاء',true],['رفض الإلغاء',false]])button(a,l,()=>({action:'mech-cancel-ok',code:w.code,pass,note:p.value}))}
  if(w.permit){const p=field(a,'رقم التصريح PTW');button(a,'تأكيد PTW والعزل',()=>({action:'mech-permit',code:w.code,ptw:p.value}))}
  if(w.waiveAsk){const p=field(a,'سبب الرفض (عند الرفض)');button(a,'اعتماد الاستثناء',()=>({action:'dmg-approve',code:w.code,pass:true}));button(a,'رفض الاستثناء',()=>({action:'dmg-approve',code:w.code,pass:false,note:p.value}))}
  continue}
 const n=field(a,d.role==='HES'?'رقم التصريح PTW':'ملاحظة / نقاط العزل / القطعة'),act=(text,action)=>button(a,text,()=>({action,code:w.code,note:n.value,ptw:n.value}));
 if(d.role==='HES'){if(w.loto&&!w.ptw)act('تأكيد PTW والعزل','mech-permit');else n.remove();continue}
 if(w.state==='working'){act('إيقاف مؤقت: بانتظار قطعة','mech-wait');const rep=select(a,[['','هل استبدلت قطعة؟'],['no','لا'],['yes','نعم: أسلم التالفة إلى 013']]),it=select(a,[['','القطعة التالفة'],...d.items]),q=field(a,'الكمية','number');
  const rc=w.needRca?field(a,'RCA: السبب الجذري (إلزامي)'):null,rf=w.needRca?field(a,'RCA: الإجراء التصحيحي (إلزامي)'):null;
  button(a,'إغلاق',()=>({action:'mech-close',code:w.code,note:n.value,replaced:rep.value,item:it.value,qty:q.value,cause:rc?.value,fix:rf?.value}));
  if(!w.waive)act('طلب استثناء من '+(d.role==='ELEC'?'006':'005')+' (السبب في الملاحظة)','dmg-waive')}
 else{if(w.hazard&&!w.ptw)act('طلب تصريح من HES','mech-loto');else act(w.state==='waiting'?'استئناف العمل':'بدء العمل','mech-start');if(w.state==='open'){if(!w.rigdown)act('إلغاء','mech-cancel');else{const c=field(a,'RCA: السبب (اختياري)'),f=field(a,'RCA: الإجراء (اختياري)');button(a,'إلغاء Rig-Down (السبب في الملاحظة)',()=>({action:'mech-cancel',code:w.code,note:n.value,cause:c.value,fix:f.value}))}}}}
})();
