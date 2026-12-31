(()=>{
const all=()=>D.items.map(i=>[i.item_code,i.item_code+' - '+(i.name_ar||i.name_en)]);
const FORMS={issue:['صرف ميداني',()=>[['item','الصنف',all()],['qty','الكمية'],['equipment','رقم المعدة'],['wo','أمر الشغل'],['to','المستلم',['MECH','ELEC','DRL','TP','NTP','HES','CAMP'].map(x=>[x,x])]]],
 request:['+ طلب من اللهيب',()=>[['item','الصنف',all()],['qty','الكمية'],['urgent','الأولوية',[['','عادي'],['1','عاجل']]],['reason','المعدة / السبب']]]};
const dlg=el('dialog');document.body.append(dlg);
function open(action){const [title,fields]=FORMS[action],f=el('form'),inp={},msg=el('p');f.append(el('h3',{textContent:title}));
 for(const [n,label,opts] of fields()){const i=opts?el('select'):el('input');if(opts)i.append(...opts.map(([v,t])=>new Option(t,v)));const l=el('label',{textContent:label});l.style.display='block';i.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';l.append(i);f.append(l);inp[n]=i}
 // wh-final-c1: number fields for tracked items, sent in the body so an offline issue keeps them
 let tracked=()=>({});
 if(action==='issue'){
  const box=el('div');f.append(box);
  const draw=()=>{const item=D.items.find(x=>x.item_code===inp.item.value)||{};box.replaceChildren();
   const add=label=>{const l=el('label',{textContent:label}),i=el('input',{required:true,autocomplete:'off'});l.style.display='block';i.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';l.append(i);box.append(l);return i};
   const batch=item.has_batch?add('رقم الدفعة (Batch) - إلزامي'):null,serial=item.has_serial?add('الأرقام التسلسلية (Serial) - رقم لكل وحدة، بينها فاصلة'):null;
   tracked=()=>({...(batch&&{batch:batch.value.trim()}),...(serial&&{serials:serial.value.split(/[,،\n]/).map(v=>v.trim()).filter(Boolean)})})};
  inp.item.onchange=draw;draw();
 }
 const ok=el('button',{textContent:'تأكيد'});f.append(msg,ok,' ',el('button',{type:'button',textContent:'إلغاء',onclick:()=>dlg.close()}));
 f.onsubmit=async e=>{e.preventDefault();ok.disabled=true;const body={action};for(const k in inp)body[k]=inp[k].value;Object.assign(body,tracked());
  try{const r=await fetch('/api/rig-records/wh',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j=await r.json();msg.textContent=r.ok?j.ok:j.error;if(r.ok)setTimeout(()=>location.reload(),1200);else if(r.status===409)ok.disabled=false}catch{msg.textContent='انقطع الاتصال. حدث الصفحة قبل الإعادة'}};
 dlg.replaceChildren(f);dlg.showModal()}
for(const k in FORMS){const b=el('button',{textContent:FORMS[k][0],onclick:()=>D&&open(k)});b.style.cssText='background:#26384B;color:#fff;border:0;border-radius:6px;padding:10px 14px;margin:0 0 8px 8px';$('acts').append(b)}
})();