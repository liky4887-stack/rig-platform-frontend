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
})();
