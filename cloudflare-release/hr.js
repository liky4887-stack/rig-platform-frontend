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
const send=async(body,button,message)=>{button.disabled=true;
 try{const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Recorded-At':new Date().toISOString()},signal:AbortSignal.timeout(20000),body:JSON.stringify(body)});
  const j=await r.json();message.textContent=r.ok?j.ok:j.error;message.scrollIntoView();if(r.ok)setTimeout(()=>location.reload(),1200);else button.disabled=false}
 catch{message.textContent='تعذر الإرسال. أعد المحاولة، لن يتكرر السجل';button.disabled=false}};
// print one sheet of one section, then restore the page
const printOnly=(box,sheet)=>{const hide=[document.querySelector('header'),...main.children,...box.children].filter(x=>x!==box&&x!==sheet&&!x.hidden);for(const x of hide)x.hidden=true;box.querySelectorAll('button').forEach(b=>{if(sheet.contains(b)){b.hidden=true;hide.push(b)}});addEventListener('afterprint',()=>{for(const x of hide)x.hidden=false},{once:true});print()};

const TASK={ppe:'تسليم مهمات الوقاية والعهدة',clear:'تصفية العهدة (إخلاء طرف)'};
if(d.limited){
 const msg=el('p'),box=el('div');main.replaceChildren(msg,box);
 if(d.limited==='custody'){
  if(!d.tasks.length)box.append(el('p',{textContent:'لا توجد طلبات'}));
  for(const x of d.tasks){const a=el('article');box.append(a);a.append(el('b',{textContent:x.no+' '+x.name+' | '+x.site+' | '+TASK[x.task]}));
   const note=put(a,'ملاحظة / رقم المحضر',el('input'));let op=null;note.oninput=()=>{op=null};
   const b=el('button',{type:'button',textContent:'تأكيد',onclick:()=>{op??=crypto.randomUUID();send({action:x.task==='ppe'?'hr-onboard':'hr-offboard',step:x.task,no:x.no,note:note.value,op},b,msg)}});a.append(b)}
 }else{
  const who=put(box,'الموظف',select(d.employees.map(x=>[x.no,x.no+' | '+x.name]),'اختر')),date=put(box,'التاريخ',el('input',{type:'date'})),text=put(box,'الإحالة',el('textarea'));
  let op=null;box.oninput=()=>{op=null};
  const b=el('button',{type:'button',textContent:'إرسال الإحالة',onclick:()=>{op??=crypto.randomUUID();send({action:'hr-disc',type:'referral',no:who.value,date:date.value,text:text.value,op},b,msg)}});box.append(b);
  for(const x of d.mine)box.append(el('p',{textContent:x.no+' | '+x.date+' | '+x.text+' | '+(x.status==='closed'?'مغلقة':'قيد المتابعة')}));
 }
 return;
}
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

// Leaves, transfers and payroll
const LT=[['unpaid','بدون راتب'],['sick','مرضية'],['emergency','طارئة'],['mission','مهمة رسمية'],['periodic','دورية']];
const LS=[['pending','قيد المراجعة'],['approved','معتمدة'],['rejected','مرفوضة'],['cancelled','ملغاة']];
const people=()=>select(d.employees.map(x=>[x.no,x.no+' | '+x.name]),'اختر'),btn=(text,onclick)=>el('button',{type:'button',textContent:text,onclick});
const section=text=>{const box=el('details'),msg=el('p');box.append(el('summary',{textContent:text}),msg);main.append(box);return [box,msg]};
const entry=(box,msg,text,body)=>{let op=null;box.addEventListener('input',()=>{op=null});const b=btn(text,()=>{op??=crypto.randomUUID();send({...body(),op},b,msg)});box.append(b);return ()=>{op=null}};
const lines=(box,rows,text,buttons)=>box.append(...rows.slice(0,100).map(x=>{const a=el('p',{textContent:x.no+' '+person(x.no).name+' | '+text(x)+' '});if(d.canEdit)a.append(...buttons(x));return a}),el('p',{textContent:'المعروض '+Math.min(rows.length,100)+' من '+rows.length}));

const [lv,lm]=section('الإجازات');let edit=()=>{};
if(d.canEdit){
 const f=el('div');lv.append(f);
 const who=put(f,'الموظف',people()),type=put(f,'النوع',select(LT)),start=put(f,'من',el('input',{type:'date'})),end=put(f,'إلى',el('input',{type:'date'})),state=put(f,'الحالة',select(LS)),notes=put(f,'ملاحظات',el('input'));
 let old=null;
 const reset=entry(f,lm,'حفظ الإجازة',()=>({action:'hr-leave',id:old?.id,v:old?.seq,no:who.value,type:type.value,start:start.value,end:end.value,status:state.value,notes:notes.value}));
 const fill=x=>{old=x;reset();who.value=x?.no??'';who.disabled=!!x;type.value=x?.type??'unpaid';start.value=x?.start??'';end.value=x?.end??'';state.value=x?.status??'pending';notes.value=x?.notes??''};
 f.append(' ',btn('تفريغ',()=>fill(null)));edit=x=>{fill(x);who.scrollIntoView()};
}
lines(lv,[...d.leaves].sort((a,b)=>b.start.localeCompare(a.start)),x=>label(LT,x.type)+' | '+x.start+' → '+x.end+' | '+x.days+' يوم | '+label(LS,x.status)+(x.notes?' | '+x.notes:''),x=>[btn('تعديل',()=>edit(x))]);

