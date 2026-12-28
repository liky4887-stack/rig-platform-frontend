(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),url='/api/rig-records/wh?parts=1';
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;d=await r.json()}catch{return}
const page=location.pathname.replace('.html',''),store=d.role[0]==='s',main=document.querySelector('main')||document.body;
const css='background:#26384B;color:#fff;border:0;border-radius:6px;padding:9px 12px;margin:4px';
const button=(text,onclick)=>{const b=el('button',{type:'button',textContent:text,onclick});b.style.cssText=css;return b};
if(!['/parts','/store','/wh'].includes(page)){const a=el('a',{href:'/parts',textContent:'الرابش والعُهد'});a.style.cssText=css+';display:inline-block';main.prepend(a);return}
if((page==='/store')!==store&&page!=='/parts')return;
const send=async(body,out,btn)=>{btn.disabled=true;out.textContent='جارٍ الحفظ…';
 try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j=await r.json();out.textContent=r.ok?j.ok:j.error;if(r.ok)setTimeout(()=>location.reload(),1200);else if(r.status===409)btn.disabled=false}
 catch{out.textContent='انقطع الاتصال. راجع سجل الحركات قبل الإعادة'}};
const dlg=el('dialog');document.body.append(dlg);
const form=(title,action,fields)=>{const f=el('form'),inp={},out=el('p');f.append(el('h3',{textContent:title}));
 for(const [k,label,type,opts] of fields){const n=opts?el('select'):el('input',{type:type||'text'});if(opts)n.append(...opts.map(([v,t])=>new Option(t,v)));if(type==='number'){n.step='any';n.min=0}
  const l=el('label',{textContent:label});l.style.display='block';if(type!=='checkbox')n.style.cssText='display:block;width:100%;padding:8px';l.append(n);f.append(l);inp[k]=n}
 const ok=el('button',{textContent:'تأكيد'});ok.style.cssText=css;f.append(out,ok,button('إلغاء',()=>dlg.close()));
 f.onsubmit=e=>{e.preventDefault();const b={action};for(const k in inp)b[k]=inp[k].type==='checkbox'?inp[k].checked:inp[k].value;send(b,out,ok)};
 dlg.replaceChildren(f);dlg.showModal()};
const box=el('section');main.append(box);
const items=()=>d.items.map(i=>[i.item_code,i.item_code+' - '+(i.name_ar||i.name_en)]);
if(store)box.append(
 button('إرجاع قطعة سليمة',()=>form('إرجاع قطعة سليمة','return',[['move','إذن الصرف السابق','',d.issues.map(i=>[i.name,i.text+' | المتبقي '+i.left])],['qty','الكمية','number']])),
 button('+ عهدة',()=>form('تسليم عهدة','lend',[['item','العدة / الجهاز','',items()],['qty','الكمية','number'],['who','المستلم'],['due','تاريخ الإرجاع','date'],['cal','انتهاء المعايرة (للكهربائي)','date']])),
 button('+ للرابش المؤقت',()=>form('إضافة للرابش المؤقت','scrap',[['item','الصنف','',items()],['qty','الكمية','number'],['source','المصدر','',[['equipment','قطعة مفكوكة من معدة'],['stock','تالفة من المخزن']]],['reason','السبب / المعدة'],['warranty','مشتبه أنها تحت الضمان','checkbox']])));
const section=title=>box.append(el('h3',{textContent:title}));
const card=(text,actions)=>{const c=el('article'),out=el('p');c.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:6px 0';c.append(el('div',{textContent:text}));actions?.(c,out);c.append(out);box.append(c)};
const act=(c,out,label,body)=>{const b=button(label,()=>{if(confirm(label+'؟'))send(body(),out,b)});c.append(b)};
if(d.role!=='013'){section('عُهد العُدد وأجهزة القياس');const today=new Date().toISOString().slice(0,10);
 for(const l of d.loans)card((l.at.split('-')[0])+' | '+l.text+' × '+l.qty+' | '+l.who+' | الإرجاع '+l.due+(l.due<today?' (متأخر)':'')+(l.cal?' | المعايرة '+l.cal+(l.cal<today?' (منتهية)':''):''),store&&((c,out)=>{act(c,out,'رجعت سليمة',()=>({action:'back',move:l.name}));act(c,out,'رجعت تالفة',()=>({action:'back',move:l.name,broken:true}))}));
 if(!d.loans.length)card('لا توجد عُهد مفتوحة')}
const AR={temp:'في الرابش المؤقت',transit:'مع 014',pending:'باللهيب بانتظار القرار الفني',A:'A قابل للإصلاح',B:'B مستعمل صالح',C:'C خردة',W:'W ضمان / مرتجع مورد',wait2:'بانتظار الموافقة الثانية على الإتلاف',destroyed:'أتلفت'};
section(store?'الرابش المؤقت '+'R'+d.role.slice(1)+'-SCRAP_TEMP':'الرابش');
for(const l of d.lots)card(l.rig+' | '+l.text+' × '+l.qty+' | '+AR[l.stage]+(l.warranty?' | مشتبه ضمان':'')+' | '+l.why,(c,out)=>{
 if(store&&l.stage==='temp')act(c,out,'تسليم لـ 014',()=>({action:'send',lot:l.name}));
 if(d.role==='013'&&l.stage==='transit')act(c,out,'استلام باللهيب',()=>({action:'recv',lot:l.name}));
 if((d.role==='005'||d.role==='006')&&l.stage==='pending'){const s=el('select'),n=el('input',{placeholder:'ملاحظة القرار'});for(const v of ['A','B','C','W'])s.append(new Option(AR[v],v));c.append(s,n);act(c,out,'حفظ القرار',()=>({action:'verdict',lot:l.name,verdict:s.value,note:n.value}))}
 if((d.role==='001'||d.role==='002')&&(l.stage==='C'||l.stage==='wait2'))act(c,out,'موافقة على الإتلاف النهائي',()=>({action:'destroy',lot:l.name}))});
if(!d.lots.length)card('لا توجد قطع');
})();
