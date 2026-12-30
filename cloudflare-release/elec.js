(async()=>{
const url='/api/rig-records/wh?elec=1',KEY='elecQueue',main=document.querySelector('main');
const el=(t,p={})=>Object.assign(document.createElement(t),p);
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return []}},write=q=>localStorage.setItem(KEY,JSON.stringify(q));
const status=el('p'),out=el('p'),conflicts=el('div');
const paint=()=>{const q=read();status.textContent=(navigator.onLine?'متصل':'بدون إنترنت')+' | غير مرسلة: '+q.length+q.filter(x=>x.error).map(x=>' | '+(x.body.rig||'')+': '+x.error).join('')+(q.some(x=>x.body.action==='elec-event')?' | البلاغ لم يُرسل، اتصل بالراديو/الهاتف':'');
 conflicts.replaceChildren(...q.filter(x=>x.error).map(x=>el('button',{textContent:(x.raised?'رفع للإدارة ✓ | ':'رفع التعارض للإدارة | ')+x.error,disabled:!!x.raised,onclick:e=>raise(x,e.target)})))};
const raise=async(x,button)=>{button.disabled=true;const {photo,...body}=x.body;
 try{const r=await fetch('/api/rig-records/wh?gate=1',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'gate-conflict',opId:body.op,error:x.error,body:JSON.stringify(body),at:body.recorded_at||''}),signal:AbortSignal.timeout(20000)});if(!r.ok)throw 0;
  write(read().map(y=>y.body.op===body.op?{...y,raised:true}:y));paint()}catch{button.disabled=false;out.textContent='فشل الرفع، أعد المحاولة'}};
const post=body=>fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
let busy=false;
const sync=async()=>{if(busy)return;busy=true;let sent=0;
 for(const x of read().filter(y=>!y.raised)){try{const r=await post(x.body),j=await r.json();
   if(r.ok){write(read().filter(y=>y.body.op!==x.body.op));sent++;out.textContent=j.ok}
   else if(r.status===409){write(read().map(y=>y.body.op===x.body.op?{...y,error:j.error}:y));out.textContent=j.error}
   else{out.textContent=j.error;break}
  }catch{break}}
 busy=false;paint();return sent};