const [xf,xm]=section('النقل بين الحفارات');
if(d.canEdit){
 const f=el('div');xf.append(f);
 const who=put(f,'الموظف',people()),to=put(f,'إلى',select(SITES,'اختر')),date=put(f,'تاريخ السريان',el('input',{type:'date'})),reason=put(f,'السبب',el('input'));
 entry(f,xm,'تسجيل النقل',()=>({action:'hr-xfer',no:who.value,to:to.value,date:date.value,reason:reason.value}));
}
lines(xf,[...d.transfers].sort((a,b)=>b.date.localeCompare(a.date)),x=>x.from+' → '+x.to+' | '+x.date+' | '+x.reason+' | سجله '+x.by+' في '+x.recorded_at.slice(0,10)+(x.voided?' | ملغى: '+x.why:''),x=>{
 if(x.voided)return [];const op=crypto.randomUUID(),b=btn('إلغاء',()=>{const why=prompt('سبب الإلغاء');if(why&&why.trim())send({action:'hr-xfer-void',op,no:x.no,id:x.id,why},b,xm)});return [b]});

const [pay,pm]=section('كشف الرواتب الشهري');
if(d.canEdit){
 const f=el('div');pay.append(f);
 const who=put(f,'الموظف',people()),from=put(f,'يسري من شهر',el('input',{type:'month',value:d.payroll.month})),base=put(f,'الراتب الأساسي',el('input',{type:'number',min:0,step:'0.01'})),allow=put(f,'بدل الحقل (اختياري)',el('input',{type:'number',min:0,step:'0.01'}));
 entry(f,pm,'حفظ الراتب',()=>({action:'hr-pay',no:who.value,from:from.value,base:base.value,allowance:allow.value}));
}
const month=put(pay,'الشهر',el('input',{type:'month',value:d.payroll.month})),sheet=el('div');
const HEAD=['الرقم','الاسم','الموقع الحالي','الأساسي','بدل الحقل','الأجر اليومي (÷30)','أيام بدون راتب','الخصم','الصافي'];
let sum=d.payroll;
const cells=x=>[x.no,x.name+(x.status==='ended'?' (منتهي)':''),x.site,x.base,x.allowance,x.daily,x.days,x.deduct,x.net];
const money=v=>typeof v==='number'?v.toFixed(2):v,view=x=>cells(x).map((v,i)=>i===6?v:money(v));
const drawPay=()=>{const t=el('table');t.setAttribute('border','1');t.setAttribute('cellpadding','4');t.append(tr(HEAD,'th'),...sum.rows.map(x=>tr(view(x),'td')));
 sheet.replaceChildren(el('h2',{textContent:'كشف رواتب شهر '+sum.month}),t,el('p',{textContent:'العدد: '+sum.rows.length+' | إجمالي الصافي: '+money(sum.total)}),...(sum.missing.length?[el('p',{textContent:'⚠ لم يحدد راتبهم: '+sum.missing.join('، ')})]:[]),el('p',{textContent:'إعداد: ____________     اعتماد: ____________'}))};
