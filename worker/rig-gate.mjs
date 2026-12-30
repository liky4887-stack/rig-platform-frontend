// 001/002: expired-batch exceptions and receipts without PO. Stores escalate offline conflicts.
import {stock} from './rig-stock.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=120)=>String(v??'').trim().slice(0,n);
export async function gate(request,env,reply,id,head){
 try{
  const post=request.method==='POST',boss=id==='001'||id==='002',field=id[0]==='s'||id==='013'||(id[0]==='b'&&'me'.includes(id[3]))||id==='xe';
  if(!boss&&!(field&&post))return reply({error:'not_allowed'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok){const e=Error('erp '+r.status);e.status=r.status;throw e;}
   return (await r.json()).data;
  };
  const docs=kinds=>call('GET',enc('WH Doc')+'?limit_page_length=0&fields='+enc('["code","kind","site","status","data"]')+'&filters='+enc(JSON.stringify([['kind','in',kinds]])));
  const rows=async kinds=>(await docs(kinds)).map(d=>({code:d.code,kind:d.kind,site:d.site,status:d.status,...JSON.parse(d.data)}));
  if(!post){
   const all=await rows(['nopo','conflict','batch','exp-ok']),today=new Date(Date.now()+72e5).toISOString().slice(0,10);
   return reply({role:id,nopo:all.filter(x=>x.kind==='nopo'&&x.status==='pending'),conflicts:all.filter(x=>x.kind==='conflict').slice(-40).reverse(),
    expired:all.filter(x=>x.kind==='batch'&&x.exp<today).map(x=>({item:x.site,batch:x.batch,exp:x.exp,ok:all.some(o=>o.kind==='exp-ok'&&o.site===x.site&&o.batch===x.batch&&o.until>=today)}))},200,head);
  }
  const b=await request.json(),done=ok=>reply({ok},200,head),now=new Date().toISOString().slice(0,16)+'Z';
  if(b.action==='gate-conflict'&&field){
   const from=id==='013'?'013':id==='xe'?'BASE-ELEC':id[0]==='b'?'R'+id.slice(1,3)+(id[3]==='e'?'-ELEC':'-MECH'):'R'+id.slice(1)+'-STORE';
   // rig isolation: a queued entry that belongs to another site is raised without its content
   let text=clean(b.body,600);
   if(from.endsWith('-ELEC'))try{const x=JSON.parse(b.body);if(x.rig&&x.rig!==from.split('-')[0])text=clean(JSON.stringify({action:x.action,op:x.op,note:'محتوى موقع آخر محجوب'}),600);}catch{text='';}
   const code='CF-'+from+'-'+clean(b.opId,60).replace(/[^A-Za-z0-9_-]/g,'');
   try{await call('POST','WH%20Doc',{code,kind:'conflict',status:'open',data:JSON.stringify({from,error:clean(b.error),body:text,happened:clean(b.at,30),sent:now})});}
   catch(e){if(e.status!==409)throw e;}
   return done('رفع التعارض للإدارة');
  }
  if(!boss)bad('لـ 001 و002 فقط');
  if(b.action==='gate-exp'){
   const why=clean(b.reason);if(!why)bad('السبب إلزامي');
   const x=(await rows(['batch'])).find(x=>x.site===b.item&&x.batch===b.batch);if(!x)bad('الدفعة غير موجودة');
   const until=new Date(Date.now()+72e5+7*864e5).toISOString().slice(0,10);
   await call('POST','WH%20Doc',{code:'EXP-'+Date.now(),kind:'exp-ok',site:x.site,data:JSON.stringify({batch:x.batch,why,by:id,at:now,until})});
   return done('استثناء حتى '+until);
  }
  const d=await call('GET','WH%20Doc/'+enc(clean(b.code))),x=JSON.parse(d.data);
  if(b.action==='gate-seen'&&d.kind==='conflict'){await call('PUT','WH%20Doc/'+enc(d.code),{status:'seen',data:JSON.stringify({...x,seen:id+' '+now})});return done('تم الاطلاع');}
  if(b.action==='gate-nopo'&&d.kind==='nopo'){
   if(d.status!=='pending')bad('تم البت فيه');
   const save=(status,doc)=>call('PUT','WH%20Doc/'+enc(d.code),{status,data:JSON.stringify({...x,decided:id+' '+now}),modified:doc.modified});
   if(!b.pass){await save('rejected',d);return done('رفض');}
   await save('working',d);
   const body={...x.body,ref:d.code};
   const r=await stock(new Request(request.url,{method:'POST',body:JSON.stringify(body)}),env,reply,'013',head,true);
   const status=r.status??r.s,fresh=await call('GET','WH%20Doc/'+enc(d.code));
   if(status>=300){if(status===409)await save('pending',fresh);return r;}
   await save('approved',fresh);return done('اعتمد واستلم بوسم '+d.code);
  }
  bad('الإجراء غير متاح');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}