if('serviceWorker' in navigator)navigator.serviceWorker.register('/offline-sw.js',{scope:'/elec'}).catch(()=>{});
addEventListener('online',sync);addEventListener('offline',paint);setInterval(sync,30000);
addEventListener('beforeunload',e=>{if(read().some(x=>!x.raised)){e.preventDefault();e.returnValue=''}});
let d;try{const r=await fetch(url,{credentials:'same-origin'});if(!r.ok)throw 0;d=await r.json()}catch{main.textContent='لا توجد صلاحية أو لا يوجد اتصال';return}
main.append(status,out,conflicts);paint();sync();
const focus=decodeURIComponent((location.hash.match(/^#eq=(.+)$/)||[])[1]||''),[fsite,feq]=focus.split(':');addEventListener('hashchange',()=>location.reload());
const line=(box,text)=>box.append(el('div',{textContent:text}));
const tab=title=>{const h=el('details');h.append(el('summary',{textContent:title}));main.append(h);return h};
const act=(box,text,body)=>box.append(el('button',{textContent:text,onclick:async()=>{const sent=body();if((sent.action==='elec-open'||sent.step==='close')&&!String(sent.equipment||'').trim()){alert('رقم المعدة (Equipment ID) إلزامي. اكتب رقم المعدة ثم أعد المحاولة');return}if(!confirm(text+'؟'))return;try{const r=await post({...sent,op:crypto.randomUUID()}),j=await r.json();out.textContent=r.ok?j.ok:j.error;if(r.ok)setTimeout(()=>location.reload(),1200)}catch{out.textContent='انقطع الاتصال'}}}));
const field=(box,hint,type)=>{const i=el('input',{placeholder:hint,type:type||'text'});box.append(el('br'),i);return i};
const select=(box,pairs)=>{const s=el('select');s.append(...pairs.map(([v,t])=>new Option(t,v)));box.append(el('br'),s);return s};
// printing: the report replaces the screen until "back", using HTML attributes only
const when=v=>v?new Date(v).toLocaleString('en-GB',{timeZone:'Africa/Tripoli',dateStyle:'short',timeStyle:'short'}):'-';
const table=(rows,head)=>{const t=el('table');for(const [k,v] of [['border','1'],['width','100%'],['cellpadding','5']])t.setAttribute(k,v);
 for(const [i,r] of (head?[head,...rows]:rows).entries()){const tr=el('tr');tr.append(...r.map(v=>el(head&&!i?'th':'td',{textContent:v??'-'})));t.append(tr)}return t};
const preview=(title,blocks,signers)=>{const page=el('div'),bar=el('p'),hidden=[...document.body.children].filter(x=>!x.hidden);
 const before=()=>bar.hidden=true,after=()=>bar.hidden=false,close=()=>{removeEventListener('beforeprint',before);removeEventListener('afterprint',after);page.remove();for(const x of hidden)x.hidden=false};
 bar.append(el('button',{textContent:'طباعة',onclick:()=>window.print()}),' ',el('button',{textContent:'رجوع',onclick:close}));
 page.append(bar,el('h2',{textContent:title}),el('p',{textContent:'طبع: '+when(Date.now())+' (الأوقات بتوقيت ليبيا)'}));
 for(const [name,node] of blocks)page.append(el('h3',{textContent:name}),node);
 page.append(el('h3',{textContent:'التوقيعات'}),table(signers.map(s=>[s,'','','']),['الصفة','الاسم','التوقيع','التاريخ']));
 for(const x of hidden)x.hidden=true;addEventListener('beforeprint',before);addEventListener('afterprint',after);document.body.append(page);window.scrollTo(0,0)};
const printButton=(box,text,fn)=>box.append(el('button',{textContent:text,onclick:fn}));
const STEP={loto:'عزل LOTO',hes:'تأكيد HES',lead:'تأكيد TP/NTP','base-ok':'تصريح 006','paper-ok':'تأكيد HES للتصريح الورقي',start:'بدء العمل',resume:'استئناف',wait:'انتظار قطعة',stop:'Stop Job',energize:'إعادة الطاقة',close:'إغلاق',waive:'اعتماد الإغلاق'};
const STATE={open:'لم يبدأ',working:'قيد العمل',waiting:'بانتظار قطعة',stopped:'Stop Job',pending006:'ينتظر 006',closed:'مغلق'};
const orderBlocks=x=>{const part=x.part,item=part&&part.item?(d.items.find(i=>i[0]===part.item)||[0,part.item])[1]:'';
 return [['أمر الشغل',table([['رقم الأمر',x.code],['الموقع',x.rig],['المعدة',x.eq||'-'],['النوع',x.type||'-'],['الوصف',x.text],['الحالة',x.voided?'معكوس':x.draft&&!x.approved?(x.rejected?'مسودة مرفوضة':'مسودة تنتظر 006'):STATE[x.state]],['فتح في',when(x.at)],['ساعات الإصلاح / الانتظار',x.work+' / '+x.wait],
   ['القطعة المستبدلة',!part?'-':part.kind==='replaced'?item+' × '+part.qty:part.kind==='exception'?'استثناء: '+part.why:'لم تستبدل'],['RCA',x.rca||'-']])],
  ['سجل العزل والخطوات (LOTO)',table(x.events.map(v=>[when(v.at),v.by,STEP[v.e]||v.e,[v.lock&&'قفل '+v.lock,v.points,v.tbt&&'Test-Before-Touch تم',v.note].filter(Boolean).join(' | ')]),['الوقت','بواسطة','الخطوة','التفاصيل'])],
  ...(x.paperText?[['التصريح الورقي PTW',table([[x.paperText,x.paper?'أكده HES':'ينتظر HES']])]]:[])]};
const printOrder=x=>preview('تقرير أمر شغل كهربائي | '+x.rig,orderBlocks(x),['فني الكهرباء','HES','TP / NTP','مشرف الكهرباء 006']);
const printEvent=e=>{const w=d.orders.find(o=>o.event===e.code);preview('تقرير '+(e.type==='blackout'?'Blackout':'Rig-Down')+' و LOTO | '+e.rig,
 [['البلاغ',table([['رقم البلاغ',e.code],['الموقع',e.rig],['المعدة',e.eq||'-'],['الوصف',e.text||'-'],['المبلغ',e.by],['وقت البلاغ',when(e.at)],['وقت الوصول للنظام',when(e.synced_at)],['الحالة',e.closed?'مغلق':'مفتوح'],['RCA',e.rca||'-']])],...(w?orderBlocks(w):[['أمر الشغل',el('p',{textContent:'غير محمل في هذه الشاشة'})]])],['فني الكهرباء','HES','TP / NTP','مشرف الكهرباء 006'])};
const printCard=x=>{const v=d.lists[x.list];preview('بطاقة فحص (Megger / Thermography / التأريض) | '+x.rig,
 [['بيانات الفحص',table([['رقم السجل',x.code],['القائمة',v.name],['الفاحص',x.by],['وقت الفحص',when(x.recorded_at)],['الحالة',x.voided?'معكوس':x.approved?'معتمد':x.rejected?'مرفوض':'بانتظار 006'],['ملاحظة',x.note||'-']])],
  ['القياسات',table(v.items.filter(i=>x.values[i.k]!==undefined).map(i=>{const n=x.values[i.k],out=i.t==='num'?n<i.min||n>i.max:n==='bad';return [i.label,n==='ok'?'سليم':n==='bad'?'غير سليم':n,i.t==='num'?i.min+' - '+i.max:'-',out?'⚠ خارج الحد':'سليم']}),['البند','القراءة','الحد الحالي','النتيجة'])],
  ['تنبيهات وقت التسجيل',el('p',{textContent:x.flags.join('، ')||'لا يوجد'})]],['فني الكهرباء','مشرف الكهرباء 006'])};
const queue=async body=>{try{write([...read(),{body:{op:crypto.randomUUID(),...body}}])}catch{out.textContent='تعذر الحفظ على الجهاز. اتصل بالراديو/الهاتف';return}paint();window.scrollTo(0,0);if(await sync())setTimeout(()=>location.reload(),2500);else if(body.action==='elec-event')out.textContent='لم يُرسل، اتصل بالراديو/الهاتف'};
const shrink=async f=>{const m=await createImageBitmap(f);for(const max of [1024,800,640,480]){const k=Math.min(1,max/Math.max(m.width,m.height)),v=el('canvas',{width:m.width*k,height:m.height*k});v.getContext('2d').drawImage(m,0,0,v.width,v.height);const u=v.toDataURL('image/jpeg',.55);if(u.length<=200000)return u}throw 0};
const photoButton=(box,label,q)=>box.append(el('button',{textContent:label,onclick:async e=>{try{const r=await fetch('/api/rig-records/wh?'+q,{credentials:'same-origin'}),j=await r.json();if(!j.img)throw 0;e.target.after(el('br'),el('img',{src:j.img,width:300}));e.target.disabled=true}catch{out.textContent='تعذر تحميل الصورة'}}}));
if(d.role==='ELEC'||d.boss||d.id==='005'){const t=tab('الأرشيف والطباعة حسب التاريخ');line(t,'من تاريخ');const from=field(t,'من','date');line(t,'إلى تاريخ');const to=field(t,'إلى','date'),res=el('div');
 t.append(el('br'),el('button',{textContent:'عرض المعاينة',onclick:async()=>{res.textContent='جار التحميل';
  try{const r=await fetch(url+'&from='+from.value+'&to='+to.value,{credentials:'same-origin',cache:'no-store'}),j=await r.json();if(!r.ok){res.textContent=j.error;return}res.textContent='';
   const blocks=[['الملخص',el('p',{textContent:'من '+from.value+' إلى '+to.value+' | أوامر '+j.orders.length+' | فحوصات '+j.records.length+' | بلاغات '+j.events.length})]];
   if(j.events.length)blocks.push(['بلاغات Blackout / Rig-Down',table(j.events.map(e=>[when(e.at),e.rig,e.type,e.eq,e.text,e.closed?'مغلق | '+(e.rca||'-'):'مفتوح']),['الوقت','الموقع','النوع','المعدة','الوصف','الحالة / RCA'])]);
   for(const x of j.orders)blocks.push(...orderBlocks(x));
   for(const x of j.records){const v=d.lists[x.list];blocks.push([x.rig+' | '+(v?v.name:x.list)+' | '+when(x.recorded_at)+' | '+x.by+' | '+(x.voided?'معكوس':x.approved?'معتمد':x.rejected?'مرفوض':'بانتظار 006'),table(Object.entries(x.values).map(([k,n])=>[v?.items.find(i=>i.k===k)?.label||k,n==='ok'?'سليم':n==='bad'?'غير سليم':n]),['البند','القراءة'])])}
   preview('أرشيف الكهرباء | '+(d.rig||'كل المواقع'),blocks,['فني الكهرباء','مشرف الكهرباء 006']);
  }catch{res.textContent='تعذر التحميل. يحتاج إنترنت'}}}),res);
}
if(d.role==='ELEC'&&d.draft){const t=tab('تسليم الوردية'),AR={open:'مفتوح',loto:'LOTO نشط',waiting:'بانتظار قطعة',overdue:'متأخر',loads:'أحمال المولدات',alarms:'إنذارات'};
 const show=(box,x)=>{for(const [k,name] of Object.entries(AR))line(box,name+': '+((x[k]||[]).join(' ؛ ')||'-'))};
 show(t,d.draft);const who=field(t,'اسم المسلم'),n=field(t,'ملاحظة');t.append(el('br'));act(t,'تسليم',()=>({action:'elec-ho',name:who.value,note:n.value}))}
if(d.handovers.length){const t=tab('سجل التسليم ('+d.handovers.length+')');for(const h of d.handovers){const a=el('details');a.append(el('summary',{textContent:h.rig+' | '+h.at.slice(0,16)+' | '+h.from+' → '+(h.ack?h.ack.name:'ينتظر الاستلام')}));t.append(a);
 for(const [k,name] of [['open','مفتوح'],['loto','LOTO'],['waiting','انتظار قطعة'],['overdue','متأخر'],['loads','الأحمال'],['alarms','إنذارات']])line(a,name+': '+((h[k]||[]).join(' ؛ ')||'-'));line(a,'ملاحظة: '+(h.note||'-'));
 for(const x of h.addenda)line(a,'ملحق '+x.at.slice(0,16)+' | '+x.name+' | '+x.note);
 if(d.role!=='ELEC')continue;const who=field(a,'الاسم'),n=field(a,'ملاحظة / ملحق');a.append(el('br'));if(!h.ack)act(a,'تأكيد الاستلام',()=>({action:'elec-ho-ack',ref:h.code,name:who.value,note:n.value}));else act(a,'إضافة ملحق',()=>({action:'elec-ho-add',ref:h.code,name:who.value,note:n.value}))}}
if(d.board){const b=d.board,top=tab('لوحة 006: الأولوية ('+b.priority.length+')');top.open=true;for(const x of b.priority)line(top,x);
 const al=tab('تنبيهات ('+b.alerts.length+')');for(const x of b.alerts)line(al,x);
 const rp=tab('الأعطال المتكررة Repeat Faults / RCA ('+b.repeats.length+')');rp.append(b.repeats.length?table(b.repeats.map(x=>[x.rig,x.eq,x.count,when(x.last),(x.rca.join(' ؛ ')||'-')+(x.noRca?' | بدون RCA: '+x.noRca:'')]),['الموقع','المعدة','العدد','آخر عطل','RCA']):el('div',{textContent:'لا توجد أعطال متكررة خلال 90 يوماً'}));
 const ap=tab('اعتمادات ELEC ('+b.approvals.length+')');for(const x of b.approvals){const a=el('article');ap.append(a);line(a,x.at.slice(0,16)+' | '+x.text);
  if(x.kind==='act'){const n=field(a,'سبب الرفض');a.append(el('br'));for(const [k,v] of [['اعتماد','approve'],['رفض','reject']])act(a,k,()=>({action:'elec-act',ref:x.ref,act:v,note:n.value}))}
  else act(a,x.kind==='base'?'تصريح BASE':'اعتماد الإغلاق',()=>({action:'elec-wo',ref:x.ref,step:x.kind==='base'?'base-ok':'waive'}))}
 const cmp=tab('مقارنة المواقع');for(const s of b.sites){const a=el('details');a.append(el('summary',{textContent:s.site+' | Blackout '+s.blackouts+' | Rig-Down '+s.rigdowns+' | متأخر '+s.overdue+' | MTTR '+(s.mttr??'-')+' | انتظار '+(s.waiting??'-')+' | مزامنة '+(s.sync?s.sync.slice(0,16):'-')}));cmp.append(a);
  for(const x of d.orders.filter(o=>o.rig===s.site))line(a,'أمر: '+(x.eq||'')+' '+x.text+' | '+x.state);for(const x of d.records.filter(r=>r.rig===s.site).slice(0,10))line(a,'سجل: '+x.recorded_at.slice(0,16)+(x.flags.length?' | '+x.flags.join('، '):' | سليم'))}
 const m=tab('حدود القطع الحرجة'),site=select(m,[...Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0')),'BASE'].map(v=>[v,v])),item=select(m,d.items),min=field(m,'الحد الأدنى بالموقع (0 = بدون حد)','number'),list=el('div');
 const show=()=>{const own=b.siteMins[site.value]||{};list.replaceChildren(...Object.entries({...b.mins,...own}).map(([k,v])=>el('div',{textContent:k+' = '+v+(k in own?'':' (عام)')})))};site.onchange=show;show();
 m.append(list);act(m,'حفظ للموقع',()=>({action:'elec-min',site:site.value,item:item.value,min:min.value}))}
if(d.role==='ELEC'){for(const [type,label] of [['blackout','Blackout / Power Trip'],['rigdown','Rig-Down']]){const t=tab('🚨 '+label),eq=field(t,'المعدة (اختياري)'),n=field(t,'وصف قصير');t.append(el('br'),el('button',{textContent:'إرسال بلاغ '+label,onclick:()=>{if(confirm('تأكيد بلاغ '+label+'؟'))queue({action:'elec-event',type,rig:d.rig,equipment:eq.value,note:n.value,recorded_at:new Date().toISOString()})}}))}
 const t=tab('أمر شغل جديد'),eq=field(t,'رقم المعدة (إلزامي)'),ty=select(t,[['CM','CM'],['PM','PM']]),n=field(t,'الوصف'),hz=el('input',{type:'checkbox',checked:true}),l=el('label',{textContent:'HV / منطقة خطرة '});l.append(hz);t.append(el('br'),l,el('br'));act(t,'فتح',()=>({action:'elec-open',equipment:eq.value,type:ty.value,note:n.value,hazard:hz.checked}))}
const events=tab('بلاغات Blackout / Rig-Down ('+d.events.filter(e=>!e.closed).length+' مفتوحة)');events.open=d.events.some(e=>!e.closed);
for(const e of d.events){line(events,(e.closed?'':'🚨 ')+e.rig+' | '+e.type+' | '+e.at.slice(0,16)+' | '+(e.eq||'')+' '+e.text+(e.closed?' | مغلق | RCA: '+e.rca:' | مفتوح'));printButton(events,'طباعة تقرير Blackout / LOTO',()=>printEvent(e))}
if(location.hash==='#alerts'){events.open=true;events.scrollIntoView()}
const AR={open:'لم يبدأ',working:'قيد العمل',waiting:'بانتظار قطعة',stopped:'Stop Job',pending006:'ينتظر 006',closed:'مغلق'};
const shown=feq?d.orders.filter(o=>o.rig===fsite&&o.eq===feq):d.orders;
const wo=tab((feq?'QR '+fsite+' | '+feq+' - ':'')+'أوامر الشغل ('+shown.length+')');wo.open=!!feq;if(feq){wo.scrollIntoView();for(const h of main.querySelectorAll('details'))if(h.firstChild.textContent.includes('يومي'))h.open=true}
for(const x of shown){const a=el('article');wo.append(el('hr'),a);line(a,x.rig+' | '+(x.eq||'')+' | '+x.text+' | '+(x.voided?'معكوس':x.draft&&!x.approved?(x.rejected?'مرفوضة':'مسودة تنتظر 006'):AR[x.state]));
 line(a,'إصلاح '+x.work+' س | انتظار '+x.wait+' س'+(x.loto?' | قفل '+x.loto.lock+': '+x.loto.points+' | HES '+(x.hes?'✓':'✗')+' | TP/NTP '+(x.lead?'✓':'✗'):'')+(x.energized?' | أعيدت الطاقة':'')+(x.paperText?' | ورقي: '+x.paperText+(x.paper?' ✓ HES':' (ينتظر HES)'):''));
 for(const v of x.events)line(a,v.at.slice(0,16)+' | '+v.by+' | '+v.e+(v.note?' | '+v.note:''));
 if(x.hasPaper)photoButton(a,'صورة التصريح','elec=paper&wo='+encodeURIComponent(x.code));
 printButton(a,'طباعة أمر الشغل / LOTO',()=>printOrder(x));
 if(x.voided||x.state==='closed')continue;
 const step=(label,s,more)=>act(a,label,()=>({action:'elec-wo',ref:x.code,step:s,...more()}));
 if(x.draft&&!x.approved){if(d.boss&&!x.rejected){const n=field(a,'السبب');for(const [k,v] of [['اعتماد المسودة','approve'],['رفض','reject']])act(a,k,()=>({action:'elec-act',ref:x.code,act:v,note:n.value}))}continue}
 if(d.role==='HES'){if(x.loto&&!x.hes)step('تأكيد HES للعزل','hes',()=>({}));if(x.hasPaper&&!x.paper)step('تأكيد التصريح الورقي','paper-ok',()=>({}))}
 if((d.role==='TP'||d.role==='NTP')&&x.loto&&!x.lead)step('تأكيد TP/NTP','lead',()=>({}));
 if(d.boss&&x.state==='pending006'){if(x.part.why)line(a,'استثناء: '+x.part.why);step('اعتماد الإغلاق','waive',()=>({}))}
 if(d.boss&&x.rig==='BASE'&&x.loto&&!x.hes)step('تصريح BASE','base-ok',()=>({}))
 if(!['ELEC','HES','TP','NTP'].includes(d.role))continue;
 const n=field(a,'ملاحظة / سبب / العمل المنفذ'),note=()=>({note:n.value});
 if(['working','waiting'].includes(x.state))step('Stop Job','stop',note);
 if(d.role!=='ELEC')continue;
 if(x.hazard&&x.state!=='working'&&x.state!=='pending006'){const lock=field(a,'رقم القفل'),points=field(a,'نقاط العزل'),tbt=el('input',{type:'checkbox'}),l=el('label',{textContent:'Test-Before-Touch تم '});l.append(tbt);a.append(el('br'),l);step('تسجيل LOTO (أونلاين فقط)','loto',()=>({lock:lock.value,points:points.value,tbt:tbt.checked}))}
 if(x.state==='open')step('بدء العمل','start',note);
 if(['waiting','stopped'].includes(x.state))step('استئناف','resume',note);
 if(x.event&&x.type==='BLACKOUT'&&!x.paper){const h=el('details');h.append(el('summary',{textContent:'PTW طوارئ ورقي (Paper Job)'}));a.append(h);const ptw=field(h,'رقم التصريح الورقي'),who=field(h,'الموقعون HES و TP/NTP'),time=field(h,'وقت إعادة الطاقة','datetime-local'),f=field(h,'صورة التصريح','file');f.accept='image/*';
  h.append(el('br'),el('button',{textContent:'رفع (يحفظ على الجهاز لو ما فيش نت)',onclick:async()=>{try{if(!time.value)throw 0;await queue({action:'elec-paper',ref:x.code,ptw:ptw.value,signers:who.value,reenergized:new Date(time.value).toISOString(),photo:await shrink(f.files[0])})}catch{out.textContent='أكمل الوقت والصورة'}}}))}
 if(x.state!=='working')continue;
 step('بانتظار قطعة','wait',note);if(x.loto)step('إعادة الطاقة Re-energize','energize',note);
 const part=select(a,[['','القطعة المستبدلة؟'],['none','ما استبدلتش قطعة'],['replaced','استبدلت: التالفة للرابش ثم 013'],['exception','استثناء (يحتاج 006)']]),item=select(a,d.items),qty=field(a,'الكمية','number'),why=field(a,'سبب الاستثناء'),rca=field(a,x.needRca?'RCA (إلزامي)':'RCA');
 const eqid=x.eq?null:field(a,'رقم المعدة (إلزامي للإغلاق)');
 step('إغلاق','close',()=>({equipment:eqid?eqid.value:x.eq,note:n.value,part:part.value,item:item.value,qty:qty.value,why:why.value,rca:rca.value}))}
if(d.refs.length){const t=tab('إحالات الميكانيكا ('+d.refs.length+')');for(const x of d.refs){line(t,x.eq+' | '+x.text+' | '+x.note);if(x.photo)photoButton(t,'الصورة','mech=1&photo='+encodeURIComponent(x.photo))}}
if(d.assets.length){const t=tab('سجل الأصول');for(const x of d.assets){const a=el('details');a.append(el('summary',{textContent:x.rig+' | '+x.eq}));t.append(a);line(a,'أوامر '+x.orders+' | MTTR '+(x.mttr??'-')+' س | انتظار '+(x.waiting??'-')+' س | MTBF '+(x.mtbf??'-')+' س');line(a,'BOM: '+(x.bom.join('، ')||'-'));a.append(el('button',{textContent:'رمز QR',onclick:e=>{const draw=()=>{const q=qrcode(0,'M');q.addData(location.origin+'/elec#eq='+encodeURIComponent(x.rig+':'+x.eq));q.make();e.target.after(el('br'),el('img',{src:q.createDataURL(5,8),alt:x.eq}),el('div',{textContent:x.rig+' | '+x.eq}));e.target.disabled=true};if(window.qrcode)return draw();document.body.append(el('script',{src:'/qr.js',onload:draw}))}}));for(const h of x.history)line(a,h)}}
if(d.boss){const t=tab('BOM كهربائي'),r=select(t,[...Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0')),'BASE'].map(v=>[v,v])),eq=field(t,'المعدة'),item=select(t,d.items),qty=field(t,'الكمية (0 = تعطيل)','number');act(t,'حفظ',()=>({action:'elec-bom',rig:r.value,equipment:eq.value,item:item.value,qty:qty.value}))}
if(d.overdue.length){const t=tab('متأخرة: '+d.overdue.length);for(const x of d.overdue)line(t,x)}
if(d.role==='ELEC')for(const [l,v] of Object.entries(d.lists)){const t=tab(v.name+' - '+d.rig),f=el('form'),inputs={};t.append(f);
 for(const i of v.items){const label=el('label',{textContent:i.label+(i.t==='num'?' ['+i.min+' - '+i.max+']':'')+' | السابقة: '+(d.previous[l+'.'+i.k]||'لا توجد')+' '});
  const n=i.t==='ok'?el('select'):el('input',{type:i.t==='num'?'number':'text',step:'any'});if(i.t==='ok')n.append(new Option('اختر',''),new Option('سليم','ok'),new Option('غير سليم','bad'));
  n.required=true;label.append(n);f.append(el('p'));f.lastChild.append(label);inputs[i.k]=n}
 const note=el('input',{placeholder:'ملاحظة'});f.append(note,el('button',{textContent:'حفظ القائمة'}));
 f.onsubmit=async e=>{e.preventDefault();try{write([...read(),{body:{action:'elec-check',op:crypto.randomUUID(),rig:d.rig,list:l,note:note.value,recorded_at:new Date().toISOString(),values:Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,n.value]))}}])}catch{out.textContent='تعذر الحفظ على الجهاز';return}
  f.reset();out.textContent='حفظت على الجهاز، جارٍ الإرسال';paint();window.scrollTo(0,0);if(await sync())setTimeout(()=>location.reload(),2500)}}
const state=x=>x.voided?'معكوس':x.approved?'معتمد':x.rejected?'مرفوض':'بانتظار 006';
const rows=(title,list,text)=>{const t=tab(title+' ('+list.length+')');for(const x of list){const a=el('article');t.append(a);line(a,text(x)+' | '+state(x));for(const h of x.acts)line(a,h.at.slice(0,16)+' | '+h.by+' | '+h.act+' | '+h.note);
  if(x.list==='M'||x.list==='BM')printButton(a,'طباعة بطاقة الفحص',()=>printCard(x));
  const undo=!x.voided&&(d.boss||(d.rig&&x.values&&!x.approved&&!x.rejected)),decide=d.boss&&!x.voided&&!x.approved&&!x.rejected;if(!undo&&!decide)continue;
  const n=el('input',{placeholder:'السبب'});a.append(n);const body=k=>()=>({action:'elec-act',ref:x.code,act:k,note:n.value});
  if(decide){act(a,'اعتماد',body('approve'));act(a,'رفض',body('reject'))}if(undo)act(a,'قيد عكسي',body('void'));a.append(el('hr'))}};
rows('السجلات',d.records,x=>x.rig+' | '+d.lists[x.list].name+' | سجل '+x.recorded_at.slice(0,16)+' | وصل '+x.synced_at.slice(0,16)+(x.flags.length?' | تنبيه: '+x.flags.join('، '):'')+(x.note?' | '+x.note:''));
if(d.boss){const m=tab('الميكانيكا (عرض)');for(const x of d.mech)line(m,x);
 const t=tab('الحدود والفترات'),s=el('select'),min=el('input',{type:'number',step:'any',placeholder:'أدنى'}),max=el('input',{type:'number',step:'any',placeholder:'أقصى'}),hours=el('input',{type:'number',placeholder:'أو فترة التأخر بالساعات'});
 for(const [l,v] of Object.entries(d.lists))for(const i of v.items)if(i.t==='num')s.append(new Option(v.name+' | '+i.label+' ['+i.min+' - '+i.max+']',l+'.'+i.k));
 for(const [l,v] of Object.entries(d.lists))s.append(new Option('فترة '+v.name+' = '+v.hours+' ساعة',l+'.'));
 t.append(s,min,max,hours);act(t,'حفظ',()=>({action:'elec-limit',item:s.value,min:min.value,max:max.value,hours:hours.value}))}
})();
