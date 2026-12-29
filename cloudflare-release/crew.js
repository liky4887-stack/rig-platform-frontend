(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?crew=1',main=document.querySelector('main');
const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok){main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
const d=await r.json(),out=el('p');main.append(out);
const css='display:block;width:100%;padding:8px;margin:4px 0';
const card=(text,box=main)=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';a.append(el('div',{textContent:text}));box.append(a);return a};
const field=(box,hint,type)=>{const i=el('input',{placeholder:hint,type:type||'text'});i.style.cssText=css;box.append(i);return i};
const select=(box,pairs)=>{const s=el('select');s.append(...pairs.map(([v,t])=>new Option(t,v)));s.style.cssText=css;box.append(s);return s};
const tab=title=>{const h=el('details'),s=el('summary',{textContent:title});s.style.cssText='font-weight:bold;padding:10px 0';h.append(s);main.append(h);return h};
const button=(box,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;
 try{const x=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body())}),j=await x.json();out.textContent=x.ok?j.ok:j.error;window.scrollTo(0,0);if(x.ok)setTimeout(()=>location.reload(),1200);else if(x.status===409)b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
const go=(href,text)=>{const a=el('a',{href,textContent:text});a.style.cssText='display:inline-block;background:#26384B;color:#fff;border-radius:6px;padding:9px 12px;margin:4px';main.append(a)};
main.prepend(el('b',{textContent:(d.rig?d.rig+' | ':'')+d.who+(d.pob?' | POB '+d.pob:'')}));
if(d.who==='CAMP'){go('/site','طلب إعاشة / تموين');go('/sub','تأكيد استلام الإعاشة')}
const types=Object.entries(d.types);
if(types.length){const t=tab('تسجيل جديد'),type=select(t,types),eq=field(t,'المعدة / الموقع'),text=field(t,'الوصف'),val=field(t,'القراءة / الساعات');
 const boxes=d.send.map(x=>{const l=el('label',{textContent:' '+x}),c=el('input',{type:'checkbox',value:x});l.prepend(c);l.style.marginLeft='12px';t.append(l);return c});
 button(t,'تسجيل',()=>({action:'crew-add',type:type.value,equipment:eq.value,text:text.value,value:val.value,to:boxes.filter(c=>c.checked).map(c=>c.value)}))}
const stockForm=(title,action,list,warranty)=>{if(!list.length)return;const t=tab(title),item=select(t,list),qty=field(t,'الكمية','number'),eq=field(t,'المعدة'),text=field(t,'السبب');let w;
 if(warranty){const l=el('label',{textContent:' مشتبه أنها تحت الضمان'});w=el('input',{type:'checkbox'});l.prepend(w);t.append(l)}
 button(t,title,()=>({action,item:item.value,qty:qty.value,equipment:eq.value,text:text.value,warranty:!!w&&w.checked}))};
stockForm('طلب قطع','crew-order',d.order);stockForm('تسليم رابش','crew-scrap',d.scrap,true);
const rows=(title,list)=>{if(!list.length)return;const t=tab(title+' ('+list.length+')');for(const x of list)card(x,t)};
rows('الطلبات',d.requests.map(x=>x.name+' | '+x.state+' | '+x.text));rows('الطوارئ',d.emergencies);rows('العُهد والمعايرة',d.custody);
main.append(el('h3',{textContent:'السجلات والأعطال'}));if(!d.entries.length)card('لا توجد سجلات');
for(const e of d.entries){const a=card(e.rig+' | '+e.at.slice(0,16)+' | '+e.by+(e.to.length?' ← '+e.to.join('، '):'')+' | '+e.equipment+' | '+e.text+(e.value?' | '+e.value:'')+(e.status==='closed'?' | مغلق':''));
 for(const l of e.log)a.append(el('small',{textContent:l,style:'display:block'}));
 if(e.close){const n=field(a,'ملاحظة');button(a,'إضافة ملاحظة',()=>({action:'crew-note',code:e.code,text:n.value}));button(a,'إغلاق',()=>({action:'crew-close',code:e.code,text:n.value}));
  if(e.refer){const s=select(a,d.send.map(x=>[x,x]));button(a,'إحالة',()=>({action:'crew-refer',code:e.code,target:s.value,text:n.value}))}}}
})();
