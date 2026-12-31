// HR employee register. Add-only: every edit is a new numbered version, nothing is changed or deleted.
import {stamps} from './rig-time.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const enc=encodeURIComponent,clean=(v,n)=>String(v??'').trim().slice(0,n),bad=m=>{const e=Error(m);e.user=true;throw e;};
const SITES=[...Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0')),'BASE'];
const STATUS=['active','leave','suspended','ended'];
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
  const docs=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["code","data"]')+'&filters='+enc('[["kind","=","hr-emp"]]'))).map(d=>JSON.parse(d.data));
  const latest=new Map();for(const d of docs.sort((a,b)=>a.v-b.v))latest.set(d.no,d);
  if(!post)return reply({canEdit:id==='018',employees:[...latest.values()].sort((a,b)=>a.no.localeCompare(b.no,'en',{numeric:true}))},200,head);
  const b=await request.json(),op=clean(b.op,40);
  if(!/^[A-Za-z0-9-]{8,40}$/.test(op))bad('معرف العملية ناقص');
  if(docs.some(d=>d.op===op))return reply({ok:'مسجل من قبل'},200,head);
  if(b.action!=='hr-add'&&b.action!=='hr-edit')bad('الإجراء غير متاح');
  const no=clean(b.no,20).toUpperCase(),name=clean(b.name,80),job=clean(b.job,60),phone=clean(b.phone,20),hired=clean(b.hired,10);
  const rotation=b.rotation==='admin'?'admin':Number(b.rotation===undefined||b.rotation===''?45:b.rotation);
  if(!/^[A-Z0-9-]{1,20}$/.test(no))bad('الرقم الوظيفي: أرقام وحروف إنجليزية وشرطة فقط');
  if(!name||!job)bad('الاسم الكامل والوظيفة إلزاميان');
  if(!SITES.includes(b.site)||!STATUS.includes(b.status))bad('اختر الموقع والحالة');
  if(rotation!=='admin'&&!(Number.isInteger(rotation)&&rotation>=1&&rotation<=180))bad('الروتيشن: عدد أيام من 1 إلى 180 أو إداري');
  if(!/^\d{4}-\d\d-\d\d$/.test(hired)||Number.isNaN(Date.parse(hired)))bad('تاريخ التعيين إلزامي');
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
