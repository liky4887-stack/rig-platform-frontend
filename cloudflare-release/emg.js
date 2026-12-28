(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?emg=1';
const get=async()=>{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});return r.ok?r.json():null};
const send=async(body,out,btn)=>{btn.disabled=true;out.textContent='جارٍ الحفظ…';
 try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j=await r.json();out.textContent=r.ok?j.ok:j.error;if(r.ok)setTimeout(()=>location.reload(),1200);else if(r.status===409)btn.disabled=false}
 catch{out.textContent='انقطع الاتصال. راجع سجل الحركات قبل الإعادة'}};
const red='background:#B91C1C;color:#fff;border:0;border-radius:6px;padding:12px 16px;margin:4px;font-weight:bold';
let d;try{d=await get()}catch{}
if(!d)return;
const main=document.querySelector('main')||document.body,page=location.pathname.replace('.html',''),full=page==='/emergency';
const store=d.role[0]==='s';
if(['001','002','005','006','016'].includes(d.role)){
 const bar=el('a',{href:'/emergency'});bar.style.cssText=red+';display:block';
 const show=x=>{const n=x.rows.filter(r=>r.can).length,late=x.rows.filter(r=>r.can&&r.overdue).length;bar.hidden=!n;bar.textContent='🚨 طوارئ بانتظار اعتمادك: '+n+(late?' (متأخر '+late+')':'')};
 show(d);if(!full)main.prepend(bar);setInterval(async()=>{try{const x=await get();if(x)show(x)}catch{}},60000);
}
const box=el('section');
if((store&&page==='/store')||(d.role==='013'&&page==='/wh')){
 const dlg=el('dialog');document.body.append(dlg);
 const open=()=>{const f=el('form'),inp={},out=el('p');f.append(el('h3',{textContent:'صرف طارئ - توقف حفارة'}));
  const add=(k,label,node)=>{const l=el('label',{textContent:label});l.style.display='block';node.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';l.append(node);f.append(l);inp[k]=node};
  if(!store){const s=el('select');for(let n=1;n<13;n++)s.append(new Option('R'+String(n).padStart(2,'0')));add('rig','الحفارة',s)}
  const s=el('select');s.append(...d.items.filter(i=>i.discipline!=='FLEET').map(i=>new Option(i.item_code+' - '+(i.name_ar||i.name_en),i.item_code)));add('item','الصنف',s);
  for(const [k,label] of [['count','العد الفعلي على الرف الآن (قبل الصرف)'],['qty','الكمية المصروفة']])add(k,label,el('input',{type:'number',min:0,step:'any',required:true}));
  add('equipment','رقم المعدة',el('input',{required:true}));add('reason','سبب التوقف',el('input',{required:true}));
  const fz=el('input',{type:'checkbox'}),l=el('label',{textContent:' الموقع تحت الجرد'});l.prepend(fz);f.append(l,out);
  const ok=el('button',{textContent:'تأكيد الصرف الطارئ'});ok.style.cssText=red;f.append(ok,el('button',{type:'button',textContent:'إلغاء',onclick:()=>dlg.close()}));
  f.onsubmit=e=>{e.preventDefault();const b={action:'issue',frozen:fz.checked};for(const k in inp)b[k]=inp[k].value;send(b,out,ok)};
  dlg.replaceChildren(f);dlg.showModal()};
 const b=el('button',{textContent:'🚨 صرف طارئ - توقف حفارة',onclick:open});b.style.cssText=red;box.append(b);
}
if(full||page==='/store'||page==='/wh'){
 const rows=full?d.rows:d.rows.slice(0,10);
 for(const r of rows){const c=el('article');c.style.cssText='border:2px solid #B91C1C;border-radius:8px;padding:8px;margin:8px 0';
  const st={pending:r.overdue?'متأخر عن 24 ساعة':'بانتظار الاعتماد',approved:'معتمدة',rejected:'مرفوضة للمراجعة الإدارية'}[r.status];
  const hours=r.status==='pending'&&!r.overdue&&r.due?' | باقي '+Math.ceil((Date.parse(r.due)-Date.now())/36e5)+' ساعة':'';
  c.append(el('b',{textContent:r.rig+' | '+r.label+' × '+r.qty+' | '+st+hours}),el('div',{textContent:'المعدة: '+r.equipment+' | '+r.why}));
  const a=el('div',{textContent:String(r.audit||'').replace(/ #EMG:\S+/g,'')});a.style.whiteSpace='pre-line';c.append(a);
  if(r.can||r.settle){const note=el('input',{placeholder:'ملاحظة / سبب الرفض'}),out=el('p');note.style.width='100%';c.append(note);
   for(const [action,label] of r.can?[['approve','اعتماد'],['reject','رفض']]:[['installed','رُكبت على المعدة'],['return','لم تُركب - إرجاع']]){const b=el('button',{textContent:label,onclick:()=>{if(confirm(label+'؟'))send({action,transfer:r.name,note:note.value},out,b)}});c.append(b,' ')}
   c.append(out)}
  box.append(c)}
 if(full&&!rows.length)box.append('لا توجد حركات طارئة');
}
main.prepend(box);
})();
