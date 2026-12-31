(async()=>{
const url='/api/rig-records/wh?hr=1',main=document.querySelector('main');
const el=(t,p={})=>Object.assign(document.createElement(t),p);
document.getElementById('out').onclick=async()=>{await fetch('/api/rig-records/logout',{method:'POST',credentials:'same-origin'});location.replace('/')};
let d;try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!r.ok){main.textContent=r.status===403?'لا توجد صلاحية':'انتهت الجلسة أو تعذر الاتصال';return}d=await r.json()}catch{main.textContent='تعذر الاتصال';return}
const SITES=[...Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0')),'BASE'].map(v=>[v,v]);
const STATUS=[['active','نشط'],['leave','إجازة'],['suspended','موقوف'],['ended','منتهي']];
const out=el('p'),form=el('details'),list=el('div');
const select=(pairs,first)=>{const s=el('select');if(first!==undefined)s.append(new Option(first,''));s.append(...pairs.map(([v,t])=>new Option(t,v)));return s};
const put=(p,hint,node)=>{const l=el('label',{textContent:hint+' '});l.append(node);const row=el('p');row.append(l);p.append(row);return node};
if(d.canEdit){
 form.append(el('summary',{textContent:'إضافة / تعديل موظف'}));
 const no=put(form,'الرقم الوظيفي',el('input')),name=put(form,'الاسم الكامل',el('input')),job=put(form,'الوظيفة / التخصص',el('input')),site=put(form,'الموقع',select(SITES,'اختر'));
 const kind=put(form,'الروتيشن',select([['days','أيام'],['admin','إداري']])),days=put(form,'عدد الأيام',el('input',{type:'number',min:1,max:180,value:45}));
 kind.onchange=()=>{days.disabled=kind.value==='admin'};
 const hired=put(form,'تاريخ التعيين',el('input',{type:'date'})),phone=put(form,'الهاتف',el('input',{type:'tel'})),status=put(form,'الحالة',select(STATUS));
 let editing=null,op=null;
 const clear=()=>{editing=null;op=null;no.disabled=false;for(const i of [no,name,job,site,hired,phone])i.value='';kind.value='days';days.value=45;days.disabled=false;status.value='active'};
 const save=el('button',{type:'button',textContent:'حفظ'}),cancel=el('button',{type:'button',textContent:'تفريغ',onclick:clear});form.append(save,' ',cancel);
 form.addEventListener('input',()=>{op=null});
 save.onclick=async()=>{op??=crypto.randomUUID();save.disabled=true;
  try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':new Date().toISOString()},signal:AbortSignal.timeout(20000),
    body:JSON.stringify({action:editing?'hr-edit':'hr-add',v:editing?.v,op,no:no.value,name:name.value,job:job.value,site:site.value,rotation:kind.value==='admin'?'admin':days.value,hired:hired.value,phone:phone.value,status:status.value})});
   const j=await r.json();out.textContent=r.ok?j.ok:j.error;out.scrollIntoView();if(r.ok)setTimeout(()=>location.reload(),1200);else save.disabled=false}
  catch{out.textContent='تعذر الإرسال. أعد المحاولة، لن يتكرر السجل';save.disabled=false}};
 d.edit=x=>{editing=x;op=null;form.open=true;no.value=x.no;no.disabled=true;name.value=x.name;job.value=x.job;site.value=x.site;kind.value=x.rotation==='admin'?'admin':'days';days.disabled=x.rotation==='admin';days.value=x.rotation==='admin'?'':x.rotation;hired.value=x.hired;phone.value=x.phone;status.value=x.status;form.scrollIntoView()};
 main.append(form);
}
const bar=el('div'),fs=put(bar,'الموقع',select(SITES,'كل المواقع')),ft=put(bar,'الحالة',select(STATUS,'كل الحالات'));
main.append(out,bar,list);
const draw=()=>{const rows=d.employees.filter(x=>(!fs.value||x.site===fs.value)&&(!ft.value||x.status===ft.value));
 list.replaceChildren(el('p',{textContent:'العدد: '+rows.length}));
 for(const x of rows){const a=el('article');a.append(el('b',{textContent:x.no+' | '+x.name}),el('div',{textContent:x.job+' | '+x.site+' | '+STATUS.find(s=>s[0]===x.status)[1]}),
  el('div',{textContent:'روتيشن: '+(x.rotation==='admin'?'إداري':x.rotation+' يوم')+' | تعيين: '+x.hired+(x.phone?' | هاتف: '+x.phone:'')}));
  if(d.canEdit)a.append(el('button',{type:'button',textContent:'تعديل',onclick:()=>d.edit(x)}));list.append(a,el('hr'))}};
