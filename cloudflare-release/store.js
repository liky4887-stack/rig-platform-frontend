const $=i=>document.getElementById(i);
const el=(t,p={})=>Object.assign(document.createElement(t),p);
const ST=['Unrestricted','Reserved','In Transit','Dispute','Blocked','Quality Inspection'],AR=['متاح','محجوز','وارد/ناقص','تالف/نزاع','موقوف','قيد الفحص'];
let D;
const name=c=>{const i=D.items.find(x=>x.item_code===c)||{};return c+' - '+(i.name_ar||i.name_en||'')};
function card(t){const f=el('form');f.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:10px;margin-bottom:10px';
 f.append(el('b',{textContent:'شحنة '+t.name+' - '+({Requested:'طلب بانتظار الاعتماد',Approved:'معتمد بانتظار اللهيب',Rejected:'مرفوض',Picked:'محجوز ويجري تجهيزه',Closed:'أغلقت التذكرة','In Transit':'قيد النقل'}[t.state]||'عليها تذكرة فرق')}));
 const inputs=t.lines.map(l=>{const d=el('div',{textContent:name(l.item)+' | المشحون: '+l.sent});f.append(d);
  if(['Requested','Approved','Picked','Rejected'].includes(t.state)){d.textContent=name(l.item)+' | المطلوب: '+l.asked;return null}
  if(t.state!=='In Transit'){d.textContent+=' | سليم '+l.good+' | تالف '+l.damaged+' | ناقص '+l.short;return null}
  const mk=(label,v)=>{const w=el('label',{textContent:' '+label+' '}),i=el('input',{type:'number',min:0,max:l.sent,step:'any',value:v,required:true});i.style.width='80px';w.append(i);d.append(w);return i};
  return {line:l.line,good:mk('سليم',l.sent),damaged:mk('تالف',0)}});
 if(t.audit){const a=el('div',{textContent:'قرار: '+t.audit});a.style.cssText='white-space:pre-line;color:#26384B';f.append(a)}
 if(t.state!=='In Transit')return f;
 const why=el('input',{placeholder:'سبب النقص أو التلف (إلزامي لو فيه فرق)'}),ok=el('button',{textContent:'تأكيد الاستلام'}),m=el('p');why.style.cssText='display:block;width:100%;padding:8px;margin:6px 0';f.append(why,ok,m);
 f.onsubmit=async e=>{e.preventDefault();if(!confirm('تأكيد الاستلام؟'))return;ok.disabled=true;
  try{const r=await fetch('/api/rig-records/wh',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({transfer:t.name,reason:why.value,lines:inputs.map(i=>({line:i.line,good:i.good.value,damaged:i.damaged.value}))})}),j=await r.json();
   m.textContent=r.ok?j.ok:j.error;if(r.ok)setTimeout(()=>location.reload(),1200);else if(r.status===409)ok.disabled=false;
  }catch{m.textContent='انقطع الاتصال. حدث الصفحة قبل الإعادة'}};
 return f}
function draw(){const q=$('q').value.trim().toLowerCase(),hit=s=>!q||s.toLowerCase().includes(q);
 $('in').replaceChildren(...D.transfers.filter(t=>hit(t.name+t.lines.map(l=>name(l.item)).join())).map(card));
 if(!$('in').children.length)$('in').textContent='لا توجد شحنات';
 const m=new Map(),add=(loc,item,st,n)=>{const k=loc+'|'+item;if(!m.has(k))m.set(k,{loc,item,s:{}});const s=m.get(k).s;s[st]=(s[st]||0)+n};
 for(const v of D.moves){if(v.from_location)add(v.from_location,v.item,v.from_status,-v.qty);if(v.to_location)add(v.to_location,v.item,v.to_status,v.qty)}
 const rows=[['الموقع','الصنف','OEM',...AR],...[...m.values()].map(r=>[r.loc,name(r.item),(D.items.find(x=>x.item_code===r.item)||{}).oem||'',...ST.map(s=>r.s[s]||0)]).filter(r=>hit(r.join(' '))&&!(r[0].endsWith('SCRAP_TEMP')&&/^(MECH|ELEC)-/.test(r[1])))];
 $('tbl').replaceChildren();rows.forEach((r,i)=>{const tr=$('tbl').insertRow();for(const c of r){const e=el(i?'td':'th');e.textContent=c;tr.append(e)}})}
$('q').oninput=()=>D&&draw();
$('out').onclick=async()=>{await fetch('/api/rig-records/logout',{method:'POST',credentials:'same-origin'});location.replace('/')};
fetch('/api/rig-records/wh',{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(r.status===401){location.replace('/#fleet');return}const j=await r.json();if(!r.ok){$('msg').textContent=r.status===403?'هذا الكود ليس أمين مخزن':'تعذر الاتصال ('+j.error+')';return}D=j;$('who').textContent='مخزن حفارة '+D.rig+' (STORMAN)';$('msg').textContent='';draw()}).catch(()=>{$('msg').textContent='تعذر الاتصال'});