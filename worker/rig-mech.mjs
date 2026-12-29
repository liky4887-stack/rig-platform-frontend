// Mechanic depth (mech-a, mech-c1). Own rig or own BASE discipline only, add-only.
import {stamps} from './rig-time.mjs';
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
  const base=id[0]==='x',mine=id[0]==='b'&&'mh'.includes(id[3]);
  const role=base?(id[1]==='m'?'MECH':'ELEC'):mine?(id[3]==='m'?'MECH':'HES'):['001','002','005','006'].includes(id)?'VIEW':null;
  const worker=role==='MECH'||role==='ELEC';
  if(!role)return reply({error:'not_allowed'},403);
  if(new URL(request.url).searchParams.get('mech')==='probe')return reply({ok:true},200,head);
  const rig=base?'BASE':mine?'R'+id.slice(1,3):null,key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;
  if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const filters=[['kind','in',['mech-hrs','mech-chk','mech-wo','mech-req','mech-dmg']],...(rig?[['site','=',rig]]:[])];
  const docs=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc(JSON.stringify(['code','kind','site','status','data']))+'&filters='+enc(JSON.stringify(filters))))
   .map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site,status:d.status})).filter(d=>{const s=d.disc||'MECH';
    if(base)return d.rig==='BASE'&&s===role;
    return true;}).sort((a,b)=>b.at.localeCompare(a.at));
  const items=worker?(await call('GET','WH%20Item?limit_page_length=0&fields='+enc(JSON.stringify(['item_code','name_ar','name_en']))+'&filters='+enc(JSON.stringify([['discipline','=',role]])))):[];
  const of=k=>docs.filter(d=>d.kind===k),state=w=>w.events.at(-1).s,now=new Date().toISOString();
  if(!post){
   let wos=of('mech-wo').map(w=>({...w,state:state(w),...times(w.events,now),
    permit:role==='VIEW'&&w.rig==='BASE'&&id===((w.disc||'MECH')==='ELEC'?'006':'005')&&!!w.hazard&&!!w.loto&&!w.ptw,
    waiveAsk:role==='VIEW'&&id===((w.disc||'MECH')==='ELEC'?'006':'005')&&!!w.waive&&!w.waive.ok}));
   if(role==='HES')wos=wos.filter(w=>w.hazard&&!['closed','cancelled'].includes(w.state));
   const seen=new Set(),hours=role==='HES'?[]:of('mech-hrs').filter(h=>!seen.has(h.rig+h.eq)&&seen.add(h.rig+h.eq));
   return reply({role,rig,who:rig?rig+'-'+role:id,items:items.map(i=>[i.item_code,i.item_code+' - '+(i.name_ar||i.name_en||'')]),checks:CHECKS,hours,today:role==='HES'?[]:of('mech-chk').filter(c=>day(c.at)===day(now)),wos:wos.slice(0,60)},200,head);
  }
  const b=await request.json();
  if(role==='VIEW'&&!((b.action==='dmg-approve'&&(id==='005'||id==='006'))||(b.action==='mech-permit'&&(id==='005'||id==='006'))))return reply({error:'read_only_code'},403);
  const ts=stamps(request),done=ok=>reply({ok},200,head),by=rig?rig+'-'+role:id,eq=clean(b.equipment,40).toUpperCase(),note=clean(b.note);
  const add=(kind,pre,data)=>call('POST','WH%20Doc',{code:pre+'-'+rig+'-'+Date.now(),kind,site:rig,status:'open',data:JSON.stringify({by,at:ts.recorded_at,...ts,...(base?{disc:role}:{}),...data})});
  if(worker&&b.action==='mech-hours'){
   const value=Number(b.value);
   if(!eq||clean(b.value)===''||!(value>=0&&value<=1e7))bad('المعدة وقراءة العداد إلزامية');
   const last=of('mech-hrs').find(h=>h.eq===eq);
   if(last&&value<last.value&&!note)bad('القراءة أقل من السابقة ('+last.value+'). اكتب السبب، مثل تغيير العداد');
   await add('mech-hrs','HRS',{eq,value,prev:last?last.value:null,note});return done('سجلت القراءة');
  }
  if(worker&&b.action==='mech-check'){
   const result={};
   for(const k in CHECKS){if(!['ok','bad'].includes(b[k]))bad('أكمل كل بنود الفحص');result[k]=b[k];}
   if(!eq)bad('المعدة إلزامية');
   if(Object.values(result).includes('bad')&&!note)bad('اكتب ملاحظة للبند غير السليم');
   await add('mech-chk','CHK',{eq,result,note});return done('سجل الفحص');
  }
  if(role==='MECH'&&!base&&b.action==='mech-rigdown'){
   if(!eq||!note)bad('المعدة ووصف التوقف إلزاميان');
   if(of('mech-wo').some(w=>w.rigdown&&w.eq===eq&&!['closed','cancelled'].includes(state(w))))bad('يوجد بلاغ Rig-Down مفتوح لهذه المعدة');
   await add('mech-wo','WO',{eq,type:'CM',text:'Rig-Down: '+note,critical:true,rigdown:true,hazard:true,loto:'',ptw:null,events:[{s:'open',at:now,by}]});
   return done('سجل بلاغ Rig-Down. أبلغ أمين المخزن للصرف الطارئ');
  }
  if(worker&&b.action==='mech-wo'){
   if(!eq||!note||!['CM','PM'].includes(b.type))bad('المعدة والنوع والوصف إلزامية');
   await add('mech-wo','WO',{eq,type:b.type,text:note,hazard:b.hazard!==false,loto:'',ptw:null,events:[{s:'open',at:now,by}]});return done('فتح أمر الشغل');
  }
  const w=of('mech-wo').find(w=>w.code===b.code);if(!w)bad('أمر الشغل غير متاح لك');
  const d=await call('GET','WH%20Doc/'+enc(w.code)),x=JSON.parse(d.data),s=state(x);
  if(['closed','cancelled'].includes(s))bad('أمر الشغل منتهي');
  const event=(next,extra={})=>x.events.push({s:next,at:now,by,note,...extra});
  if(role==='VIEW'&&b.action==='dmg-approve'){
   if(id!==((x.disc||'MECH')==='ELEC'?'006':'005'))bad('ليس من تخصصك');
   if(!x.waive||x.waive.ok)bad('لا يوجد استثناء معلق');
   if(b.pass){x.waive.ok={by:id,at:now};event(s,{waive:'approved'});}
   else{if(!note)bad('سبب الرفض إلزامي');delete x.waive;event(s,{waive:'rejected'});}
  }else if(role==='HES'||role==='VIEW'){
   if(role==='VIEW'&&!(x.disc&&w.rig==='BASE'&&id===(x.disc==='ELEC'?'006':'005')))bad('ليس من صلاحيتك');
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
   const replaced=x.events.some(e=>e.s==='waiting')||of('mech-req').some(r=>r.rig===w.rig&&r.eq===x.eq&&['issue','transfer'].includes(r.type)&&r.at>=x.at&&r.result?.ok!==false);
   if(!of('mech-dmg').some(d=>d.wo===w.code)&&!x.waive?.ok){
    if(b.replaced==='yes'){
     const qty=Number(b.qty);
     if(!items.some(i=>i.item_code===b.item)||!(qty>0&&qty<=1e6))bad('اختر القطعة التالفة وكميتها');
     await add('mech-dmg','DMG',{wo:w.code,eq:x.eq,item:b.item,qty,note});
    }else if(replaced||b.replaced!=='no')bad('سجل تسليم القطعة التالفة إلى اللهيب 013، أو اطلب استثناء يعتمده مشرف التخصص (005 ميكانيكا، 006 كهرباء)');
   }
   event('closed');
  }else if(b.action==='dmg-waive'){
   if(!['working','waiting'].includes(s)||!note)bad('اكتب سبب الاستثناء أثناء تنفيذ الأمر');
   if(x.waive)bad('يوجد استثناء مسجل');
   x.waive={reason:note,by,at:now};event(s,{waive:'requested'});
  }else if(b.action==='mech-cancel'){
   if(x.events.some(e=>e.s==='working')||!note)bad('الإلغاء قبل بدء العمل فقط، مع السبب');
   event('cancelled');
  }else bad('الإجراء غير متاح');
  await call('PUT','WH%20Doc/'+enc(w.code),{status:['closed','cancelled'].includes(state(x))?'closed':'open',data:JSON.stringify(x),modified:d.modified});
  return done('حفظ');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}
