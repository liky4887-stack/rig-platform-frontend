// HR employee register. Add-only: every edit is a new numbered version, nothing is changed or deleted.
import {stamps} from './rig-time.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const enc=encodeURIComponent,clean=(v,n)=>String(v??'').trim().slice(0,n),bad=m=>{const e=Error(m);e.user=true;throw e;};
const SITES=[...Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0')),'BASE'];
const STATUS=['active','leave','suspended','ended'];
const TYPES=['contract','id','medical','h2s','iwcf','ddc','driving','fire','firstaid','height','permit'];
const DOCSTATUS=['valid','renewing','expired'];
const isDate=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const LEAVE=['unpaid','sick','emergency','mission','periodic'],LSTATUS=['pending','approved','rejected','cancelled'];
const r2=x=>Math.round((x+Number.EPSILON)*100)/100,isMonth=v=>/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const current=rows=>[...new Map([...rows].sort((a,b)=>a.seq-b.seq).map(r=>[r.id,r])).values()];
// An effective transfer wins over an older register record; a later register edit wins over the transfer.
function place(emp,moves,today){
 const t=moves.filter(m=>m.no===emp.no&&!m.voided&&m.date<=today).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
 return t&&Math.max(Date.parse(t.date)-72e5,Date.parse(t.synced_at))>=Date.parse(emp.synced_at)?{...emp,site:t.to}:emp;
}
// base + allowance - base/30 x approved unpaid days. Days are capped at 30 so a 31-day month never goes below the allowance.
function payroll(month,people,pays,leaves){
 const first=month+'-01',last=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10),rows=[],missing=[];
 for(const e of people){
  if(e.hired>last||(e.status==='ended'&&e.synced_at.slice(0,7)<month))continue;
  const p=pays.filter(p=>p.no===e.no&&p.from<=month).sort((a,b)=>a.from.localeCompare(b.from)||a.seq-b.seq).at(-1);
  if(!p){missing.push(e.no);continue;}
  const days=leaves.filter(l=>l.no===e.no&&l.type==='unpaid'&&l.status==='approved').reduce((n,l)=>{const s=l.start>first?l.start:first,t=l.end<last?l.end:last;return s>t?n:n+(Date.parse(t)-Date.parse(s))/864e5+1;},0);
  const deduct=r2(p.base*Math.min(days,30)/30);
  rows.push({no:e.no,name:e.name,site:e.site,status:e.status,base:p.base,allowance:p.allowance,daily:r2(p.base/30),days,deduct,net:r2(p.base+p.allowance-deduct)});
 }
 return {month,rows,missing,total:r2(rows.reduce((n,x)=>n+x.net,0))};
}
const ONB=['request','medical','contract','ppe','site','code'],DISC=['violation','warning','reward','evaluation','referral'];
export function flow(onb,off,no){
 const mine=r=>r.filter(x=>x.no===no).sort((a,b)=>a.seq-b.seq),on=mine(onb),all=mine(off),from=all.map(x=>x.step).lastIndexOf('start'),cycle=from<0?[]:all.slice(from),has=(r,s)=>r.some(x=>x.step===s);
 return {no,on,off:cycle,next:ONB.find(s=>!has(on,s))||null,open:cycle.length>0&&!has(cycle,'final')&&!has(cycle,'cancel'),has};
}
// Onboarding, offboarding and discipline writes, plus the restricted views of 013 and referrers.
async function cases({request,reply,head,id,call,of,latest,today,b,op}){
 const tp=/^b(0[1-9]|1[0-2])t$/.test(id),full=['018','001','002'].includes(id),by=tp?'R'+id.slice(1,3)+'-TP':id;
 const sees=e=>e.status!=='ended'&&(!tp||e.site==='R'+id.slice(1,3)),brief=e=>({no:e.no,name:e.name,site:e.site});
 const onb=of('hr-onboard'),off=of('hr-offboard'),disc=of('hr-disc');
 if(!b){
  const people=[...latest.values()];
  if(id==='013')return reply({limited:'custody',tasks:people.flatMap(e=>{const f=flow(onb,off,e.no),task=f.open&&!f.has(f.off,'clear')?'clear':e.status!=='ended'&&f.next==='ppe'?'ppe':null;return task?[{...brief(e),task}]:[];})},200,head);
  return reply({limited:'referral',employees:people.filter(sees).map(brief),mine:current(disc).filter(x=>x.type==='referral'&&x.by===by).map(({no,date,text,status})=>({no,date,text,status}))},200,head);
 }
 const no=clean(b.no,20).toUpperCase(),emp=latest.get(no),note=clean(b.note,300);
 const kind=b.action,save=async data=>{
  const seq=of(kind).filter(x=>x.no===no).length+1;
  try{await call('POST','WH%20Doc',{code:{'hr-onboard':'HRN-','hr-offboard':'HRF-','hr-disc':'HRQ-'}[kind]+no+'-'+seq,kind,site:emp.site,data:JSON.stringify({id:op,...data,no,seq,by,op,...stamps(request)})});}
  catch(e){if(e.status===409)bad('تغير السجل، حدث الصفحة');throw e;}
  return reply({ok:'تم الحفظ'},200,head);
 };
 const deny=()=>reply({error:'not_allowed'},403,head);
 if(kind==='hr-disc'){
  if(id!=='018'&&!(tp||['003','005','006'].includes(id)))return deny();
  if(id!=='018'&&(b.type!=='referral'||b.id))return deny();
  if(!emp||(id!=='018'&&!sees(emp)))bad('اختر موظفاً من السجل');
  if(b.id){
   const old=current(disc).find(x=>x.id===b.id&&x.no===no);
   if(!old||Number(b.v)!==old.seq||old.status!=='open'||!note)bad('الإغلاق لسجل مفتوح ومع ملاحظة');
   return save({...old,status:'closed',closing:note});
  }
  const date=clean(b.date,10),text=clean(b.text,600),rating=b.type==='evaluation'?Number(b.rating):null;
  if(!DISC.includes(b.type)||!text)bad('النوع والوصف إلزاميان');
  if(!isDate(date)||date>today||date<emp.hired)bad('التاريخ غير صحيح');
  if(rating!==null&&!(Number.isInteger(rating)&&rating>=1&&rating<=5))bad('التقييم من 1 إلى 5');
  return save({type:b.type,date,text,rating,status:'open'});
 }
 const step=b.step,owner=step==='ppe'||step==='clear'?'013':'018';
 if(!['hr-onboard','hr-offboard'].includes(kind)||id!==owner)return deny();
 if(!emp)bad('اختر موظفاً من السجل');
 const f=flow(onb,off,no);
 if(kind==='hr-onboard'){
  if(emp.status==='ended'||step!==f.next)bad('أكمل خطوات المباشرة بالترتيب');
  return save({step,note});
 }
 const cancelled=f.has(f.off,'cancel'),done=f.has(f.off,step);
 if(step==='start'){
  const date=clean(b.date,10);
  if(f.open||emp.status==='ended')bad('يوجد إخلاء طرف مفتوح أو الموظف منتهي');
  if(!isDate(date)||date<emp.hired||!note)bad('آخر يوم عمل وسبب الإخلاء إلزاميان');
  return save({step,date,note});
 }
 if(step==='code'){if(!f.off.length||cancelled||done)bad('لا يوجد تعطيل رمز مطلوب');}
 else if(!['clear','final','cancel'].includes(step)||!f.open||done)bad('الخطوة غير متاحة');
 if(step==='final'&&!f.has(f.off,'clear'))bad('لا يمكن الإخلاء النهائي قبل تصفية العهدة من 013');
 if((step==='clear'||step==='cancel')&&!note)bad('اكتب الملاحظة');
 return save({step,note});
}
// Latest version of each document, with days left. An older document of the same type is superseded (not permits: one per field).
function documents(rows,people,today){
 const last=new Map();for(const d of rows.sort((a,b)=>a.v-b.v))last.set(d.id,d);
 const live=[...last.values()].filter(d=>!d.voided);
 return live.map(d=>{const left=d.expiry?Math.round((Date.parse(d.expiry)-Date.parse(today))/864e5):null;
  const old=d.type!=='permit'&&live.some(o=>o.id!==d.id&&o.no===d.no&&o.type===d.type&&o.status!=='expired'&&o.issued<=today&&(o.expiry||'9999')>(d.expiry||'9999'));
  const alert=old||people.get(d.no)?.status==='ended'?null:d.status==='expired'||(left!==null&&left<0)?'expired':left!==null&&left<=14?'d14':left!==null&&left<=30?'d30':null;
  return {...d,left,alert};}).sort((a,b)=>(a.left??1e9)-(b.left??1e9));
}
// Last 30 days per rig: approved timesheet headcount, HES POB, camp residents and meals. Counts only.
function reconcile(all,today){
 const from=new Date(Date.parse(today)-30*864e5).toISOString().slice(0,10),rows=new Map();
 const row=(rig,date)=>{if(!date||date<from||date>today)return null;const k=date+'|'+rig;if(!rows.has(k))rows.set(k,{rig,date,ts:0,draft:0,pob:null,camp:null});return rows.get(k);};
 const acts=new Map();for(const a of all.filter(d=>d.kind==='drl-act').sort((a,b)=>a.seq-b.seq))acts.set(a.ref,a.act);
 for(const d of all){
  if(d.kind==='drl-ts'&&acts.get(d.code)!=='void'){const r=row(d.rig,d.date);if(r)r[acts.get(d.code)==='approve'?'ts':'draft']++;}
  if(d.kind==='pob'){const r=row(d.rig,d.code.slice(-10));if(r)r.pob=Number(d.count);}
  if(d.kind==='camp-day'&&!all.some(v=>v.kind==='camp-void'&&v.code==='CMV-'+d.code)){const r=row(d.rig,d.date);if(r)r.camp={residents:d.residents,breakfast:d.breakfast,lunch:d.lunch,dinner:d.dinner,night:d.night};}
 }
 return [...rows.values()].map(r=>{const issues=[],c=r.camp;
  if(r.pob===null)issues.push('لا يوجد POB');if(!c)issues.push('لا يوجد سجل مخيم');if(!r.ts)issues.push('لا يوجد Timesheet معتمد');
  if(r.pob!==null&&r.ts&&r.ts!==r.pob)issues.push('Timesheet ناقص/زائد عن POB: '+(r.ts-r.pob));
  if(r.pob===null&&r.ts&&c&&c.residents!==r.ts)issues.push('المقيمين عن Timesheet: '+(c.residents-r.ts));
  if(r.pob!==null&&c&&c.residents!==r.pob)issues.push('المقيمين عن POB: '+(c.residents-r.pob));
  if(r.pob!==null&&c&&Math.max(c.breakfast,c.lunch,c.dinner,c.night)>r.pob)issues.push('وجبات أكثر من POB');
  return {...r,issues};}).sort((a,b)=>b.date.localeCompare(a.date)||a.rig.localeCompare(b.rig));
}
export async function hr(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  const full=['018','001','002'].includes(id);
  if(!full&&!['003','005','006','013'].includes(id)&&!/^b(0[1-9]|1[0-2])t$/.test(id))return reply({error:'not_allowed'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok){const e=Error('erp '+r.status);e.status=r.status;throw e;}
   return (await r.json()).data;
  };
  const kinds=['hr-emp','hr-doc','hr-leave','hr-xfer','hr-pay','hr-onboard','hr-offboard','hr-disc',...(post?[]:['drl-ts','drl-act','pob','camp-day','camp-void'])];
  const all=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["code","kind","site","data"]')+'&filters='+enc(JSON.stringify([['kind','in',kinds]])))).map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site}));
  const of=k=>all.filter(d=>d.kind===k).map(({code,kind,rig,...d})=>d),docs=of('hr-emp'),files=of('hr-doc');
  const latest=new Map();for(const d of docs.sort((a,b)=>a.v-b.v))latest.set(d.no,d);
  const today=new Date(Date.now()+72e5).toISOString().slice(0,10);
  const moves=current(of('hr-xfer'));for(const [no,e] of latest)latest.set(no,place(e,moves,today));
  // a final clearance ends the employee unless the register was edited afterwards
  for(const [no,e] of latest){const x=flow([],of('hr-offboard'),no).off.find(s=>s.step==='final');if(x&&x.synced_at>=e.synced_at)latest.set(no,{...e,status:'ended',synced_at:x.synced_at});}
  const ctx={request,reply,head,id,call,of,latest,today};
  if(!full&&!post)return await cases(ctx);
  const month=post?'':new URL(request.url).searchParams.get('month')||today.slice(0,7);if(!post&&!isMonth(month))bad('الشهر غير صحيح');
  if(!post)return reply({flows:[...latest.keys()].map(no=>{const {has,...f}=flow(of('hr-onboard'),of('hr-offboard'),no);return f;}).filter(f=>f.on.length||f.off.length),discipline:current(of('hr-disc')),leaves:current(of('hr-leave')),transfers:moves,payroll:payroll(month,[...latest.values()].sort((a,b)=>a.no.localeCompare(b.no,'en',{numeric:true})),of('hr-pay'),current(of('hr-leave'))),canEdit:id==='018',employees:[...latest.values()].sort((a,b)=>a.no.localeCompare(b.no,'en',{numeric:true})),documents:documents(files,latest,today),days:reconcile(all,today)},200,head);
  const b=await request.json(),op=clean(b.op,40);
  if(!/^[A-Za-z0-9-]{8,40}$/.test(op))bad('معرف العملية ناقص');
  if(all.some(d=>d.op===op))return reply({ok:'مسجل من قبل'},200,head);
  if(['hr-onboard','hr-offboard','hr-disc'].includes(b.action))return await cases({...ctx,b,op});
  if(id!=='018')return reply({error:'read_only_code'},403);
  if(['hr-leave','hr-xfer','hr-xfer-void','hr-pay'].includes(b.action)){
   const no=clean(b.no,20).toUpperCase(),emp=latest.get(no);if(!emp)bad('اختر موظفاً من السجل');
   const kind=b.action==='hr-xfer-void'?'hr-xfer':b.action,mine=of(kind).filter(x=>x.no===no),seq=mine.length+1;
   let data;
   if(b.action==='hr-leave'){
    const old=b.id?current(mine).find(x=>x.id===b.id):null,start=clean(b.start,10),end=clean(b.end,10);
    if(b.id&&(!old||Number(b.v)!==old.seq))bad('تغير السجل، حدث الصفحة');
    if(!LEAVE.includes(b.type)||!LSTATUS.includes(b.status))bad('اختر نوع الإجازة والحالة');
    if(!isDate(start)||!isDate(end)||end<start||start<emp.hired)bad('تاريخ البداية والنهاية غير صحيح');
    const days=(Date.parse(end)-Date.parse(start))/864e5+1;if(days>365)bad('الإجازة لا تتجاوز 365 يوماً');
    if(b.status==='approved'&&current(mine).some(o=>o.id!==b.id&&o.status==='approved'&&o.start<=end&&start<=o.end))bad('توجد إجازة معتمدة متداخلة');
    data={id:old?old.id:op,type:b.type,start,end,days,status:b.status,notes:clean(b.notes,300)};
   }else if(kind==='hr-xfer'){
    const live=current(mine).filter(x=>!x.voided).sort((a,c)=>a.date.localeCompare(c.date)),prev=live.at(-1);
    if(b.action==='hr-xfer-void'){const why=clean(b.why,200);if(!prev||prev.id!==b.id||!why)bad('يلغى آخر نقل فقط، مع ذكر السبب');data={...prev,voided:true,why};}
    else{
     const date=clean(b.date,10),reason=clean(b.reason,200),from=prev&&prev.date>today?prev.to:emp.site;
     if(!isDate(date)||date<emp.hired||Date.parse(date)>Date.parse(today)+365*864e5||(prev&&date<=prev.date))bad('تاريخ النقل غير صحيح أو ليس بعد آخر نقل');
     if(!SITES.includes(b.to)||b.to===from||!reason)bad('اختر موقعاً مختلفاً واكتب السبب');
     data={id:op,from,to:b.to,date,reason};
    }
   }else{
    const money=v=>/^\d{1,7}(\.\d{1,2})?$/.test(String(v??''))?Number(v):bad('المبلغ: رقم غير سالب بخانتين عشريتين كحد أقصى');
    if(!isMonth(b.from))bad('اختر شهر السريان');
    data={id:op,from:b.from,base:money(b.base),allowance:b.allowance===''||b.allowance===undefined?0:money(b.allowance)};
   }
   // one numbered sequence per employee and kind: concurrent writes collide instead of both passing the checks
   try{await call('POST','WH%20Doc',{code:{'hr-leave':'HRL-','hr-xfer':'HRX-','hr-pay':'HRP-'}[kind]+no+'-'+seq,kind,site:emp.site,data:JSON.stringify({...data,no,seq,by:'018',op,...stamps(request)})});}
   catch(e){if(e.status===409)bad('تغير السجل، حدث الصفحة');throw e;}
   return reply({ok:'تم الحفظ'},200,head);
  }
  if(b.action==='hr-doc'||b.action==='hr-doc-void'){
   const old=b.id?files.filter(d=>d.id===b.id).sort((a,c)=>c.v-a.v)[0]:null;
   if(b.id&&(!old||Number(b.v)!==old.v||old.voided))bad('تغير السجل، حدث الصفحة');
   let data;
   if(b.action==='hr-doc-void'){const why=clean(b.why,200);if(!old||!why)bad('سبب الإلغاء إلزامي');data={...old,voided:true,why};}
   else{
    const no=old?old.no:clean(b.no,20).toUpperCase(),type=old?old.type:b.type,number=clean(b.number,40),issuer=clean(b.issuer,80),issued=clean(b.issued,10),expiry=clean(b.expiry,10);
    if(!latest.has(no))bad('اختر موظفاً من السجل');
    if(!TYPES.includes(type)||!DOCSTATUS.includes(b.status))bad('اختر نوع الوثيقة والحالة');
    if(!number||!issuer||!isDate(issued))bad('رقم الوثيقة وجهة الإصدار وتاريخ الإصدار إلزامية');
    if(expiry?!isDate(expiry)||expiry<issued:type!=='contract')bad('تاريخ الانتهاء إلزامي ولا يسبق الإصدار (يترك فارغاً للعقد المفتوح فقط)');
    data={id:old?old.id:op,no,type,number,issuer,issued,expiry,status:b.status,notes:clean(b.notes,300)};
   }
   const v=old?old.v+1:1;
   try{await call('POST','WH%20Doc',{code:'HRD-'+data.id+'-'+v,kind:'hr-doc',site:latest.get(data.no)?.site||'BASE',data:JSON.stringify({...data,v,by:'018',op,...stamps(request)})});}
   catch(e){if(e.status===409)bad('تغير السجل، حدث الصفحة');throw e;}
   return reply({ok:data.voided?'ألغيت الوثيقة (السجل محفوظ)':old?'حفظ التعديل':'أضيفت الوثيقة'},200,head);
  }
  if(b.action!=='hr-add'&&b.action!=='hr-edit')bad('الإجراء غير متاح');
  const no=clean(b.no,20).toUpperCase(),name=clean(b.name,80),job=clean(b.job,60),phone=clean(b.phone,20),hired=clean(b.hired,10);
  const rotation=b.rotation==='admin'?'admin':Number(b.rotation===undefined||b.rotation===''?45:b.rotation);
  if(!/^[A-Z0-9-]{1,20}$/.test(no))bad('الرقم الوظيفي: أرقام وحروف إنجليزية وشرطة فقط');
  if(!name||!job)bad('الاسم الكامل والوظيفة إلزاميان');
  if(!SITES.includes(b.site)||!STATUS.includes(b.status))bad('اختر الموقع والحالة');
  if(rotation!=='admin'&&!(Number.isInteger(rotation)&&rotation>=1&&rotation<=180))bad('الروتيشن: عدد أيام من 1 إلى 180 أو إداري');
  if(!isDate(hired))bad('تاريخ التعيين إلزامي');
  if(phone&&!/^\+?[0-9 -]{6,20}$/.test(phone))bad('رقم الهاتف غير صحيح');
  const old=latest.get(no);
  if(b.action==='hr-add'&&old)bad('الرقم الوظيفي مستخدم');
  if(b.action==='hr-edit'&&(!old||Number(b.v)!==old.v))bad('تغير السجل، حدث الصفحة');
  const v=old?old.v+1:1;
  try{await call('POST','WH%20Doc',{code:'HRE-'+no+'-'+v,kind:'hr-emp',site:b.site,data:JSON.stringify({no,v,name,job,site:b.site,rotation,hired,phone,status:b.status,by:'018',op,...stamps(request)})});}
  catch(e){if(e.status===409)bad('تغير السجل، حدث الصفحة');throw e;}
  return reply({ok:old?'حفظ التعديل':'أضيف الموظف'},200,head);
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}