fs.onchange=ft.onchange=draw;draw();

// Documents, permits and expiry alerts
const TYPE=[['contract','عقد العمل'],['id','إثبات هوية / جواز'],['medical','الفحص الطبي'],['h2s','H2S'],['iwcf','IWCF'],['ddc','DDC'],['driving','رخصة القيادة'],['fire','مكافحة الحريق'],['firstaid','الإسعافات الأولية'],['height','العمل على ارتفاع'],['permit','تصريح دخول / حقل نفطي (Oilfield Permit)']];
const DST=[['valid','ساري'],['renewing','قيد التجديد'],['expired','منتهي']],label=(m,k)=>(m.find(x=>x[0]===k)||[k,k])[1];
const person=no=>d.employees.find(x=>x.no===no)||{no,name:'',site:''};
const title=x=>x.no+' '+person(x.no).name+' | '+label(TYPE,x.type)+' | '+x.number;
const due=x=>x.left===null?'بدون انتهاء':x.left<0?'منتهي منذ '+(-x.left)+' يوم':'باقي '+x.left+' يوم';
const send=async(body,button,message)=>{button.disabled=true;
 try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':new Date().toISOString()},signal:AbortSignal.timeout(20000),body:JSON.stringify(body)});
  const j=await r.json();message.textContent=r.ok?j.ok:j.error;message.scrollIntoView();if(r.ok)setTimeout(()=>location.reload(),1200);else button.disabled=false}
 catch{message.textContent='تعذر الإرسال. أعد المحاولة، لن يتكرر السجل';button.disabled=false}};
const alerts=el('div');main.prepend(alerts);
for(const [key,head] of [['expired','⛔ منتهية'],['d14','⚠ تنتهي خلال 14 يوماً'],['d30','تنتهي خلال 30 يوماً']]){
 const rows=d.documents.filter(x=>x.alert===key);if(!rows.length)continue;
 const box=el('details');box.open=key!=='d30';box.append(el('summary',{textContent:head+' ('+rows.length+')'}));
 for(const x of rows)box.append(el('div',{textContent:title(x)+' | '+person(x.no).site+' | '+due(x)+(x.status==='renewing'?' | قيد التجديد':'')}));
 alerts.append(box)}
