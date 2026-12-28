const $=i=>document.getElementById(i);
const ST=['Unrestricted','Reserved','Quality Inspection','Blocked','Warranty RTV','In Transit','Dispute'];
const AR=['متاح','محجوز','قيد الفحص','موقوف/تالف','ضمان','قيد النقل','فرق/نزاع'];
const MENU=['لوحة التحكم','أرصدة اللهيب','أرصدة الحفارات','دليل الأصناف','طلبات الصرف والتحويل','مسار الطوارئ','الاستلام من الموردين','قيد النقل والفروقات','الرابش A/B/C','الضمان W','طلبات الشراء','الجرد','سجل الحركات','النماذج والتقارير'];
let D={items:[],moves:[],transfers:[]},page=0,bal=[];
function calc(){const m=new Map();const add=(x,loc,st,q,bin)=>{const z=loc.endsWith('SCRAP')?(bin||'').charAt(0).toUpperCase():'';const k=[loc,z,x].join('|');if(!m.has(k))m.set(k,{loc,zone:z,item:x,s:{}});const s=m.get(k).s;s[st]=(s[st]||0)+q};
 for(const v of D.moves){if(v.from_location)add(v.item,v.from_location,v.from_status,-v.qty,v.from_status==='Quality Inspection'?'':v.bin);if(v.to_location)add(v.item,v.to_location,v.to_status,v.qty,v.to_status==='Quality Inspection'?'':v.bin)}bal=[...m.values()].sort((a,b)=>a.loc.localeCompare(b.loc))}
const info=c=>D.items.find(i=>i.item_code===c)||{};
const inSite=loc=>{const f=$('site').value;if(!f)return true;if(f.startsWith('SCRAP-'))return false;return loc===f||loc.startsWith(f+'-')};
function stock(test){const f=$('site').value;const rows=bal.filter(r=>test(r)&&(f.startsWith('SCRAP-')?r.loc==='LAHIB-SCRAP'&&r.zone===f.slice(6):inSite(r.loc)));
 return [['الموقع','المنطقة','الصنف','الاسم','OEM',...AR],rows.map(r=>{const i=info(r.item);return [r.loc,r.zone,r.item,i.name_ar||i.name_en,i.oem,...ST.map(s=>r.s[s]||0)]})]}
function trans(test){return [['الرقم','الحفارة','الحالة','طوارئ','طالب الصرف','التاريخ','آخر قرار'],D.transfers.filter(t=>test(t)&&inSite(t.rig)).map(t=>[t.name,t.rig,({Requested:'مطلوب',Approved:'معتمد',Picked:'مجهز','In Transit':'قيد النقل',Received:'مستلم',Disputed:'نزاع',Closed:'مغلق',Rejected:'مرفوض'})[t.state]||t.state,t.emergency?'نعم':'',t.requested_by,String(t.creation).slice(0,16),String(t.audit_log||'').split('\n')[0]])]}
const has=s=>r=>(r.s[s]||0)!==0;
function view(){const lahib=r=>r.loc.startsWith('LAHIB');
 if(page===0)return trans(t=>!['Closed','Rejected'].includes(t.state));
 if(page===1)return stock(lahib);if(page===2)return stock(r=>!lahib(r));
 if(page===3)return [['الكود','الاسم','English','OEM','التخصص','الوحدة','حد الطلب'],D.items.map(i=>[i.item_code,i.name_ar,i.name_en,i.oem,i.discipline,i.uom,i.reorder_point])];
 if(page===4)return trans(()=>true);if(page===5)return trans(t=>t.emergency);
 if(page===7)return stock(r=>has('In Transit')(r)||has('Dispute')(r));
 if(page===8)return stock(r=>r.loc.endsWith('SCRAP'));if(page===9)return stock(has('Warranty RTV'));
 if(page===12)return [['التاريخ','الصنف','الكمية','من','حالة','إلى','حالة','المنفذ','المستند'],D.moves.filter(v=>inSite(v.from_location||'')||inSite(v.to_location||'')).map(v=>[String(v.creation).slice(0,16),v.item,v.qty,v.from_location,v.from_status,v.to_location,v.to_status,v.actor,v.ref_doc])];
 return null}
function low(){return D.items.filter(i=>i.reorder_point>0&&bal.filter(r=>r.item===i.item_code&&r.loc.startsWith('LAHIB')).reduce((n,r)=>n+(r.s.Unrestricted||0),0)<=i.reorder_point).length}
const count=(s)=>bal.filter(has(s)).length;
function draw(){$('title').textContent=MENU[page];
 $('nav').replaceChildren(...MENU.map((t,i)=>{const b=document.createElement('button');b.textContent=(i+1)+') '+t;if(i===page)b.className='on';b.onclick=()=>{page=i;$('nav').classList.remove('open');draw()};return b}));
 const kpi=page?[]:[['طلبات مفتوحة',D.transfers.filter(t=>!['Closed','Rejected'].includes(t.state)).length,4],['طوارئ',D.transfers.filter(t=>t.emergency).length,5],['تحت حد الطلب',low(),3],['قيد النقل',count('In Transit'),7],['قيد الفحص QI',count('Quality Inspection'),1],['الرابش',bal.filter(r=>r.loc.endsWith('SCRAP')).length,8],['الضمان W',count('Warranty RTV'),9],['طلبات شراء معلقة','—',10]];
 $('kpi').replaceChildren(...kpi.map(([t,n,p])=>{const b=document.createElement('button'),v=document.createElement('b');v.textContent=n;b.append(v,t);b.onclick=()=>{page=p;draw()};return b}));
 const d=view(),q=$('q').value.trim().toLowerCase();$('tbl').replaceChildren();
 if(!d){$('msg').textContent='هذا القسم قيد البناء';return}
 const rows=d[1].filter(r=>!q||r.join(' ').toLowerCase().includes(q));$('msg').textContent=rows.length?'عدد السطور: '+rows.length+' — اسحب الجدول أفقياً':'لا توجد بيانات';
 [d[0],...rows].forEach((r,i)=>{const tr=$('tbl').insertRow();for(const c of r){const e=document.createElement(i?'td':'th');e.textContent=c==null?'':c;if(typeof c==='number')e.className='n';tr.append(e)}})}
$('site').replaceChildren(...[['','كل المواقع'],['LAHIB','اللهيب كله'],...['MECH','ELEC','CAMP','FLEET','SCRAP'].map(k=>['LAHIB-'+k,'اللهيب '+k]),...['A','B','C','W'].map(z=>['SCRAP-'+z,'رابش منطقة '+z]),...Array.from({length:12},(_,i)=>{const r='R'+String(i+1).padStart(2,'0');return [r,'حفارة '+r]})].map(([v,t])=>new Option(t,v)));
$('site').onchange=$('q').oninput=draw;$('menu').onclick=()=>$('nav').classList.toggle('open');
$('out').onclick=async()=>{await fetch('/api/rig-records/logout',{method:'POST',credentials:'same-origin'});location.replace('/')};
fetch('/api/rig-records/wh',{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(r.status===401){location.replace('/#fleet');return}const j=await r.json();if(!r.ok){$('msg').textContent=r.status===403?'هذا الكود ليس له صلاحية المخزن':'تعذر الاتصال بـ ERP ('+j.error+')';return}D=j;calc();draw()}).catch(()=>{$('msg').textContent='تعذر الاتصال'});