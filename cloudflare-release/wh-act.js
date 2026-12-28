(()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p);
const items=()=>D.items.map(i=>[i.item_code,i.item_code+' - '+(i.name_ar||i.name_en)]);
const FORMS={
 item:['+ صنف جديد',()=>[['name_ar','الاسم العربي'],['name_en','الاسم الإنجليزي'],['oem','رقم المصنع OEM'],['discipline','التخصص',['MECH','ELEC','CAMP','FLEET','PPE'].map(x=>[x,x])],['uom','الوحدة'],['reorder_point','حد إعادة الطلب']]],
 receive:['استلام',()=>[['item','الصنف',items()],['qty','الكمية'],['ref','رقم PO أو المستند'],['bin','الرف Bin'],['qi','الحالة',[['','متاح'],['1','قيد الفحص']]]]],
 send:['صرف وتحويل للنقل',()=>[['item','الصنف',items()],['rig','الحفارة',Array.from({length:12},(_,i)=>'R'+String(i+1).padStart(2,'0')).map(x=>[x,x])],['asked','الكمية المطلوبة'],['qty','الكمية المرسلة فعلياً'],['reason','ملاحظة']]],
 fulfil:['صرف طلب معتمد',()=>[['transfer','الطلب',D.transfers.filter(t=>t.state==='Approved').map(t=>[t.name,t.rig+' | '+t.reason])],['qty','الكمية المرسلة فعلياً']]],
 reverse:['عكس استلام',()=>[['move','الحركة',D.moves.filter(m=>!m.from_location&&!m.reverses&&!String(m.ref_doc).startsWith('SCRAP:')&&!String(m.to_location).endsWith('SCRAP_TEMP')&&!D.moves.some(r=>r.reverses===m.name)).map(m=>[m.name,m.item+' × '+m.qty+' → '+m.to_location])],['reason','سبب العكس']]]};
const dlg=el('dialog');document.body.append(dlg);
function open(action){
 const [title,fields]=FORMS[action],form=el('form'),inputs={},msg=el('p');form.append(el('h3',{textContent:title}));
 for(const [name,label,opts] of fields()){
  const i=opts?el('select'):el('input');if(opts)i.append(...opts.map(([v,t])=>new Option(t,v)));
  const l=el('label',{textContent:label});l.style.display='block';i.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';l.append(i);form.append(l);inputs[name]=i;}
 const ok=el('button',{textContent:'تأكيد'}),no=el('button',{type:'button',textContent:'إلغاء',onclick:()=>dlg.close()});form.append(msg,ok,' ',no);
 form.onsubmit=async e=>{e.preventDefault();ok.disabled=true;msg.textContent='جارٍ الحفظ…';
  const body={action};for(const k in inputs)body[k]=inputs[k].value;
  try{const r=await fetch('/api/rig-records/wh',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j=await r.json();
   if(r.ok){msg.textContent=String(j.ok);setTimeout(()=>location.reload(),1200);return}
   msg.textContent=j.error==='sign_in_required'?'انتهت الجلسة، ادخل من جديد':j.error;
   if(r.status===409)ok.disabled=false;
  }catch{msg.textContent='انقطع الاتصال. راجع سجل الحركات قبل الإعادة'}};
 dlg.replaceChildren(form);dlg.showModal();
}
for(const k in FORMS){const b=el('button',{textContent:FORMS[k][0],onclick:()=>open(k)});b.style.cssText='background:#26384B;color:#fff;border:0;border-radius:6px;padding:10px 14px;margin:0 0 8px 8px';$('acts').append(b)}
})();