const docs=el('details'),said=el('p');docs.append(el('summary',{textContent:'الوثائق والتصاريح ('+d.documents.length+')'}),said);main.append(docs);
let fill=null;
if(d.canEdit){
 const f=el('div');docs.append(f);
 const who=put(f,'الموظف',select(d.employees.map(x=>[x.no,x.no+' | '+x.name]),'اختر')),type=put(f,'نوع الوثيقة',select(TYPE,'اختر')),number=put(f,'رقم الوثيقة / التصريح',el('input')),issuer=put(f,'جهة الإصدار',el('input'));
 const issued=put(f,'تاريخ الإصدار',el('input',{type:'date'})),expiry=put(f,'تاريخ الانتهاء',el('input',{type:'date'})),state=put(f,'الحالة',select(DST)),notes=put(f,'ملاحظات',el('input'));
 let editing=null,op=null;
 const clear=()=>{editing=null;op=null;who.disabled=type.disabled=false;for(const i of [who,type,number,issuer,issued,expiry,notes])i.value='';state.value='valid'};
 const save=el('button',{type:'button',textContent:'حفظ الوثيقة'});f.append(save,' ',el('button',{type:'button',textContent:'تفريغ',onclick:clear}));
 f.addEventListener('input',()=>{op=null});
 save.onclick=()=>{op??=crypto.randomUUID();send({action:'hr-doc',op,id:editing?.id,v:editing?.v,no:who.value,type:type.value,number:number.value,issuer:issuer.value,issued:issued.value,expiry:expiry.value,status:state.value,notes:notes.value},save,said)};
 fill=x=>{editing=x;op=null;who.value=x.no;type.value=x.type;who.disabled=type.disabled=true;number.value=x.number;issuer.value=x.issuer;issued.value=x.issued;expiry.value=x.expiry;state.value=x.status;notes.value=x.notes;who.scrollIntoView()};
}
const find=put(docs,'بحث بالرقم الوظيفي أو الاسم',el('input')),shown=el('div');docs.append(shown);
const drawDocs=()=>{const q=find.value.trim().toLowerCase(),rows=d.documents.filter(x=>(x.no+' '+person(x.no).name).toLowerCase().includes(q));
 shown.replaceChildren(el('p',{textContent:'المعروض '+Math.min(rows.length,100)+' من '+rows.length}),...rows.slice(0,100).map(x=>{const a=el('article');
  a.append(el('b',{textContent:title(x)}),el('div',{textContent:x.issuer+' | إصدار '+x.issued+' | انتهاء '+(x.expiry||'-')+' | '+label(DST,x.left<0&&x.left!==null?'expired':x.status)+' | '+due(x)+(x.notes?' | '+x.notes:'')}));
  if(fill){const b=el('button',{type:'button',textContent:'تعديل / تجديد',onclick:()=>fill(x)}),v=el('button',{type:'button',textContent:'إلغاء (إدخال خطأ)'}),op=crypto.randomUUID();
   v.onclick=()=>{const why=prompt('سبب الإلغاء');if(why&&why.trim())send({action:'hr-doc-void',op,id:x.id,v:x.v,why},v,said)};a.append(b,' ',v)}
  a.append(el('hr'));return a}))};
find.oninput=drawDocs;drawDocs();

// Attendance reconciliation, read only
const rec=el('details');rec.append(el('summary',{textContent:'مطابقة الحضور اليومية (آخر 30 يوماً): فروقات في '+d.days.filter(x=>x.issues.length).length}));main.append(rec);
const rs=put(rec,'الحفارة',select(SITES.slice(0,12),'كل الحفارات')),rd=put(rec,'التاريخ',el('input',{type:'date'})),only=put(rec,'الفروقات فقط',el('input',{type:'checkbox'})),grid=el('table');
grid.setAttribute('border','1');grid.setAttribute('cellpadding','4');rec.append(grid);
const tr=(cells,tag)=>{const r=el('tr');r.append(...cells.map(v=>el(tag,{textContent:String(v)})));return r};
const drawDays=()=>grid.replaceChildren(tr(['التاريخ','الحفارة','Timesheet معتمد','POB','مقيمين','وجبات ف/غ/ع/ل','الفرق'],'th'),
 ...d.days.filter(x=>(!rs.value||x.rig===rs.value)&&(!rd.value||x.date===rd.value)&&(!only.checked||x.issues.length)).map(x=>tr([x.date,x.rig,x.ts+(x.draft?' (+'+x.draft+' غير معتمد)':''),x.pob??'-',x.camp?x.camp.residents:'-',x.camp?[x.camp.breakfast,x.camp.lunch,x.camp.dinner,x.camp.night].join('/'):'-',x.issues.length?'⚠ '+x.issues.join(' ، '):'مطابق'],'td')));
rs.onchange=rd.onchange=only.onchange=drawDays;drawDays();
})();
