(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?dash=1',main=document.querySelector('main');
const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});const d=r.ok?await r.json():{},out=el('p');main.append(out);
const card=(text,box=main)=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';a.append(el('div',{textContent:text}));box.append(a);return a};
const go=(href,text,box=main)=>{const a=el('a',{href,textContent:text});a.style.cssText='display:inline-block;background:#26384B;color:#fff;border-radius:6px;padding:9px 12px;margin:4px';box.append(a)};
// electrical card for 006, 001 and 002: no prices or stock in this data
const elecCard=async()=>{try{const res=await fetch('/api/rig-records/wh?elec=alerts',{credentials:'same-origin',cache:'no-store'});if(!res.ok)return false;const open=(await res.json()).events;
 const a=card(open.length?'🚨 بلاغ Blackout / Rig-Down نشط: '+open.length:'الكهرباء: لا يوجد Blackout أو Rig-Down نشط');
 for(const e of open)a.append(el('div',{textContent:'🚨 '+e.rig+' | '+(e.type==='blackout'?'Blackout':'Rig-Down')+' | '+(e.eq||'')+' '+e.text+' | '+new Date(e.at).toLocaleString('en-GB',{timeZone:'Africa/Tripoli',dateStyle:'short',timeStyle:'short'})}));
 go('/elec#alerts','فتح الكهرباء',a);return true}catch{return false}};
// open serious incidents for 001, 002 and the HSE office (003)
const hseCard=async()=>{try{const res=await fetch('/api/rig-records/wh?site=1&hse=alerts',{credentials:'same-origin',cache:'no-store'});if(!res.ok)return false;const open=(await res.json()).alerts;
 const res2=async()=>{const j=await (await fetch('/api/rig-records/wh?site=1&hse=alerts',{credentials:'same-origin',cache:'no-store'})).json();return [...(j.ptwLate||[]).map(p=>'⚠ PTW منتهي غير مغلق: '+p.rig+' | '+p.place),...(j.jmpLate||[]).map(x=>'⚠ رحلة تجاوزت ETA: '+x.rig+' | '+x.driver+' | '+x.route)]};
 const a=card(open.length?'🚨 حوادث مفتوحة: '+open.length:'السلامة: لا توجد حوادث مفتوحة');for(const x of open)a.append(el('div',{textContent:'🚨 '+x.rig+' | '+x.cls+' | '+x.desc}));const late=await res2();for(const t of late)a.append(el('div',{textContent:t}));go('/site','فتح سجلات السلامة',a);return true}catch{return false}};
const moveCard=async()=>{try{if(!d.role&&!r.ok)return false;const res=await fetch('/api/rig-records/wh?drl=1&crew=1',{credentials:'same-origin',cache:'no-store'});if(!res.ok)return false;const j=await res.json();if(j.rig)return false;
 const act=j.moves.filter(m=>m.state==='active');if(!act.length)return false;const a=card('🚚 خطط نقل حفارات نشطة: '+act.length);
 for(const m of act)a.append(el('div',{textContent:(m.late?'⚠ ':'')+m.rig+' | '+m.from+' → '+m.to+' | الهدف '+m.target}));go('/crew','فتح خطط النقل',a);return true}catch{return false}};
await moveCard();
const poCard=async()=>{try{const res=await fetch('/api/rig-records/wh?dash=po',{credentials:'same-origin',cache:'no-store'});if(!res.ok)return false;const list=(await res.json()).overdue;if(!list.length)return false;
 const a=card('⚠ أوامر شراء متأخرة التوريد: '+list.length);a.style.borderColor='#B91C1C';for(const o of list)a.append(el('div',{textContent:o.no+' | '+o.supplier+' | '+o.item+' | متأخر '+o.days+' يوم'}));go('/buy','فتح المشتريات',a);return true}catch{return false}};
