(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?mechb=1',main=document.querySelector('main');
const box=el('section');main.after(box);
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw r.status;d=await r.json()}catch(e){if(e!==403)box.textContent='تعذر تحميل بقية الشاشة';return}
const out=el('p');box.style.padding='0 12px';box.append(out);
const css='display:block;width:100%;padding:8px;margin:4px 0';
const put=(p,n)=>{n.style.cssText=css;p.append(n);return n},field=(p,h,t)=>put(p,el('input',{placeholder:h,type:t||'text'}));
const select=(p,h,pairs)=>{const s=el('select');s.append(new Option(h,''),...pairs.map(([v,t])=>new Option(t,v)));return put(p,s)};
const tab=t=>{const h=el('details');h.append(el('summary',{textContent:t}));box.append(h);return h};
const card=(p,text)=>{const a=el('article',{textContent:text});a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0;white-space:pre-line';p.append(a);return a};
const button=(p,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;
 try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body())}),j=await r.json();out.textContent=j.ok||j.error;out.scrollIntoView();if(r.ok)setTimeout(()=>location.reload(),1500);else b.disabled=false}
 catch{out.textContent='يحتاج إنترنت. حدث الصفحة وراجع السجل';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';p.append(b)};
const print=(p,text)=>{const b=el('button',{textContent:'طباعة',onclick:()=>{const s=el('pre',{textContent:text,className:'print'});s.style.whiteSpace='pre-wrap';document.body.append(s);window.print();s.remove()}});p.append(b)};
const AR={taken:'مأخوذة',sent:'مرسلة مع 014',lab:'في المختبر',normal:'طبيعية',warning:'تحذير',critical:'حرجة'},mine=d.role==='MECH';
for(const o of d.oil.filter(o=>['warning','critical'].includes(o.state)&&!o.wo)){const a=card(box,'تنبيه: عينة '+o.no+' | '+o.rig+' '+o.eq+' | '+AR[o.state]+'. يوصى بفتح أمر صيانة');if(mine||d.role==='SUP')button(a,'فتح أمر صيانة',()=>({action:'oil-wo',code:o.code}))}
if(mine){
 let t=tab('عينة زيت جديدة');const e=field(t,'رقم المعدة'),oil=field(t,'نوع الزيت'),h=field(t,'ساعات التشغيل','number'),no=field(t,'رقم العينة');
 button(t,'تسجيل العينة',()=>({action:'mech-oil',equipment:e.value,oil:oil.value,hours:h.value,no:no.value,taken:new Date().toISOString()}));
 t=tab('طلب قطع');const eq=field(t,'رقم المعدة'),item=select(t,'اختر الصنف',d.items),q=field(t,'الكمية','number'),why=field(t,'السبب');
 eq.oninput=()=>{const c=d.bom[eq.value.trim().toUpperCase()]||[],all=[...d.items].sort((a,b)=>c.includes(b[0])-c.includes(a[0]));item.replaceChildren(new Option('اختر الصنف',''),...all.map(([v,x])=>new Option((c.includes(v)?'★ ':'')+x,v)))};
 button(t,'طلب القطعة',()=>({action:'mech-part',equipment:eq.value,item:item.value,qty:q.value,note:why.value}));
 t=tab('العدد والإرجاع');const tool=select(t,'عدة للاستعارة',d.items),n=field(t,'الكمية','number'),r1=field(t,'السبب');
 button(t,'طلب استعارة',()=>({action:'mech-ask',type:'tool',item:tool.value,qty:n.value,note:r1.value}));
 const loan=select(t,'عهدة للإرجاع',d.loans);button(t,'طلب إرجاع العهدة',()=>({action:'mech-ask',type:'toolback',move:loan.value,note:r1.value}));
 const iss=select(t,'قطعة غير مستخدمة (إذن الصرف)',d.issues),wo=select(t,'أمر الصيانة',d.wos.map(w=>[w.code,w.eq+': '+w.text]));
 button(t,'إرجاع قطعة غير مستخدمة',()=>({action:'mech-ask',type:'return',move:iss.value,wo:wo.value,qty:n.value,note:r1.value}));
 t=tab('تسليم الوردية');const from=field(t,'اسم المسلم'),hn=field(t,'ملاحظات وسلامة');button(t,'تسليم الوردية',()=>({action:'ho-new',name:from.value,note:hn.value}));
}
if(d.wos.length){const t=tab('الحرج والكهرباء ('+d.wos.length+')');for(const w of d.wos){const x=w.elec,a=card(t,w.rig+' | '+w.eq+' | '+w.text+(w.critical?' | حرج':'')+(x?'\nللكهرباء: '+x.at.slice(0,16)+' '+x.note+(x.ack?' | استلمت':' | لم تستلم'):''));
 if(mine){const n=field(a,'السبب');if(!w.critical)button(a,'عطل حرج',()=>({action:'wo-critical',code:w.code,note:n.value}));if(!x)button(a,'إشراك كهرباء',()=>({action:'wo-elec',code:w.code,note:n.value}))}
 if(d.role==='ELEC'&&x&&!x.ack){const n=field(a,'ملاحظة');button(a,'تأكيد الاستلام',()=>({action:'elec-ack',code:w.code,note:n.value}))}}}
if(d.oil.length){const t=tab('عينات الزيت ('+d.oil.length+')');for(const o of d.oil){const text='عينة '+o.no+' | '+o.rig+' | '+o.eq+'\n'+o.oil+' | '+o.hours+' ساعة | '+AR[o.state]+'\n'+o.events.map(e=>e.at.slice(0,16)+' '+e.by+' '+AR[e.s]+' '+e.note).join('\n'),a=card(t,text);print(a,text);
 const step=(label,next,n)=>button(a,label,()=>({action:'oil-step',code:o.code,next,note:n?n.value:''}));
 if(d.role==='FLEET'&&o.state==='taken')step('استلمتها للنقل','sent');if(d.role==='FLEET'&&o.state==='sent')step('سلمت للمختبر','lab');
 if(d.role==='SUP'&&o.state==='lab'){const n=field(a,'مرجع المختبر والتوصية');step('طبيعية','normal',n);step('تحذير','warning',n);step('حرجة','critical',n)}}}
const TYPE={issue:'صرف ميداني',transfer:'من اللهيب (005 ثم 013)',tool:'استعارة عدة',toolback:'إرجاع عهدة',return:'إرجاع فائض'};
if(d.reqs.length){const t=tab('الطلبات ('+d.reqs.length+')');for(const r of d.reqs){const a=card(t,r.rig+' | '+TYPE[r.type]+' | '+r.text+' | '+r.note+' | '+(r.type==='transfer'?'تابع حالته في /crew':r.result?(r.result.ok?'تم':'مرفوض '+r.result.note):'معلق'));
 if(d.role==='STORE'&&r.status==='open'&&r.type!=='transfer'){const n=field(a,'ملاحظة');button(a,'تأكيد التنفيذ',()=>({action:'req-done',code:r.code,note:n.value}));button(a,'رفض',()=>({action:'req-reject',code:r.code,note:n.value}))}}}
if(d.handovers.length){const t=tab('سجل التسليم');for(const h of d.handovers){const s=(n,l)=>n+': '+(l.join('، ')||'لا يوجد'),text='تسليم '+h.rig+' | '+h.at.slice(0,16)+' UTC\nالمسلم: '+h.from+'\n'+[s('مفتوحة',h.open),s('بانتظار قطع',h.waiting),s('بانتظار PTW/LOTO',h.ptw),s('حرجة',h.critical)].join('\n')+'\nملاحظات: '+h.note+'\nالمستلم: '+(h.ack?h.ack.name+' | '+h.ack.at.slice(0,16)+' '+h.ack.note:'........'),a=card(t,text);print(a,text);
 if(mine&&h.status==='open'){const n=field(a,'اسم المستلم'),m=field(a,'ملاحظة');button(a,'استلمت الوردية',()=>({action:'ho-ack',code:h.code,name:n.value,note:m.value}))}}}
})();
