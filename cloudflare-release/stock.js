(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?stock=1',main=document.querySelector('main');
const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok){main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
const d=await r.json(),w=d.role==='013',out=el('p');main.append(out);
const field=(box,label,n)=>{const l=el('label',{textContent:label});l.style.display='block';if(n.type!=='checkbox')n.style.cssText='display:block;width:100%;padding:8px';l.append(n);box.append(l);return n};
const select=(pairs)=>{const s=el('select');s.append(...pairs.map(([v,t])=>new Option(t,v)));return s};
const button=(box,text,body)=>{if(!w)return;const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;out.textContent='جارٍ الحفظ…';window.scrollTo(0,0);
 try{const x=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body())}),j=await x.json();out.textContent=x.ok?j.ok:j.error;if(x.ok)setTimeout(()=>location.reload(),1500);else if(x.status===409)b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
const tab=title=>{const h=el('details'),s=el('summary',{textContent:title});s.style.cssText='font-weight:bold;padding:10px 0';h.append(s);main.append(h);return h};
const card=(box,text)=>{const a=el('article',{});a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:6px 0';a.append(el('div',{textContent:text}));box.append(a);return a};
const all=d.cards.map(c=>[c.item_code,c.item_code+' - '+(c.name_ar||c.name_en)]);
if(w){const t=tab('استلام استثنائي بدون PO (موافقة 002/001) | أوامر الشراء من /buy'),i={item:field(t,'الصنف',select(all))};
 for(const [k,label,type] of [['qty','الكمية','number'],['price','سعر الوحدة (LYD)','number'],['ref','رقم PO / المستند'],['bin','Bin'],['batch','رقم الدفعة'],['exp','تاريخ الصلاحية','date'],['serials','الأرقام التسلسلية (بفاصلة)'],['qi','قيد الفحص','checkbox']])i[k]=field(t,label,el('input',{type:type||'text'}));
 i.why=field(t,'سبب الاستلام بدون PO (إلزامي)',el('input'));button(t,'طلب استلام استثنائي',()=>({action:'receive',...Object.fromEntries(Object.entries(i).map(([k,n])=>[k,n.type==='checkbox'?n.checked:n.value]))}))}
const ap=tab('طلبات معتمدة للحجز');
for(const x of d.rows.filter(x=>x.state==='Approved')){const a=card(ap,x.rig+' | '+x.label+' | مطلوب '+x.asked+(x.pob!==null?' | POB '+x.pob:''));const q=el('input',{type:'number',value:x.asked});a.append(q);button(a,'حجز',()=>({action:'reserve',transfer:x.name,qty:q.value}))}
const pl=tab('قائمة التجميع (حسب Bin)');
for(const x of d.rows.filter(x=>x.state==='Picked').sort((a,b)=>a.bin.localeCompare(b.bin))){const a=card(pl,'Bin '+x.bin+' | '+x.label+' × '+x.sent+' | '+x.rig+(x.pob!==null?' | POB '+x.pob:''));
 for(const p of x.pick)a.append(el('div',{textContent:'FEFO: دفعة '+p.batch+' | '+p.exp+' | خذ '+p.take+(p.exp<new Date().toISOString().slice(0,10)?' (منتهية!)':'')}));
 let s;if(x.serials){s=select(x.serials.map(v=>[v,v]));s.multiple=true;a.append(s)}
 button(a,'شحن',()=>({action:'ship',transfer:x.name,serials:s?[...s.selectedOptions].map(o=>o.value):[]}));button(a,'إلغاء الحجز',()=>({action:'unreserve',transfer:x.name}))}
const bo=tab('Backorder');
for(const x of d.rows.filter(x=>['Backorder','From Rig','Purchase'].includes(x.remainder)&&x.state!=='Picked'&&x.rest>0)){const c=d.cards.find(c=>c.item_code===x.item),a=card(bo,x.rig+' | '+x.label+' | الباقي '+x.rest+' | '+({Backorder:'بانتظار القرار','From Rig':'تحويل من حفارة',Purchase:'محول PR'})[x.remainder]+(c&&c.rigs.length?' | فائض: '+c.rigs.filter(g=>g.rig!==x.rig).map(g=>g.rig+' '+g.qty).join('، '):''));
 const s=select([['cover','تغطية الآن من اللهيب'],['rig','تحويل من حفارة'],['pr','تحويل لـ PR'],['close','إغلاق بسبب']]),n=el('input',{placeholder:'السبب / الملاحظة'});a.append(s,n);button(a,'حفظ القرار',()=>({action:'backorder',transfer:x.name,choice:s.value,reason:n.value}))}
const mm=tab('بطاقة الصنف'),pick=field(mm,'الصنف',select(all)),view=el('div');mm.append(view);
const show=()=>{const c=d.cards.find(c=>c.item_code===pick.value);view.replaceChildren();if(!c)return;
 card(view,'OEM '+c.oem+' | '+c.discipline+' | '+c.uom+' | متوسط السعر '+(c.price!=null?c.price+' LYD':'-'));
 card(view,'اللهيب: متاح '+c.free+' | محجوز '+c.reserved+' | الحفارات: '+(c.rigs.map(g=>g.rig+' '+g.qty).join('، ')||'-'));
 card(view,'الدفعات: '+(c.batches.map(b=>b.batch+' '+b.exp+' × '+b.qty).join('، ')||'-')+' | Serial: '+(c.serials.join('، ')||'-'));
 if(!w)return;const i={};
 for(const [k,label] of [['bin','Bin'],['safety_stock','مخزون الأمان'],['reorder_point','حد الطلب'],['max_stock','الحد الأقصى']])i[k]=field(view,label,el('input',{value:c[k]??''}));
 i.criticality=field(view,'الأهمية',select(['Critical','Normal','Consumable'].map(v=>[v,v])));i.criticality.value=c.criticality||'Normal';
 for(const [k,label] of [['has_serial','Serial Number'],['has_batch','Batch / Expiry']])i[k]=field(view,label,el('input',{type:'checkbox',checked:!!c[k]}));
 button(view,'حفظ البطاقة',()=>({action:'card',item:c.item_code,...Object.fromEntries(Object.entries(i).map(([k,n])=>[k,n.type==='checkbox'?n.checked:n.value]))}))};
pick.onchange=show;show();
})();
