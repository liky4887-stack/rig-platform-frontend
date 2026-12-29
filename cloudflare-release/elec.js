(async()=>{
const url='/api/rig-records/wh?elec=1',KEY='elecQueue',main=document.querySelector('main');
const el=(t,p={})=>Object.assign(document.createElement(t),p);
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return []}},write=q=>localStorage.setItem(KEY,JSON.stringify(q));
const status=el('p'),out=el('p');
const paint=()=>{const q=read();status.textContent=(navigator.onLine?'متصل':'بدون إنترنت')+' | غير مرسلة: '+q.length+q.filter(x=>x.error).map(x=>' | '+x.body.rig+': '+x.error).join('')};
const post=body=>fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
let busy=false;
const sync=async()=>{if(busy)return;busy=true;let sent=0;
 for(const x of read()){try{const r=await post(x.body),j=await r.json();
   if(r.ok){write(read().filter(y=>y.body.op!==x.body.op));sent++;out.textContent=j.ok}
   else if(r.status===409){write(read().map(y=>y.body.op===x.body.op?{...y,error:j.error}:y));out.textContent=j.error}
   else{out.textContent=j.error;break}
  }catch{break}}
 busy=false;paint();return sent};
if('serviceWorker' in navigator)navigator.serviceWorker.register('/offline-sw.js',{scope:'/elec'}).catch(()=>{});
addEventListener('online',sync);addEventListener('offline',paint);setInterval(sync,30000);
addEventListener('beforeunload',e=>{if(read().length){e.preventDefault();e.returnValue=''}});
let d;try{const r=await fetch(url,{credentials:'same-origin'});if(!r.ok)throw 0;d=await r.json()}catch{main.textContent='لا توجد صلاحية أو لا يوجد اتصال';return}
main.append(status,out);paint();sync();
const line=(box,text)=>box.append(el('div',{textContent:text}));
const tab=title=>{const h=el('details');h.append(el('summary',{textContent:title}));main.append(h);return h};
const act=(box,text,body)=>box.append(el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;try{const r=await post({...body(),op:crypto.randomUUID()}),j=await r.json();out.textContent=r.ok?j.ok:j.error;if(r.ok)setTimeout(()=>location.reload(),1200)}catch{out.textContent='انقطع الاتصال'}}}));
if(d.overdue.length){const t=tab('متأخرة: '+d.overdue.length);for(const x of d.overdue)line(t,x)}
if(d.rig)for(const [l,v] of Object.entries(d.lists)){const t=tab(v.name+' - '+d.rig),f=el('form'),inputs={};t.append(f);
 for(const i of v.items){const label=el('label',{textContent:i.label+(i.t==='num'?' ['+i.min+' - '+i.max+']':'')+' | السابقة: '+(d.previous[l+'.'+i.k]||'لا توجد')+' '});
  const n=i.t==='ok'?el('select'):el('input',{type:i.t==='num'?'number':'text',step:'any'});if(i.t==='ok')n.append(new Option('اختر',''),new Option('سليم','ok'),new Option('غير سليم','bad'));
  n.required=true;label.append(n);f.append(el('p'));f.lastChild.append(label);inputs[i.k]=n}
 const note=el('input',{placeholder:'ملاحظة'});f.append(note,el('button',{textContent:'حفظ القائمة'}));
 f.onsubmit=async e=>{e.preventDefault();try{write([...read(),{body:{action:'elec-check',op:crypto.randomUUID(),rig:d.rig,list:l,note:note.value,recorded_at:new Date().toISOString(),values:Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,n.value]))}}])}catch{out.textContent='تعذر الحفظ على الجهاز';return}
  f.reset();out.textContent='حفظت على الجهاز، جارٍ الإرسال';paint();window.scrollTo(0,0);if(await sync())setTimeout(()=>location.reload(),2500)}}
const state=x=>x.voided?'معكوس':x.approved?'معتمد':x.rejected?'مرفوض':'بانتظار 006';
const rows=(title,list,text)=>{const t=tab(title+' ('+list.length+')');for(const x of list){const a=el('article');t.append(a);line(a,text(x)+' | '+state(x));for(const h of x.acts)line(a,h.at.slice(0,16)+' | '+h.by+' | '+h.act+' | '+h.note);
  const undo=!x.voided&&(d.boss||(d.rig&&x.values&&!x.approved&&!x.rejected)),decide=d.boss&&!x.voided&&!x.approved&&!x.rejected;if(!undo&&!decide)continue;
  const n=el('input',{placeholder:'السبب'});a.append(n);const body=k=>()=>({action:'elec-act',ref:x.code,act:k,note:n.value});
  if(decide){act(a,'اعتماد',body('approve'));act(a,'رفض',body('reject'))}if(undo)act(a,'قيد عكسي',body('void'));a.append(el('hr'))}};
rows('مسودات أوامر الشغل',d.orders,x=>x.rig+' | '+x.at.slice(0,16)+' | '+x.text);
rows('السجلات',d.records,x=>x.rig+' | '+d.lists[x.list].name+' | سجل '+x.recorded_at.slice(0,16)+' | وصل '+x.synced_at.slice(0,16)+(x.flags.length?' | تنبيه: '+x.flags.join('، '):'')+(x.note?' | '+x.note:''));
if(d.boss){const m=tab('الميكانيكا (عرض)');for(const x of d.mech)line(m,x);
 const t=tab('الحدود والفترات'),s=el('select'),min=el('input',{type:'number',step:'any',placeholder:'أدنى'}),max=el('input',{type:'number',step:'any',placeholder:'أقصى'}),hours=el('input',{type:'number',placeholder:'أو فترة التأخر بالساعات'});
 for(const [l,v] of Object.entries(d.lists))for(const i of v.items)if(i.t==='num')s.append(new Option(v.name+' | '+i.label+' ['+i.min+' - '+i.max+']',l+'.'+i.k));
 for(const [l,v] of Object.entries(d.lists))s.append(new Option('فترة '+v.name+' = '+v.hours+' ساعة',l+'.'));
 t.append(s,min,max,hours);act(t,'حفظ',()=>({action:'elec-limit',item:s.value,min:min.value,max:max.value,hours:hours.value}))}
})();
