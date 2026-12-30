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
const hseShown=await hseCard();
if(!r.ok){if(!await elecCard()&&!hseShown)main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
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
  add('svcDate','الصيانة القادمة (تاريخ)',el('input',{type:'date'}));add('svcKm','أو الصيانة القادمة عند (km)',el('input',{type:'number'}));add('note','سبب التعديل (للمركبة المسجلة)',el('input'));
  const save=el('button',{textContent:'حفظ المركبة',onclick:async()=>{save.disabled=true;
   const body=JSON.stringify({action:'fleet-vehicle',...Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,n.value]))});
   if(body!==sent){sent=body;opId=crypto.randomUUID()} // same id only when the same request got no answer
   try{const res=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Op-Id':opId,'X-Recorded-At':new Date().toISOString()},body}),j=await res.json();sent='';out.textContent=res.ok?j.ok:j.error;window.scrollTo(0,0);if(res.ok)setTimeout(()=>location.reload(),1200);else save.disabled=false}
   catch{out.textContent='انقطع الاتصال. أعد الضغط على حفظ';save.disabled=false}}});
  save.style.cssText='padding:9px 12px;margin:4px';form.append(save);box.append(form);
 }
 for(const v of d.vehicles){const a=card(v.plate+' | '+d.vtype[v.type]+' | '+d.vstat[v.status]+' | '+v.location+' | '+v.km+' km | رخصة '+v.licExp+' | تأمين '+v.insExp+' | صيانة '+[v.svcDate,v.svcKm?v.svcKm+' km':''].filter(Boolean).join(' / '),box);
  if(d.role==='014'){const b=el('button',{textContent:'تعديل',onclick:()=>{for(const [k,n] of Object.entries(inputs))n.value=k==='note'?'':k==='svcKm'&&!v.svcKm?'':v[k];form.scrollIntoView()}});a.append(b)}}
}
if(d.role==='014'){go('/mech','عينات زيت الميكانيكا');go('/buy','فحص QI لأصناف FLEET');
 const AR={waiting:'بانتظار التحميل',road:'في الطريق',delivered:'تم التسليم'};
 if(!d.rows.length)card('لا توجد أوامر نقل');
 for(const o of d.rows){const a=card(o.kind+' | '+o.from+' ← '+o.to+' | '+o.ref+' | '+AR[o.status]);for(const c of o.cargo)a.append(el('div',{textContent:c}));
  if(o.status==='delivered'){a.append(el('div',{textContent:o.truck+' | '+o.driver+' | استلم: '+o.signer}));if(o.sign){const i=el('img',{src:o.sign,alt:'توقيع'});i.style.maxWidth='100%';a.append(i)}continue}
  const field=(hint,value)=>{const i=el('input',{placeholder:hint,value});i.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';a.append(i);return i};
  const truck=field('رقم الشاحنة',o.truck),driver=field('السائق',o.driver),s=el('select');
  for(const k of ['waiting','road','delivered'].slice(['waiting','road','delivered'].indexOf(o.status)))s.append(new Option(AR[k],k));a.append(s);
  const signer=field('اسم المستلم (عند التسليم)',''),pad=el('canvas',{width:300,height:120}),x=pad.getContext('2d');let drawn=false,down=false;
  pad.style.cssText='display:block;border:1px dashed #26384B;background:#fff;touch-action:none;width:300px;height:120px;margin:4px 0';
  const at=e=>{const b=pad.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
  pad.onpointerdown=e=>{down=true;x.beginPath();x.moveTo(...at(e))};pad.onpointerup=pad.onpointerleave=()=>down=false;
  pad.onpointermove=e=>{if(!down)return;x.lineTo(...at(e));x.lineWidth=2;x.stroke();drawn=true};
  a.append(el('small',{textContent:'توقيع المستلم'}),pad);
  const save=el('button',{textContent:'حفظ',onclick:async()=>{if(!confirm('حفظ حالة النقل؟'))return;save.disabled=true;
   try{const res=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'fleet-update',ref:o.ref,truck:truck.value,driver:driver.value,status:s.value,signer:signer.value,sign:drawn?pad.toDataURL('image/png'):''})}),j=await res.json();out.textContent=res.ok?j.ok:j.error;window.scrollTo(0,0);if(res.ok)setTimeout(()=>location.reload(),1200);else save.disabled=false}
   catch{out.textContent='انقطع الاتصال';save.disabled=false}}});
  const clear=el('button',{textContent:'مسح التوقيع',onclick:()=>{x.clearRect(0,0,300,120);drawn=false}});save.style.cssText=clear.style.cssText='padding:9px 12px;margin:4px';a.append(save,clear)}
 return}
if(d.role==='016'){go('/approve','اعتماد الطلبات');go('/parts','رابش CAMP');
 for(const s of d.sites){const h=el('details'),t=el('summary',{textContent:s.site+' | POB '+s.pob+' | أصناف '+s.stock.length});t.style.padding='10px 0';h.append(t,...s.stock.map(x=>el('div',{textContent:x})));main.append(h)}return}
card('قيمة المخزون '+d.value+' د.ل | أوامر شراء مفتوحة '+d.openPo+' د.ل'+(d.unpriced?' | أرصدة بدون سعر: '+d.unpriced:''));
main.append(el('h3',{textContent:'بانتظار قرارك ('+d.waiting.length+')'}));for(const w of d.waiting)go(w.link,'فتح',card(w.text));
main.append(el('h3',{textContent:'المواقع'}));
for(const s of d.sites){const a=card(s.site+' | قيمة '+s.value+' د.ل');a.append(el('div',{textContent:'طوارئ مفتوحة '+s.emergencies+' (متأخرة '+s.late+') | تذاكر '+s.disputes+' | إتلاف C '+s.destroy+' | تحت الحد '+s.low+' | راكد '+s.idle}));if(s.late||s.disputes)a.style.borderColor='#B91C1C'}
go('/emergency','الطوارئ');go('/tickets','التذاكر');
})();
