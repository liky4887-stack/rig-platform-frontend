// Mechanic depth (mech-a). Own rig only, add-only, server time.
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=100)=>String(v??'').trim().slice(0,n);
const CHECKS={oil:'مستوى الزيت',leak:'التسريبات',heat:'الحرارة والصوت'};
const day=t=>new Date(Date.parse(t)+72e5).toISOString().slice(0,10); // Libya UTC+2
export function times(events,now){
 let work=0,wait=0;
 events.forEach((e,i)=>{const d=Date.parse(events[i+1]?.at||now)-Date.parse(e.at);if(e.s==='working')work+=d;if(e.s==='waiting')wait+=d;});
 return {mttr:Math.round(work/6e4),waiting:Math.round(wait/6e4)};
}
export async function mech(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  const mine=id[0]==='b'&&'mh'.includes(id[3]),role=mine?(id[3]==='m'?'MECH':'HES'):['001','002','005'].includes(id)?'VIEW':null;
  if(!role)return reply({error:'not_allowed'},403);
  if(new URL(request.url).searchParams.get('mech')==='probe')return reply({ok:true},200,head);
  const rig=mine?'R'+id.slice(1,3):null,key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;
  if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const filters=[['kind','in',['mech-hrs','mech-chk','mech-wo']],...(rig?[['site','=',rig]]:[])];
  const docs=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc(JSON.stringify(['code','kind','site','status','data']))+'&filters='+enc(JSON.stringify(filters))))
   .map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site,status:d.status})).sort((a,b)=>b.at.localeCompare(a.at));
  const of=k=>docs.filter(d=>d.kind===k),state=w=>w.events.at(-1).s,now=new Date().toISOString();
  if(!post){
   let wos=of('mech-wo').map(w=>({...w,state:state(w),...times(w.events,now)}));
   if(role==='HES')wos=wos.filter(w=>w.hazard&&!['closed','cancelled'].includes(w.state));
   const seen=new Set(),hours=role==='HES'?[]:of('mech-hrs').filter(h=>!seen.has(h.rig+h.eq)&&seen.add(h.rig+h.eq));
   return reply({role,rig,checks:CHECKS,hours,today:role==='HES'?[]:of('mech-chk').filter(c=>day(c.at)===day(now)),wos:wos.slice(0,60)},200,head);
  }
  if(role==='VIEW')return reply({error:'read_only_code'},403);
  const b=await request.json(),done=ok=>reply({ok},200,head),by=rig+'-'+role,eq=clean(b.equipment,40).toUpperCase(),note=clean(b.note);
  const add=(kind,pre,data)=>call('POST','WH%20Doc',{code:pre+'-'+rig+'-'+Date.now(),kind,site:rig,status:'open',data:JSON.stringify({by,at:now,...data})});
  if(role==='MECH'&&b.action==='mech-hours'){
   const value=Number(b.value);
   if(!eq||clean(b.value)===''||!(value>=0&&value<=1e7))bad('المعدة وقراءة العداد إلزامية');
   const last=of('mech-hrs').find(h=>h.eq===eq);
   if(last&&value<last.value&&!note)bad('القراءة أقل من السابقة ('+last.value+'). اكتب السبب، مثل تغيير العداد');
   await add('mech-hrs','HRS',{eq,value,prev:last?last.value:null,note});return done('سجلت القراءة');
  }
  if(role==='MECH'&&b.action==='mech-check'){
   const result={};
   for(const k in CHECKS){if(!['ok','bad'].includes(b[k]))bad('أكمل كل بنود الفحص');result[k]=b[k];}
   if(!eq)bad('المعدة إلزامية');
   if(Object.values(result).includes('bad')&&!note)bad('اكتب ملاحظة للبند غير السليم');
   await add('mech-chk','CHK',{eq,result,note});return done('سجل الفحص');
  }
  if(role==='MECH'&&b.action==='mech-wo'){
   if(!eq||!note||!['CM','PM'].includes(b.type))bad('المعدة والنوع والوصف إلزامية');
   await add('mech-wo','WO',{eq,type:b.type,text:note,hazard:b.hazard!==false,loto:'',ptw:null,events:[{s:'open',at:now,by}]});return done('فتح أمر الشغل');
  }
  const w=of('mech-wo').find(w=>w.code===b.code);if(!w)bad('أمر الشغل غير متاح لك');
  const d=await call('GET','WH%20Doc/'+enc(w.code)),x=JSON.parse(d.data),s=state(x);
  if(['closed','cancelled'].includes(s))bad('أمر الشغل منتهي');
  const event=(next,extra={})=>x.events.push({s:next,at:now,by,note,...extra});
  if(role==='HES'){
   const ptwNo=clean(b.ptw,40);
   if(b.action!=='mech-permit'||!x.hazard||!x.loto||x.ptw)bad('لا يوجد طلب تصريح معلق');
   if(!ptwNo)bad('رقم التصريح PTW إلزامي');
   x.ptw={no:ptwNo,by,at:now};event(s,{ptw:ptwNo,loto:x.loto});
  }else if(b.action==='mech-loto'){
   if(!x.hazard||x.ptw||s==='working')bad('لا يلزم طلب تصريح الآن');
   if(!note)bad('اكتب نقاط العزل LOTO');
   x.loto=note;event(s,{loto:note});
  }else if(b.action==='mech-start'){
   if(s==='working')bad('العمل جار');
   if(x.hazard&&!x.ptw)bad('ممنوع البدء قبل تأكيد HES للتصريح والعزل');
   event('working');
  }else if(b.action==='mech-wait'){
   if(s!=='working'||!note)bad('الإيقاف أثناء العمل فقط، مع ذكر القطعة');
   event('waiting');x.ptw=null;x.loto=''; // new permit before resuming
  }else if(b.action==='mech-close'){
   if(s!=='working'||!note)bad('الإغلاق أثناء العمل فقط، مع وصف ما تم');
   event('closed');
  }else if(b.action==='mech-cancel'){
   if(x.events.some(e=>e.s==='working')||!note)bad('الإلغاء قبل بدء العمل فقط، مع السبب');
   event('cancelled');
  }else bad('الإجراء غير متاح');
  await call('PUT','WH%20Doc/'+enc(w.code),{status:['closed','cancelled'].includes(state(x))?'closed':'open',data:JSON.stringify(x),modified:d.modified});
  return done('حفظ');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}
