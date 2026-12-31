const T='هوية الحفارة,تغيّر الحالة,التقارير اليومية,الأنشطة,طاقم الوردية,أكواد IADC,قواعد الصيانة,الإصلاحات,أوامر الصيانة,عكس الصيانة,قطع الغيار,خرائط WITSML,أفراد الطاقم,الشهادات,الوثائق,حوادث السلامة,ساعات التشغيل,التقارير الآلية,المقترحات,تصنيف الأكواد,فئات الأسعار'.split(',');
const L={name:'المعرّف',rig:'الحفارة',rig_name:'اسم الحفارة',current_status:'الحالة',rig_type:'النوع',status:'الحالة',title:'العنوان',doc_kind:'نوع الوثيقة',revision:'المراجعة',valid_until:'صالحة حتى',repair_date:'تاريخ الإصلاح',downtime_hours:'ساعات التوقف',repair_note:'ملاحظة',report_date:'تاريخ التقرير',report_number:'رقم التقرير',tour:'الوردية',hours:'الساعات',position:'الوظيفة'};
const $=i=>document.getElementById(i),API='/api/rig-records/slots/';
let rig=1,tab='p01',points=[],data={cols:[],rows:[]},page=0,run=0;
function el(n,x,f,on){const e=document.createElement(n);e.textContent=x;if(f)e.onclick=f;if(on)e.className='on';return e}
async function get(u,h){const r=await fetch(u,{credentials:'same-origin',cache:'no-store',headers:h});if(!r.ok)throw r.status;return r.json()}
async function load(){const me=++run;page=0;data={cols:[],rows:[]};points=[];draw('جارٍ التحميل…');
try{const s=await get(API+rig);if(me!==run)return;points=s.points||[];if(!points.includes(tab))tab=points[0];
const d=tab?await get(API+rig+'/panels/'+tab,{'X-Rig-Table':'1'}):data;if(me!==run)return;data=d;draw(d.rows.length?'':'لا توجد بيانات بعد')}
catch(e){if(e===403){await fetch('/api/rig-records/logout',{method:'POST',credentials:'same-origin'});location.replace('/#fleet');return}if(me===run&&rig===1&&e===404){const o=await get('/api/rig-records').catch(()=>null);if(o&&o.slots&&o.slots.length===1&&o.slots[0]!==1){rig=o.slots[0];load();return}}if(me===run&&rig===1&&(e===401||e===404))location.replace('/#fleet');if(me===run)draw(e===401||e===404?'سجّل الدخول بكودك من الموقع أولاً ثم ارجع هنا':'تعذر تحميل البيانات')}}
function draw(msg){$('s').replaceChildren(...[1,2,3,4,5,6,7,8,9,10,11,12].map(n=>el('button','الحفارة '+n,()=>{rig=n;load()},n===rig)));
$('h').textContent='الحفارة '+rig;$('t').replaceChildren(...points.map(p=>el('button',T[+p.slice(1)-1],()=>{tab=p;load()},p===tab)));
if(msg!==undefined)$('m').textContent=msg;
const q=$('q').value.toLowerCase(),rows=data.rows.filter(r=>r.join(' ').toLowerCase().includes(q)),last=Math.max(0,Math.ceil(rows.length/20)-1);
const tr=(v,n)=>{const e=document.createElement('tr');e.append(...v.map(x=>el(n,x)));return e};
$('b').replaceChildren(...(data.cols.length?[tr(data.cols.map(c=>L[c]||c),'th'),...rows.slice(page*20,page*20+20).map(r=>tr(r.map((x,i)=>x||(data.cols[i]==='rig'?'غير محدد':'—')),'td'))]:[]));
const go=(x,d)=>el('button',x,()=>{page=Math.min(last,Math.max(0,page+d));draw()});
$('p').replaceChildren(go('السابق',-1),` ${page+1} / ${last+1} · ${rows.length} سجل `,go('التالي',1))}
$('q').oninput=()=>{page=0;draw()};
// 006 gets the same "my board" button as the other supervisors; /dash shows him the electrical card only.
fetch('/api/rig-records/wh?probe=1',{credentials:'same-origin'}).then(r=>{if(!r.ok||r.headers.get('X-Wh-Role')!=='006')return;const main=document.querySelector('main'),near=main.querySelector('a[href="/count"]'),a=near?near.cloneNode():document.createElement('a');a.href='/dash';a.textContent='لوحتي';if(near)near.after(a);else main.prepend(a)}).catch(()=>{});
fetch('/api/rig-records/wh?probe=1',{credentials:'same-origin'}).then(r=>{if(!r.ok||!/^(00[12356]|013|b(0[1-9]|1[0-2])t)$/.test(r.headers.get('X-Wh-Role')))return;const a=document.createElement('a');a.href='/hr';a.textContent=['001','002'].includes(r.headers.get('X-Wh-Role'))?'سجل الموظفين':'الموارد البشرية';const main=document.querySelector('main'),near=main.querySelector('a[href="/count"]');if(near){a.style.cssText=near.style.cssText;near.after(a)}else main.prepend(a)}).catch(()=>{});
// BASE codes get their own entry buttons only: the rig screen is never loaded for them.
function baseDesk(role){const box=document.createElement('main');
 const go=(href,text)=>{const p=document.createElement('p'),a=el('a',text);a.href=href;p.append(a);box.append(p)};
 if(role==='xe'){go('/elec','دخول الكهرباء (BASE-ELEC)');go('/mech','شغل الورشة')}else go('/mech','دخول الميكانيكا (BASE-MECH)');
 box.append($('o'));const own=[...box.childNodes];
 const only=()=>{if(document.body.childNodes.length!==1||document.body.firstChild!==box)document.body.replaceChildren(box);if(box.childNodes.length!==own.length)box.replaceChildren(...own)};
 only();new MutationObserver(only).observe(document.body,{childList:true,subtree:true})}
fetch('/api/rig-records/wh?mech=probe',{credentials:'same-origin'}).then(r=>{const w=r.headers.get('X-Wh-Role')||'';if(w==='018')location.replace('/hr');else if(r.ok&&w[0]==='x')baseDesk(w);else load()}).catch(()=>load());
$('o').onclick=async()=>{await fetch('/api/rig-records/logout',{method:'POST',credentials:'same-origin'});location.replace('/')};

fetch('/api/rig-records/wh?probe=1',{credentials:'same-origin'}).then(r=>{const w=r.headers.get('X-Wh-Role')||'';if(r.ok&&w==='013')location.replace('/wh');if(r.ok&&w[0]==='s')location.replace('/store')}).catch(()=>{});

fetch('/api/rig-records/wh?probe=1',{credentials:'same-origin'}).then(r=>{if(r.ok&&['005','006','016'].includes(r.headers.get('X-Wh-Role'))){const a=document.createElement('a');a.href='/approve';a.textContent='طلبات بانتظار اعتمادك';a.style.cssText='position:fixed;bottom:16px;left:16px;background:#26384B;color:#fff;padding:12px 16px;border-radius:8px;z-index:9';document.body.append(a)}}).catch(()=>{});

fetch('/api/rig-records/wh?probe=1',{credentials:'same-origin'}).then(r=>{if(r.ok&&['001','002','005','006'].includes(r.headers.get('X-Wh-Role'))){const a=document.createElement('a');a.href='/tickets';a.textContent='تذاكر الفروقات';a.style.cssText='position:fixed;bottom:16px;right:16px;background:#26384B;color:#fff;padding:12px 16px;border-radius:8px;z-index:9';document.body.append(a)}}).catch(()=>{});