const printBtn=btn('طباعة / PDF',()=>printOnly(pay,sheet));
const csvBtn=btn('تصدير CSV',()=>{const safe=v=>{let s=String(v);if(typeof v!=='number'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const a=el('a',{href:URL.createObjectURL(new Blob(['\ufeff'+[HEAD,...sum.rows.map(cells)].map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv'})),download:'payroll-'+sum.month+'.csv'});a.click()});
month.onchange=async()=>{printBtn.disabled=csvBtn.disabled=true;sheet.replaceChildren();
 try{const m=month.value,r=await fetch(url+'&month='+m,{credentials:'same-origin',cache:'no-store'}),j=await r.json();if(m!==month.value)return;if(!r.ok)throw 0;sum=j.payroll;pm.textContent='';drawPay();printBtn.disabled=csvBtn.disabled=false}
 catch{pm.textContent='تعذر تحميل الشهر'}};
pay.append(printBtn,' ',csvBtn,sheet);drawPay();

// Onboarding, offboarding and discipline
const STEP={request:'طلب التوظيف',medical:'الفحص الطبي',contract:'العقد',ppe:'الوقاية والعهدة (013)',site:'تعيين الموقع وطلب رمز المنصة',code:'رمز المنصة',start:'بدء الإخلاء',clear:'تصفية العهدة (013)',final:'الإخلاء النهائي',cancel:'إلغاء الإخلاء'};
const DT=[['violation','مخالفة'],['warning','إنذار'],['reward','مكافأة'],['evaluation','تقييم أداء'],['referral','إحالة ميدانية']];
const stepName=(x,off)=>x.step==='code'?(off?'تعطيل رمز الدخول':'إصدار رمز المنصة'):STEP[x.step];
for(const x of d.flows){
 const who=x.no+' '+person(x.no).name;
 if(x.off.length&&!x.off.some(s=>s.step==='cancel'||s.step==='code'))alerts.prepend(el('p',{textContent:'🚨 عاجل: عطّل رمز دخول المنصة للموظف '+who}));
 if(x.on.some(s=>s.step==='site')&&x.next==='code'&&person(x.no).status!=='ended')alerts.append(el('p',{textContent:'🔑 طلب رمز منصة: '+who+' | '+person(x.no).site}));
}
const [ob,om]=section('المباشرة وإخلاء الطرف'),pick=put(ob,'الموظف',people()),card=el('div'),acts=el('div');ob.append(card,acts);
const drawFlow=()=>{card.replaceChildren();acts.replaceChildren();const no=pick.value;if(!no)return;
 const x=d.flows.find(f=>f.no===no)||{no,on:[],off:[],next:'request',open:false},has=s=>x.off.some(r=>r.step===s),p=person(no);
 const row=(r,off)=>el('p',{textContent:'✔ '+stepName(r,off)+' | '+r.by+' | '+r.recorded_at.slice(0,10)+(r.date?' | آخر يوم عمل '+r.date:'')+(r.note?' | '+r.note:'')});
 card.append(el('h2',{textContent:'المباشرة / إخلاء الطرف: '+no+' '+p.name+' | '+p.site}),el('h3',{textContent:'المباشرة'}),...x.on.map(r=>row(r,false)),el('p',{textContent:x.next?'التالي: '+stepName({step:x.next}):'المباشرة مكتملة'}));
 if(x.off.length)card.append(el('h3',{textContent:'إخلاء الطرف'}),...x.off.map(r=>row(r,true)),el('p',{textContent:has('clear')?'عهدة 013: مصفاة':'عهدة 013: غير مصفاة'}));
 card.append(el('p',{textContent:'013: ____________     018: ____________     الموظف: ____________'}));
 acts.append(btn('طباعة / PDF',()=>printOnly(ob,card)));
 if(!d.canEdit)return;
 const note=put(acts,'ملاحظة / سبب',el('input')),date=put(acts,'آخر يوم عمل (لبدء الإخلاء)',el('input',{type:'date'}));
 const act=(text,action,step)=>{let op=null;acts.addEventListener('input',()=>{op=null});const b=btn(text,()=>{op??=crypto.randomUUID();send({action,step,no,note:note.value,date:date.value,op},b,om)});acts.append(b,' ');return b};
 if(x.next&&x.next!=='ppe'&&p.status!=='ended')act('تأكيد: '+stepName({step:x.next}),'hr-onboard',x.next);
 if(!x.open&&p.status!=='ended')act('بدء إخلاء الطرف','hr-offboard','start');
 if(x.off.length&&!has('cancel')&&!has('code'))act('تم تعطيل رمز الدخول','hr-offboard','code');
 if(x.open){act('إلغاء الإخلاء','hr-offboard','cancel');act(has('clear')?'اعتماد الإخلاء النهائي':'الإخلاء النهائي (ينتظر 013)','hr-offboard','final').disabled=!has('clear')}
};
pick.onchange=drawFlow;

const [dc,dm]=section('الانضباط والمكافآت وتقييم الأداء');
if(d.canEdit){
 const f=el('div');dc.append(f);
 const who=put(f,'الموظف',people()),type=put(f,'النوع',select(DT)),date=put(f,'التاريخ',el('input',{type:'date'})),rating=put(f,'التقييم 1-5 (لتقييم الأداء)',el('input',{type:'number',min:1,max:5})),text=put(f,'الوصف',el('textarea'));
 entry(f,dm,'حفظ السجل',()=>({action:'hr-disc',no:who.value,type:type.value,date:date.value,rating:rating.value,text:text.value}));
}
const flt=put(dc,'سجل موظف',select(d.employees.map(x=>[x.no,x.no+' | '+x.name]),'الكل')),book=el('div');
const drawDisc=()=>{const rows=d.discipline.filter(x=>!flt.value||x.no===flt.value).sort((a,b)=>b.date.localeCompare(a.date));
 book.replaceChildren(el('h2',{textContent:'سجل الانضباط والأداء'}),...rows.map(x=>{const a=el('p',{textContent:x.no+' '+person(x.no).name+' | '+label(DT,x.type)+(x.rating?' '+x.rating+'/5':'')+' | '+x.date+' | '+x.text+' | '+x.by+' | '+(x.status==='closed'?'مغلق: '+x.closing:'مفتوح')+' '});
  if(d.canEdit&&x.status==='open'){const op=crypto.randomUUID(),b=btn('إغلاق',()=>{const note=prompt('ملاحظة الإغلاق');if(note&&note.trim())send({action:'hr-disc',op,no:x.no,id:x.id,v:x.seq,note},b,dm)});a.append(b)}return a}))};
flt.onchange=drawDisc;dc.append(btn('طباعة / PDF',()=>printOnly(dc,book)),book);drawDisc();
})();