const poShown=await poCard();
const hseShown=await hseCard();
if(!r.ok){if(!await elecCard()&&!hseShown&&!poShown&&!(await fetch('/api/rig-records/wh?dash=notes',{credentials:'same-origin',cache:'no-store'})).ok&&!(await fetch('/api/rig-records/wh?dash=supply',{credentials:'same-origin',cache:'no-store'})).ok)main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
if(!['014','016'].includes(d.role))await elecCard();
if(d.vehicles){
 for(const x of d.vehAlerts){const a=card((x.late?'🚨 ':'⚠ ')+x.text);if(x.late){a.style.borderColor='#B91C1C';a.style.color='#B91C1C'}}
 const box=el('details');box.append(el('summary',{textContent:'سجل المركبات ('+d.vehicles.length+')'}));box.style.padding='10px 0';main.append(box);
 const inputs={},form=el('div');let opId='',sent='';
 const add=(key,label,node)=>{const w=el('label',{textContent:label});w.style.display='block';node.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';w.append(node);form.append(w);inputs[key]=node};
 const pick=map=>{const s=el('select');for(const [k,n] of Object.entries(map))s.append(new Option(n,k));return s};
 if(d.role==='014'){
  add('plate','رقم اللوحة / الكود',el('input'));add('type','النوع',pick(d.vtype));add('status','الحالة',pick(d.vstat));add('location','الموقع الحالي',el('input'));
  add('licExp','انتهاء الرخصة',el('input',{type:'date'}));add('insExp','انتهاء التأمين',el('input',{type:'date'}));add('km','قراءة العداد (km)',el('input',{type:'number'}));
  add('svcDate','الصيانة القادمة (تاريخ)',el('input',{type:'date'}));add('svcKm','أو الصيانة القادمة عند (km)',el('input',{type:'number'}));add('everyKm','فترة الوقائية كل (km) - اختياري',el('input',{type:'number'}));add('everyDays','فترة الوقائية كل (يوم) - اختياري',el('input',{type:'number'}));add('note','سبب التعديل (للمركبة المسجلة)',el('input'));
  const save=el('button',{textContent:'حفظ المركبة',onclick:async()=>{save.disabled=true;
   const body=JSON.stringify({action:'fleet-vehicle',...Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,n.value]))});
   if(body!==sent){sent=body;opId=crypto.randomUUID()} // same id only when the same request got no answer
   try{const res=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Op-Id':opId,'X-Recorded-At':new Date().toISOString()},body}),j=await res.json();sent='';out.textContent=res.ok?j.ok:j.error;window.scrollTo(0,0);if(res.ok)setTimeout(()=>location.reload(),1200);else save.disabled=false}
   catch{out.textContent='انقطع الاتصال. أعد الضغط على حفظ';save.disabled=false}}});
  save.style.cssText='padding:9px 12px;margin:4px';form.append(save);box.append(form);
 }
 for(const v of d.vehicles){const a=card(v.plate+' | '+d.vtype[v.type]+' | '+d.vstat[v.status]+' | '+v.location+' | '+v.km+' km | رخصة '+v.licExp+' | تأمين '+v.insExp+' | صيانة '+[v.svcDate,v.svcKm?v.svcKm+' km':''].filter(Boolean).join(' / '),box);
  if(d.role==='014'){const b=el('button',{textContent:'تعديل',onclick:()=>{for(const [k,n] of Object.entries(inputs))n.value=k==='note'?'':(k==='svcKm'||k.startsWith('every'))&&!v[k]?'':v[k];form.scrollIntoView()}});a.append(b)}}
}
if(d.vehicles){
 const write=d.role==='014',nowT=()=>new Date(Date.now()+72e5).toISOString().slice(0,16);let opId='',sent='';
 const send=async(btn,data)=>{btn.disabled=true;const body=JSON.stringify(data);if(body!==sent){sent=body;opId=crypto.randomUUID()}
  try{const res=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Op-Id':opId,'X-Recorded-At':new Date().toISOString()},body}),j=await res.json();if(res.status<500)sent='';out.textContent=res.ok?j.ok:j.error;window.scrollTo(0,0);if(res.ok)setTimeout(()=>location.reload(),1800);else btn.disabled=false}
  catch{out.textContent='انقطع الاتصال. أعد الضغط';btn.disabled=false}};
 const node=(box,label,n)=>{const w=el('label',{textContent:label});w.style.display='block';n.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';w.append(n);box.append(w);return n};
 const inp=(box,label,type='text',value='')=>node(box,label,el('input',{type,value}));
 const sel=(box,label,pairs)=>{const s=el('select');for(const [k,n] of pairs)s.append(new Option(n,k));return node(box,label,s)};
 const btn=(box,text,fn)=>{const b=el('button',{textContent:text});b.style.cssText='padding:9px 12px;margin:4px';b.onclick=()=>fn(b);box.append(b)};
 const sect=title=>{const h=el('details');h.style.padding='10px 0';h.append(el('summary',{textContent:title}));main.append(h);return h};
 const plates=d.vehicles.map(v=>[v.plate,v.plate+' | '+d.vtype[v.type]]);
 const bar=el('div');main.append(bar);const fFrom=inp(bar,'من تاريخ','date'),fTo=inp(bar,'إلى تاريخ','date'),inRange=v=>(!fFrom.value||v>=fFrom.value)&&(!fTo.value||v<=fTo.value);
 const k=d.kpi,list=a=>a.map(([n,v])=>n+' = '+v).join(' ، ')||'لا يوجد';
 const kc=card('📊 مؤشرات '+k.month+' | جاهزية الأسطول '+(k.total?Math.round(k.active/k.total*100)+'% ('+k.active+'/'+k.total+')':'—'));
 kc.append(el('div',{textContent:'رحلات مكتملة لكل سائق: '+list(k.drivers)}),el('div',{textContent:'وقود كل مركبة (L): '+list(k.litres)}));
 const fb=sect('سجل الوقود والصيانة ('+d.fuel.length+')');
 if(write){const p=sel(fb,'المركبة',plates),dt=inp(fb,'التاريخ','date',nowT().slice(0,10)),ty=sel(fb,'النوع',Object.entries(d.ltype)),km=inp(fb,'قراءة العداد (km)','number'),l=inp(fb,'كمية الوقود (L)','number'),n=inp(fb,'ملاحظات'),nk=inp(fb,'للوقائية: الموعد القادم km (اختياري)','number'),nd=inp(fb,'للوقائية: الموعد القادم تاريخ (اختياري)','date');
  btn(fb,'تسجيل القيد',b=>send(b,{action:'fleet-log',plate:p.value,date:dt.value,type:ty.value,km:km.value,litres:l.value,note:n.value,nextKm:nk.value,nextDate:nd.value}))}
 const ftext=x=>[x.date,x.plate,d.ltype[x.type],x.km+' km',x.litres?x.litres+' L':'',x.note,x.voided?'ملغى: '+x.voided:''];
 const fStat=sel(fb,'فلتر الحالة',[['','الكل'],['ok','ساري'],['void','ملغى']]),fList=el('div');fb.append(fList);
 const fuelShown=()=>d.fuel.filter(x=>inRange(x.date)&&(!fStat.value||(fStat.value==='void')===!!x.voided));
 const tb=sect('الرحلات ('+d.trips.filter(t=>t.state==='scheduled'||t.state==='enroute').length+' مفتوحة)');
 if(write){const p=sel(tb,'المركبة',plates),dr=inp(tb,'السائق'),f=inp(tb,'من'),t=inp(tb,'إلى'),mv=sel(tb,'خطة Rig Move (اختياري)',[['','بدون'],...d.rmoves.filter(m=>m.state==='active').map(m=>[m.code,m.text])]),dp=inp(tb,'موعد المغادرة','datetime-local'),n=inp(tb,'ملاحظات');
  btn(tb,'جدولة الرحلة',b=>send(b,{action:'fleet-trip',plate:p.value,driver:dr.value,from:f.value,to:t.value,move:mv.value,departAt:dp.value,note:n.value}))}
 const move=c=>c?(d.rmoves.find(m=>m.code===c)?.text||c):'';
 const ttext=t=>[t.plate,t.driver,t.from+' ← '+t.to,d.tstat[t.state],'مغادرة '+t.departAt.replace('T',' '),t.arriveAt?'وصول '+t.arriveAt.replace('T',' '):'',t.km?t.km+' km':'',move(t.move),t.note,t.order?'أمر شحن '+t.order:''];
 const tStat=sel(tb,'فلتر الحالة',[['','الكل'],...Object.entries(d.tstat)]),tList=el('div');tb.append(tList);
 const tripsShown=()=>d.trips.filter(t=>inRange(t.departAt.slice(0,10))&&(!tStat.value||t.state===tStat.value));
 const mb=sect('خطط Rig Move ('+d.rmoves.length+')'),mStat=sel(mb,'فلتر الحالة',[['','الكل'],...Object.entries(d.mstat)]),mList=el('div');mb.append(mList);
 const movesShown=()=>d.rmoves.filter(m=>inRange(m.start)&&(!mStat.value||m.state===mStat.value));
 const db=sect('سجل السائقين ('+d.drivers.length+')');
 if(write){const nm=inp(db,'اسم السائق'),no=inp(db,'رقم رخصة القيادة'),le=inp(db,'انتهاء الرخصة','date'),de=inp(db,'انتهاء القيادة الدفاعية DDC','date'),me=inp(db,'انتهاء الفحص الطبي','date'),st=sel(db,'الحالة',[['active','نشط'],['stopped','موقوف']]),why=inp(db,'سبب التعديل (للسائق المسجل)');
  btn(db,'حفظ السائق',b=>send(b,{action:'fleet-driver',name:nm.value,licNo:no.value,licExp:le.value,ddcExp:de.value,medExp:me.value,status:st.value,note:why.value}));
  d.fillDriver=x=>{nm.value=x.name;no.value=x.licNo;le.value=x.licExp;de.value=x.ddcExp;me.value=x.medExp;st.value=x.status;why.value='';db.scrollIntoView()}}
 for(const x of d.drivers){const a=card(x.name+' | رخصة '+x.licNo+' حتى '+x.licExp+' | DDC '+x.ddcExp+' | طبي '+x.medExp+(x.status==='stopped'?' | موقوف':''),db);if(write)btn(a,'تعديل',()=>d.fillDriver(x))}
const drawTrips=()=>{tList.replaceChildren();
 for(const t of tripsShown()){const a=card([...ttext(t),t.check?'فحص قبل الرحلة: '+(Object.values(t.check).includes('bad')?'ملاحظات غير حرجة':'سليم'):'',t.failed?'محاولات فحص فاشلة: '+t.failed:''].filter(Boolean).join(' | '),tList);if(!write||t.order||t.state==='completed'||t.state==='cancelled')continue;
  const n=inp(a,'ملاحظة / سبب الإلغاء'),up=(b,extra)=>send(b,{action:'fleet-trip-update',code:t.code,note:n.value,...extra});
  if(t.state==='scheduled'){const dp=inp(a,'وقت المغادرة الفعلي','datetime-local',nowT());const ck=Object.entries(d.pre).map(([k,name])=>[k,sel(a,name,[['','اختر'],['ok','سليم'],['bad','فاشل']])]);btn(a,'انطلقت',b=>up(b,{state:'enroute',departAt:dp.value,check:Object.fromEntries(ck.map(([k,s])=>[k,s.value]))}))}
  else{const ar=inp(a,'وقت الوصول','datetime-local',nowT()),km=inp(a,'المسافة (km)','number');btn(a,'وصلت',b=>up(b,{state:'completed',arriveAt:ar.value,km:km.value}))}
  btn(a,'إلغاء الرحلة',b=>up(b,{state:'cancelled'}))}
 };
 // print report: only #frep is printed
 const sheet=new CSSStyleSheet();sheet.replaceSync('#frep{display:none}@media print{body>*:not(#frep){display:none!important}#frep{display:block;direction:rtl;color:#000;background:#fff;font-size:11px}#frep table{width:100%;border-collapse:collapse;margin-bottom:12px}#frep th,#frep td{border:1px solid #000;padding:3px;text-align:right}#frep tr{break-inside:avoid}}');
 document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
 const rep=el('div',{id:'frep'});document.body.append(rep);
 const table=(title,cols,list)=>{rep.append(el('h3',{textContent:title+' ('+list.length+')'}));const t=el('table');for(const [i,row] of [cols,...list].entries()){const tr=el('tr');for(const c of row)tr.append(el(i?'td':'th',{textContent:c??''}));t.append(tr)}rep.append(t)};
 const drawReport=()=>{rep.replaceChildren();
 rep.append(el('h2',{textContent:'تقرير النقل | '+nowT().replace('T',' ')+(fFrom.value||fTo.value?' | الفترة '+(fFrom.value||'…')+' إلى '+(fTo.value||'…'):'')}));
 table('المركبات',['اللوحة','النوع','الحالة','الموقع','km','الرخصة','التأمين','الصيانة','L/100km'],d.vehicles.map(v=>[v.plate,d.vtype[v.type],d.vstat[v.status],v.location,v.km,v.licExp,v.insExp,[v.svcDate,v.svcKm?v.svcKm+' km':''].filter(Boolean).join(' / '),d.economy[v.plate]?.last??'']));
 table('الرحلات',['اللوحة','السائق','المسار','الحالة','المغادرة','الوصول','km','خطة النقل','ملاحظات'],tripsShown().map(t=>{const x=ttext(t);return [t.plate,t.driver,x[2],x[3],t.departAt.replace('T',' '),t.arriveAt.replace('T',' '),t.km||'',move(t.move),t.note]}));
 table('الوقود والصيانة',['التاريخ','اللوحة','النوع','km','L','ملاحظات','إلغاء'],fuelShown().map(x=>[x.date,x.plate,d.ltype[x.type],x.km,x.litres||'',x.note,x.voided]));
 table('خطط Rig Move',['الحفارة والمسار','الحالة'],movesShown().map(m=>[m.text,d.mstat[m.state]]));
 };
 const drawFuel=()=>{fList.replaceChildren();for(const x of fuelShown()){const a=card(ftext(x).filter(Boolean).join(' | '),fList);if(write&&!x.voided){const n=inp(a,'سبب الإلغاء');btn(a,'قيد عكسي',b=>send(b,{action:'fleet-log-void',code:x.code,note:n.value}))}}};
 const drawMoves=()=>{mList.replaceChildren();for(const m of movesShown())card(m.text+' | '+d.mstat[m.state],mList)};
 const draw=()=>{drawFuel();drawTrips();drawMoves();drawReport()};
 for(const f of [fFrom,fTo,fStat,tStat,mStat])f.onchange=draw;
 draw();
 for(const [plate,u] of Object.entries(d.economy))card(plate+' | استهلاك آخر تعبئة '+u.last+' L/100km',fb);
 btn(main,'🖨 طباعة تقرير النقل',()=>window.print());
}
if(d.role==='014'){go('/mech','عينات زيت الميكانيكا');go('/buy','فحص QI لأصناف FLEET');
 const AR={waiting:'بانتظار التحميل',road:'في الطريق',delivered:'تم التسليم'};
 if(!d.rows.length)card('لا توجد أوامر نقل');
 for(const o of d.rows){const a=card(o.kind+' | '+o.from+' ← '+o.to+' | '+o.ref+' | '+AR[o.status]);for(const c of o.cargo)a.append(el('div',{textContent:c}));
  if(o.status==='delivered'){a.append(el('div',{textContent:o.truck+' | '+o.driver+' | استلم: '+o.signer}));if(o.sign){const i=el('img',{src:o.sign,alt:'توقيع'});i.style.maxWidth='100%';a.append(i)}continue}
  const field=(hint,value)=>{const i=el('input',{placeholder:hint,value});i.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';a.append(i);return i};
  const choose=(label,pairs,value,oldText)=>{const c=el('select');c.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';c.append(new Option(label,''));for(const [k,n] of pairs)c.append(new Option(n,k));c.value=pairs.some(p=>p[0]===value)?value:'';if(oldText&&!c.value)a.append(el('small',{textContent:'مسجل سابقاً: '+oldText}));a.append(c);return c};
  const truck=choose('اختر المركبة',d.vehicles.map(v=>[v.plate,v.plate+' | '+d.vtype[v.type]+' | '+d.vstat[v.status]]),o.truck,o.truck);
  const driver=choose('اختر السائق',d.drivers.map(v=>[v.licNo,v.name+(v.status==='stopped'?' (موقوف)':'')]),o.licNo||d.drivers.find(v=>v.name===o.driver)?.licNo,o.driver);
  a.append(el('small',{textContent:'فحص ما قبل الانطلاق (عند الانطلاق أو تغيير المركبة)'}));
  const ck=Object.entries(d.pre).map(([k,name])=>[k,choose(name,[['ok',name+': سليم'],['bad',name+': فاشل']],'')]);
  const km=el('input',{placeholder:'المسافة km (عند التسليم، اختياري)',type:'number'});km.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';a.append(km);
  const s=el('select');let opId='',sent='';
  for(const k of ['waiting','road','delivered'].slice(['waiting','road','delivered'].indexOf(o.status)))s.append(new Option(AR[k],k));a.append(s);
  const signer=field('اسم المستلم (عند التسليم)',''),pad=el('canvas',{width:300,height:120}),x=pad.getContext('2d');let drawn=false,down=false;
  pad.style.cssText='display:block;border:1px dashed #26384B;background:#fff;touch-action:none;width:300px;height:120px;margin:4px 0';
  const at=e=>{const b=pad.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
  pad.onpointerdown=e=>{down=true;x.beginPath();x.moveTo(...at(e))};pad.onpointerup=pad.onpointerleave=()=>down=false;
  pad.onpointermove=e=>{if(!down)return;x.lineTo(...at(e));x.lineWidth=2;x.stroke();drawn=true};
  a.append(el('small',{textContent:'توقيع المستلم'}),pad);
  const save=el('button',{textContent:'حفظ',onclick:async()=>{if(!confirm('حفظ حالة النقل؟'))return;save.disabled=true;
   const body=JSON.stringify({action:'fleet-update',ref:o.ref,plate:truck.value,licNo:driver.value,km:km.value,check:Object.fromEntries(ck.map(([k,c])=>[k,c.value])),status:s.value,signer:signer.value,sign:drawn?pad.toDataURL('image/png'):''});if(body!==sent){sent=body;opId=crypto.randomUUID()}
   try{const res=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Op-Id':opId,'X-Recorded-At':new Date().toISOString()},body}),j=await res.json();if(res.status<500)sent='';out.textContent=res.ok?j.ok:j.error;window.scrollTo(0,0);if(res.ok)setTimeout(()=>location.reload(),1200);else save.disabled=false}
   catch{out.textContent='انقطع الاتصال';save.disabled=false}}});
  const clear=el('button',{textContent:'مسح التوقيع',onclick:()=>{x.clearRect(0,0,300,120);drawn=false}});save.style.cssText=clear.style.cssText='padding:9px 12px;margin:4px';a.append(save,clear)}
 return}
if(d.role==='016'){go('/approve','اعتماد الطلبات');go('/parts','رابش CAMP');go('/crew','النظافة والأسرّة');
 const red=a=>{a.style.borderColor='#B91C1C';a.style.color='#B91C1C'};
 const line=(a,t)=>a.append(el('div',{textContent:t}));
 const fold=(title,open)=>{const h=el('details',{open}),t=el('summary',{textContent:title});t.style.cssText='padding:10px 0;font-weight:bold';h.append(t);main.append(h);return h};
 const send=async(btn,data)=>{btn.disabled=true;
  try{const res=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':new Date().toISOString()},body:JSON.stringify(data)}),j=await res.json();out.textContent=res.ok?j.ok:j.error;window.scrollTo(0,0);if(res.ok)setTimeout(()=>location.reload(),1200);else btn.disabled=false}
  catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';btn.disabled=false}};
 // per-rig alerts
 const rigs=d.sites.filter(s=>s.rig),missing=rigs.filter(s=>!s.pobToday).map(s=>s.site);
 if(missing.length)red(card('🚨 POB اليوم غير مسجل: '+missing.join('، ')));
 const al=fold('تنبيهات الحفارات '+d.today,true);
 for(const s of rigs){const m=s.meals,a=card(s.site+' | POB '+(s.pobToday?s.pob:'اليوم غير مسجل'+(s.pob==='-'?'':' (آخر '+s.pob+')')),al);
  line(a,m?'فطور '+m.breakfast+' | غداء '+m.lunch+' | عشاء '+m.dinner+' | ليل '+m.night+' | مقيمين '+m.residents:'لا يوجد سجل وجبات اليوم');
  if(s.over)line(a,'⚠ الوجبات أو المقيمين أكثر من POB');
  for(const x of s.low)line(a,'⚠ تحت حد الطلب: '+x);
  if(!s.pobToday||s.over||s.low.length)red(a)}
 // open camp notes and faults
 const rp=fold('بلاغات وملاحظات المخيم المفتوحة ('+d.reports.length+')',true);if(!d.reports.length)card('لا توجد بلاغات مفتوحة',rp);
 for(const r of d.reports){const a=card(r.rig+' | '+String(r.at).slice(0,10)+' | '+(r.fault?'عطل ← '+r.to.join('، ')+(r.progress?' | قيد التنفيذ':''):'ملاحظة / احتياج')+' | '+r.equipment+' | '+r.text,rp);
  for(const l of r.log)a.append(el('small',{textContent:l,style:'display:block'}));
  const n=el('input',{placeholder:'ملاحظة (إلزامية)'});n.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';a.append(n);
  for(const [text,action] of [['إضافة ملاحظة','camp-note'],['إغلاق','camp-close']]){const b=el('button',{textContent:text,onclick:()=>{if(!n.value.trim()){out.textContent='اكتب الملاحظة';window.scrollTo(0,0);return}if(confirm(text+'؟'))send(b,{action,code:r.code,note:n.value})}});b.style.cssText='padding:9px 12px;margin:4px';a.append(b)}}
 // requests after approval
 const AR={Approved:'معتمد، لم يشحن',Picked:'جُهز، لم يخرج',['In Transit']:'في الطريق',Received:'مستلم',Disputed:'فيه فرق',Closed:'مغلق'};
 const rq=fold('متابعة طلبات المخيمات ('+d.requests.length+')',false);if(!d.requests.length)card('لا توجد طلبات',rq);
 if(d.unchecked)line(rq,'لم تفحص '+d.unchecked+' طلبات (الأقدم أو طلبات مخازن)');
 for(const t of d.requests){const a=card(t.rig+' | '+t.name+' | '+(AR[t.state]||t.state)+' | طلب '+t.by,rq);let diff=t.state==='Disputed';
  for(const l of t.lines){const unsent=l.sent===null?0:l.asked-l.sent;
   line(a,l.label+' | مطلوب '+l.asked+' | مشحون '+(l.sent??'-')+' | مستلم '+(l.got??'-'));
   const gap=[unsent>0?'لم يشحن '+unsent:'',l.short?'ناقص '+l.short:'',l.damaged?'تالف '+l.damaged:''].filter(Boolean).join(' | ');
   if(gap){line(a,'الفرق: '+gap);diff=true}}
  if(diff)red(a)}
 const st=fold('أرصدة CAMP / PPE',false);
 for(const s of d.sites){const h=el('details'),t=el('summary',{textContent:s.site+' | أصناف '+s.stock.length});t.style.padding='6px 0';h.append(t,...s.stock.map(x=>el('div',{textContent:x})));st.append(h)}return}
card('قيمة المخزون '+d.value+' LYD | أوامر شراء مفتوحة '+d.openPo+' LYD'+(d.unpriced?' | أرصدة بدون سعر: '+d.unpriced:''));
main.append(el('h3',{textContent:'بانتظار قرارك ('+d.waiting.length+')'}));for(const w of d.waiting)go(w.link,'فتح',card(w.text));
main.append(el('h3',{textContent:'المواقع'}));
for(const s of d.sites){const a=card(s.site+' | قيمة '+s.value+' LYD');a.append(el('div',{textContent:'طوارئ مفتوحة '+s.emergencies+' (متأخرة '+s.late+') | تذاكر '+s.disputes+' | إتلاف C '+s.destroy+' | تحت الحد '+s.low+' | راكد '+s.idle}));if(s.late||s.disputes)a.style.borderColor='#B91C1C'}
go('/emergency','الطوارئ');go('/tickets','التذاكر');
})();
// exec-a: control tower. The server answers 403 to every code except 001 and 002.
(async()=>{
const url='/api/rig-records/wh?dash=exec',main=document.querySelector('main');
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;d=await r.json()}catch{return}
const el=(t,p={})=>Object.assign(document.createElement(t),p),box=el('section'),out=el('p');
box.style.cssText='padding:0 12px';document.body.insertBefore(box,main);
const LV={red:['أحمر','#B91C1C'],yellow:['أصفر','#B45309'],green:['أخضر','#15803D']},NAMES={'003':'003 السلامة','005':'005 ميكانيكا','006':'006 كهرباء','013':'013 المخزن','014':'014 النقل','016':'016 المخيمات'};
const count=k=>d.rigs.filter(r=>r.level===k).length;
const button=(p,text,fn)=>{const b=el('button',{type:'button',textContent:text,onclick:()=>fn(b)});b.style.cssText='padding:9px 12px;margin:4px';p.append(b);return b};
const put=(p,label,n)=>{const w=el('label',{textContent:label});w.style.display='block';n.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';w.append(n);p.append(w);return n};
const options=(label,pairs)=>{const s=el('select');s.append(...pairs.map(([v,t])=>new Option(t,v)));return s};
const fold=(title,open)=>{const h=el('details',{open}),s=el('summary',{textContent:title});s.style.cssText='font-weight:bold;padding:10px 0';h.append(s);box.append(h);return h};
box.append(el('h3',{textContent:'برج المراقبة | '+d.today+' | أحمر '+count('red')+' · أصفر '+count('yellow')+' · أخضر '+count('green')}),out);
const table=el('table');table.style.cssText='width:100%;border-collapse:collapse';
const detail=el('article');detail.style.cssText='border:2px solid #26384B;border-radius:8px;padding:8px;margin:8px 0';detail.hidden=true;
const show=r=>{detail.hidden=false;detail.replaceChildren(el('h3',{textContent:r.rig+' | '+LV[r.level][0]}));
 for(const x of r.reasons)detail.append(el('div',{textContent:'• '+x}));
 for(const [title,lines] of r.sections){detail.append(el('h4',{textContent:title}));for(const x of lines.length?lines:['لا يوجد'])detail.append(el('div',{textContent:x}))}
 for(const n of d.notes.filter(n=>n.to===r.rig))detail.append(el('div',{textContent:'📌 '+n.text+' | استحقاق '+n.due}));
 detail.scrollIntoView()};
for(const r of d.rigs){const tr=el('tr'),name=el('td'),state=el('td',{textContent:LV[r.level][0]}),why=el('td',{textContent:r.reasons.join(' | ')||'-'});
 button(name,r.rig,()=>show(r));state.style.cssText='background:'+LV[r.level][1]+';color:#fff;text-align:center;padding:4px';
 for(const c of [name,state,why]){c.style.border='1px solid #DCE0E5';tr.append(c)}table.append(tr)}
box.append(table,detail);
const form=fold('ملاحظة / توجيه جديد');
const to=put(form,'إلى',options('إلى',d.targets.map(t=>[t,NAMES[t]||t]))),pr=put(form,'الأولوية',options('الأولوية',Object.entries(d.priorities))),due=put(form,'موعد الاستحقاق',el('input',{type:'date',min:d.today,value:d.today})),text=put(form,'النص',el('textarea',{rows:3,maxLength:500}));
form.append(el('small',{textContent:'لا تعدل ولا تحذف بعد الحفظ. تظهر لـ 001 و002 فقط.',style:'display:block'}));
button(form,'حفظ الملاحظة',async b=>{if(!text.value.trim()||!due.value){out.textContent='أكمل النص والموعد';return}if(!confirm('حفظ؟ لا يمكن التعديل بعدها'))return;b.disabled=true;
 try{const r=await fetch('/api/rig-records/wh?dash=1',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':new Date().toISOString()},body:JSON.stringify({action:'exec-note',to:to.value,priority:pr.value,due:due.value,text:text.value})}),j=await r.json();out.textContent=r.ok?j.ok:j.error;out.scrollIntoView();if(r.ok)setTimeout(()=>location.reload(),1200);else b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}});
const log=fold('سجل الملاحظات ('+d.notes.length+' | بانتظار الاطلاع '+d.notes.filter(n=>n.needsAck&&!n.ack).length+')');
const ackText=n=>!n.needsAck?'':n.ack?' | ✅ تم الاطلاع '+new Date(n.ack.at).toLocaleString('en-GB',{timeZone:'Africa/Tripoli',dateStyle:'short',timeStyle:'short'})+(n.ack.reply?' | الرد: '+n.ack.reply:''):' | ⏳ بانتظار الاطلاع';
const noteText=n=>(NAMES[n.to]||n.to)+' | '+d.priorities[n.priority]+' | استحقاق '+n.due+(n.late?' (فات الموعد)':'')+' | '+n.text+' | كتبها '+n.by+' '+new Date(n.at).toLocaleString('en-GB',{timeZone:'Africa/Tripoli',dateStyle:'short',timeStyle:'short'});
for(const n of d.notes){const a=el('article',{textContent:noteText(n)+ackText(n)});a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';log.append(a)}
// print: only #exrep reaches paper, and only after this button
const sheet=new CSSStyleSheet();sheet.replaceSync('#exrep{display:none}@media print{body.exec-print>*:not(#exrep){display:none!important}body.exec-print>#exrep{display:block!important;direction:rtl;color:#000;background:#fff;font-size:11px}#exrep table{width:100%;border-collapse:collapse}#exrep th,#exrep td{border:1px solid #000;padding:3px;text-align:right}#exrep tr{break-inside:avoid}}');
document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
const rep=el('div',{id:'exrep'}),grid=el('table');
rep.append(el('h2',{textContent:'تقرير حالة الأسطول اليومي | '+d.today}),el('p',{textContent:'أحمر '+count('red')+' · أصفر '+count('yellow')+' · أخضر '+count('green')}),grid);
for(const [i,row] of [['الموقع','الحالة','الأسباب','POB','آخر DDR'],...d.rigs.map(r=>[r.rig,LV[r.level][0],r.reasons.join(' | '),r.sections[1][1][0]||'-',r.sections[0][1][0]||'-'])].entries()){const tr=el('tr');for(const c of row)tr.append(el(i?'td':'th',{textContent:c}));grid.append(tr)}
rep.append(el('h3',{textContent:'ملاحظات المراجعة'}),...d.notes.slice(0,20).map(n=>el('div',{textContent:noteText(n)+ackText(n)})));
document.body.append(rep);
document.addEventListener('click',()=>document.body.classList.remove('exec-print'),true);
button(box,'🖨 طباعة تقرير الأسطول',()=>{document.body.classList.add('exec-print');window.print()});
})();
// exec-b: notes addressed to this role. The server returns only its own; 001 / 002 and others get 403.
(async()=>{
const url='/api/rig-records/wh?dash=notes',main=document.querySelector('main');
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;d=await r.json()}catch{return}
const el=(t,p={})=>Object.assign(document.createElement(t),p),box=el('section'),out=el('p');
box.style.cssText='padding:0 12px';document.body.insertBefore(box,main);
const when=v=>new Date(v).toLocaleString('en-GB',{timeZone:'Africa/Tripoli',dateStyle:'short',timeStyle:'short'});
const banner=el('h3',{textContent:d.unacked?'📌 توجيهات بانتظار اطلاعك: '+d.unacked:'توجيهات الإدارة: لا يوجد جديد'});if(d.unacked)banner.style.color='#B91C1C';
box.append(banner,out);
const done=el('details'),head=el('summary',{textContent:'المؤكدة ('+(d.notes.length-d.unacked)+')'});head.style.cssText='padding:10px 0';done.append(head);
for(const n of d.notes){const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';
 a.append(el('div',{textContent:d.priorities[n.priority]+' | استحقاق '+n.due+(n.late?' (فات الموعد)':'')+' | من '+n.by+' '+when(n.at)}),el('div',{textContent:n.text}));
 if(n.ack){a.append(el('small',{textContent:'تم الاطلاع '+when(n.ack.at)+(n.ack.reply?' | '+n.ack.reply:'')}));done.append(a);continue}
 if(n.priority==='urgent'||n.late)a.style.borderColor='#B91C1C';
 const reply=el('input',{placeholder:'رد / ملاحظة (اختياري)',maxLength:300});reply.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';
 const b=el('button',{type:'button',textContent:'تأكيد اطلاع',onclick:async()=>{if(!confirm('تأكيد الاطلاع؟'))return;b.disabled=true;
  try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':new Date().toISOString()},body:JSON.stringify({action:'exec-ack',ref:n.code,reply:reply.value})}),j=await r.json();out.textContent=r.ok?j.ok:j.error;out.scrollIntoView();if(r.ok)setTimeout(()=>location.reload(),1200);else b.disabled=false}
  catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}}});
 b.style.cssText='padding:9px 12px;margin:4px';a.append(reply,b);box.append(a)}
if(d.notes.length>d.unacked)box.append(done);
})();
// camp-c: camp alerts, supply coverage and spoilage. RXX-CAMP (own rig), 016 / 001 / 002 (read); others get 403.
(async()=>{
const url='/api/rig-records/wh?dash=supply',main=document.querySelector('main');
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;d=await r.json()}catch{return}
const el=(t,p={})=>Object.assign(document.createElement(t),p),box=el('section'),out=el('p');
box.style.cssText='padding:0 12px';document.body.insertBefore(box,main);
const card=(p,text,bad)=>{const a=el('article',{textContent:text});a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0'+(bad?';border-color:#B91C1C;color:#B91C1C':'');p.append(a);return a};
box.append(el('h3',{textContent:'المخيم'+(d.rig?' '+d.rig:'')+' | تنبيهات: '+d.alerts.length}),out);
for(const x of d.alerts)card(box,'🚨 '+x,true);
const fold=(title,open)=>{const h=el('details',{open}),s=el('summary',{textContent:title});s.style.cssText='font-weight:bold;padding:10px 0';h.append(s);box.append(h);return h};
const put=(p,label,n)=>{const w=el('label',{textContent:label});w.style.display='block';n.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';w.append(n);p.append(w);return n};
const field=(p,label,type)=>put(p,label,el('input',{type:type||'text',step:'any',min:0}));
const select=(p,label,pairs)=>{const s=el('select');s.append(new Option('اختر',''),...pairs.map(([v,t])=>new Option(t,v)));return put(p,label,s)};
const button=(p,text,fn)=>{const b=el('button',{type:'button',textContent:text,onclick:()=>fn(b)});b.style.cssText='padding:9px 12px;margin:4px';p.append(b);return b};
const send=async(b,body)=>{if(!confirm('حفظ؟ لا يعدل بعدها'))return;b.disabled=true;
 try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':new Date().toISOString()},body:JSON.stringify(body)}),j=await r.json();out.textContent=r.ok?j.ok:j.error;out.scrollIntoView();if(r.ok)setTimeout(()=>location.reload(),1200);else b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}};
const cats=Object.entries(d.cats).map(([k,[n,u]])=>[k,n+' ('+u+')']);
const day=p=>{const i=field(p,'التاريخ','date');i.value=i.max=d.today;return i};
if(d.rig){
 const f=fold('قراءة الاستهلاك اليومي'),date=day(f),cat=select(f,'الصنف',cats),qty=field(f,'الكمية المصروفة في اليوم','number'),bal=field(f,'الرصيد المتبقي','number'),note=field(f,'ملاحظة');
 f.append(el('small',{textContent:'للتصحيح: أدخل نفس التاريخ والصنف من جديد، وآخر قراءة هي المعتمدة.',style:'display:block'}));
 button(f,'حفظ القراءة',b=>{if(!date.value||!cat.value||qty.value===''||bal.value===''){out.textContent='أكمل التاريخ والصنف والكمية والرصيد';out.scrollIntoView();return}send(b,{action:'camp-supply',date:date.value,cat:cat.value,qty:qty.value,balance:bal.value,note:note.value})});
 const g=fold('تسجيل تالف / فقد'),when=day(g),kind=select(g,'الصنف',cats),name=field(g,'اسم المادة'),n=field(g,'الكمية','number'),why=select(g,'السبب',Object.entries(d.reasons)),more=field(g,'ملاحظات');
 g.append(el('small',{textContent:'سجل للمتابعة فقط: لا يخصم من المخزون ولا يحل محل تسليم الرابش.',style:'display:block'}));
 button(g,'حفظ التالف / الفقد',b=>{if(!when.value||!kind.value||!name.value.trim()||!(n.value>0)||!why.value){out.textContent='أكمل الصنف والمادة والكمية والسبب';out.scrollIntoView();return}send(b,{action:'camp-loss',date:when.value,cat:kind.value,name:name.value,qty:n.value,reason:why.value,note:more.value})});
}
const cv=fold('الاستهلاك وأيام التغطية ('+d.cover.length+')',true);if(!d.cover.length)card(cv,'لا توجد قراءات');
for(const c of d.cover){const [name,unit]=d.cats[c.cat];
 card(cv,c.rig+' | '+name+' | '+c.date+' | مصروف '+c.qty+' '+unit+' | للفرد '+(c.percap??'- (لا يوجد POB)')+(c.avg===null?' | المتوسط يحتاج 3 قراءات سابقة':' | المتوسط '+c.avg)+' | الرصيد '+c.balance+' | يكفي '+(c.days??'-')+' يوم',c.spike||c.low)}
const ls=fold('سجل التالف والفقد ('+d.losses.length+')');if(!d.losses.length)card(ls,'لا توجد سجلات');
for(const x of d.losses)card(ls,x.rig+' | '+x.date+' | '+d.cats[x.cat][0]+' | '+x.name+' × '+x.qty+' '+d.cats[x.cat][1]+' | '+d.reasons[x.reason]+(x.note?' | '+x.note:'')+' | '+x.by);
})();
