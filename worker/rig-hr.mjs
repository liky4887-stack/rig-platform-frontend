// HR employee register. Add-only: every edit is a new numbered version, nothing is changed or deleted.
import {stamps} from './rig-time.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const enc=encodeURIComponent,clean=(v,n)=>String(v??'').trim().slice(0,n),bad=m=>{const e=Error(m);e.user=true;throw e;};
const SITES=[...Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0')),'BASE'];
const STATUS=['active','leave','suspended','ended'];
const TYPES=['contract','id','medical','h2s','iwcf','ddc','driving','fire','firstaid','height','permit'];
const DOCSTATUS=['valid','renewing','expired'];
const isDate=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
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
  if(!['018','001','002'].includes(id))return reply({error:'not_allowed'},403);
  if(post&&id!=='018')return reply({error:'read_only_code'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok){const e=Error('erp '+r.status);e.status=r.status;throw e;}
   return (await r.json()).data;
  };
  const kinds=['hr-emp','hr-doc',...(post?[]:['drl-ts','drl-act','pob','camp-day','camp-void'])];
  const all=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["code","kind","site","data"]')+'&filters='+enc(JSON.stringify([['kind','in',kinds]])))).map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site}));
  const docs=all.filter(d=>d.kind==='hr-emp').map(({code,kind,rig,...d})=>d),files=all.filter(d=>d.kind==='hr-doc').map(({code,kind,rig,...d})=>d);
  const latest=new Map();for(const d of docs.sort((a,b)=>a.v-b.v))latest.set(d.no,d);
  const today=new Date(Date.now()+72e5).toISOString().slice(0,10);
  if(!post)return reply({canEdit:id==='018',employees:[...latest.values()].sort((a,b)=>a.no.localeCompare(b.no,'en',{numeric:true})),documents:documents(files,latest,today),days:reconcile(all,today)},200,head);
  const b=await request.json(),op=clean(b.op,40);
  if(!/^[A-Za-z0-9-]{8,40}$/.test(op))bad('معرف العملية ناقص');
  if(docs.some(d=>d.op===op)||files.some(d=>d.op===op))return reply({ok:'مسجل من قبل'},200,head);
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
