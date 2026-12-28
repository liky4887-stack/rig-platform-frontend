const $=i=>document.getElementById(i),el=(t,p={})=>Object.assign(document.createElement(t),p);
const api=o=>fetch('/api/rig-records/wh?tickets=1',{credentials:'same-origin',cache:'no-store',...o});
async function send(body,out,buttons){buttons.forEach(b=>b.disabled=true);
 try{const r=await api({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j=await r.json();out.textContent=r.ok?j.ok:j.error;if(r.ok)setTimeout(()=>location.reload(),1200);else buttons.forEach(b=>b.disabled=false)}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة قبل الإعادة'}}
function card(k,role){const a=el('article'),open=k.state==='Disputed';
 a.append(el('b',{textContent:k.rig+' | STO '+k.name+' | '+(open?'مفتوحة':'مغلقة')}),el('div',{textContent:'المرسل: '+(k.sender||'-')+' | المستلم: '+(k.receiver||'-')}),el('div',{textContent:'ملاحظات: '+(k.note||'-')+' | الصور: غير مدعومة بعد'}));
 const w=el('div',{className:'scroll'}),t=el('table');w.append(t);
 [['الصنف','المشحون','السليم','الناقص','التالف','معلق ناقص','معلق تالف'],...k.lines.map(l=>[l.item+' - '+l.name,l.sent,l.good,l.short,l.damaged,l.openShort,l.openDamaged])].forEach((r,i)=>{const tr=t.insertRow();for(const c of r)tr.append(el(i?'td':'th',{textContent:c??''}))});
 a.append(w);if(k.tech)a.append(el('pre',{textContent:'الحكم الفني:\n'+k.tech}));if(k.audit)a.append(el('pre',{textContent:'سجل القرارات:\n'+k.audit}));
 if(!open)return a;
 const note=el('input',{placeholder:'السبب / الملاحظة (إلزامي للقرار)'}),out=el('p'),btns=[];note.style.width='100%';
 const btn=(label,body)=>{const b=el('button',{textContent:label,onclick:()=>{if(confirm(label+'؟'))send({transfer:k.name,note:note.value,...body()},out,btns)}});btns.push(b);return b};
 const short=k.lines.some(l=>l.openShort>0),dam=k.lines.some(l=>l.openDamaged>0);
 a.append(note);
 if(role==='001'||role==='002'){if(short)a.append(btn('اعتماد الناقص كعجز',()=>({decision:'writeoff'})),btn('إرجاع الفرق للهيب',()=>({decision:'return'})));if(dam)a.append(btn('تحويل التالف للرابش',()=>({decision:'scrap'})));a.append(btn('تم التسليم/الحل (المعلق يدخل متاح الحفارة)',()=>({decision:'close'})))}
 else if(dam){const s=el('select');s.append(new Option('صالحة للاستخدام','ok'),new Option('تحتاج إصلاح','repair'),new Option('تالفة بالكامل','dead'));a.append(s,btn('حفظ الحكم الفني',()=>({decision:'tech',verdict:s.value})))}
 a.append(out);return a}
api().then(async r=>{const j=await r.json();if(!r.ok){$('msg').textContent=r.status===401?'انتهت الجلسة':r.status===403?'هذا الكود ليس له صلاحية':'تعذر الاتصال';return}
 const s=j.tickets.sort((a,b)=>(a.state!=='Disputed')-(b.state!=='Disputed'));$('msg').textContent=s.length?'المفتوحة: '+s.filter(k=>k.state==='Disputed').length:'لا توجد تذاكر';$('list').replaceChildren(...s.map(k=>card(k,j.role)))}).catch(()=>{$('msg').textContent='تعذر الاتصال'});