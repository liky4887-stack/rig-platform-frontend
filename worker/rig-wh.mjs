// Read-only warehouse data for codes 013, 002, 001.
import {actorCookie,scopedRigSlots} from './rig-scoped-panels.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
async function sign(key,text){
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return [...new Uint8Array(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export async function warehouse(request,env,reply,verify=scopedRigSlots){
 const write=request.method==='POST';
 if(!write&&request.method!=='GET')return reply({error:'method_not_allowed'},405);
 if(write&&request.headers.get('Origin')!==new URL(request.url).origin)return reply({error:'origin_not_allowed'},403);
 const actor=actorCookie(request),c=(request.headers.get('Cookie')||'').match(/__Host-rig_role=(001|002|005|006|013|016|s0[1-9]|s1[0-2])\.([0-9a-f]{64})/);
 if(!actor)return reply({error:'sign_in_required'},401);
 const rs=c&&c[1][0]==='s',code=c&&env['RIG_EMPLOYEE_CODE_'+(rs?'001':c[1])];
 if(!code||await sign(code,(rs?c[1]+':':'')+actor.split('=')[1])!==c[2])return reply({error:'not_allowed'},403);
 if((await verify(request,env)).individualAccess!=='verified')return reply({error:'sign_in_required'},401);
 const head={'X-Wh-Role':c[1]};
 if(APPROVES[c[1]]){
  try{return await approve(request,env,reply,c[1],head);}
  catch(e){return e.user?reply({error:e.message},409):reply({error:'erp_unavailable'},503);}
 }
 if(rs){
  try{return await store(request,env,reply,'R'+c[1].slice(1),head);}
  catch(e){return e.user?reply({error:e.message},409):reply({error:'erp_unavailable'},503);}
 }
 if(write){
  if(c[1]!=='013')return reply({error:'read_only_code'},403);
  if(!env.RIG_WH_WRITE_KEY)return reply({error:'erp_key_missing'},503);
  try{return reply(await act(await request.json(),env),200);}
  catch(e){return e.user?reply({error:e.message},409):reply({error:'write_failed_check_log'},503);}
 }
 if(new URL(request.url).searchParams.has('probe'))return reply({ok:true},200,head);
 if(!env.RIG_WH_KEY)return reply({error:'erp_key_missing'},503);
 const list=async(type,fields,limit)=>{
  const u=(env.RIG_ERP_URL||ERP)+'/api/resource/'+encodeURIComponent(type)+'?fields='+encodeURIComponent(JSON.stringify(fields))+'&order_by=creation%20desc&limit_page_length='+limit;
  const r=await fetch(u,{headers:{Authorization:'token '+env.RIG_WH_KEY},redirect:'manual'});
  if(!r.ok)throw Error('erp '+r.status);
  return (await r.json()).data;
 };
 try{
  const [items,moves,transfers]=await Promise.all([
   list('WH Item',['item_code','name_ar','name_en','oem','discipline','uom','reorder_point'],0),
   list('WH Stock Move',['name','reverses','item','qty','from_location','from_status','to_location','to_status','bin','ref_doc','actor','creation'],0),
   list('WH Transfer',['name','rig','state','emergency','requested_by','creation','reason'],500)]);
  return reply({items,moves,transfers},200,head);
 }catch{return reply({error:'erp_unavailable'},503);}
}

const bad=m=>{const e=Error(m);e.user=true;throw e;};
async function act(b,env){
 const call=async(method,path,body)=>{
  const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+env.RIG_WH_WRITE_KEY,'Content-Type':'application/json',Accept:'application/json'}});
  if(!r.ok)throw Error('erp '+r.status);
  return (await r.json()).data;
 };
 const find=(type,filters,fields)=>call('GET',encodeURIComponent(type)+'?filters='+encodeURIComponent(JSON.stringify(filters))+'&fields='+encodeURIComponent(JSON.stringify(fields))+'&limit_page_length=0');
 const text=(v,n=140)=>String(v??'').trim().slice(0,n);
 const move=m=>call('POST','WH%20Stock%20Move',{actor:'013',...m});
 if(b.action==='item'){
  const d={name_ar:text(b.name_ar),name_en:text(b.name_en),oem:text(b.oem),discipline:b.discipline,uom:text(b.uom,20),reorder_point:Number(b.reorder_point)||0};
  if(!d.name_ar||!d.oem||!d.uom||!['MECH','ELEC','CAMP','FLEET','PPE'].includes(d.discipline))bad('بيانات ناقصة');
  if((await find('WH Item',[['oem','=',d.oem]],['item_code'])).length)bad('رقم المصنع OEM مسجل من قبل');
  const last=await find('WH Item',[['item_code','like',d.discipline+'-%']],['item_code']);
  const next=Math.max(0,...last.map(x=>Number(x.item_code.split('-')[1])||0))+1;
  d.item_code=d.discipline+'-'+String(next).padStart(5,'0');
  await call('POST','WH%20Item',d);return {ok:d.item_code};
 }
 const item=text(b.item),qty=Number(b.qty);
 const balance=async(loc)=>(await find('WH Stock Move',[['item','=',item]],['qty','from_location','from_status','to_location','to_status']))
  .reduce((n,m)=>n+(m.to_location===loc&&m.to_status==='Unrestricted'?m.qty:0)-(m.from_location===loc&&m.from_status==='Unrestricted'?m.qty:0),0);
 if(b.action==='reverse'){
  const name=encodeURIComponent(text(b.move)),m=await call('GET','WH%20Stock%20Move/'+name);
  if(m.from_location||m.reverses||!text(b.reason))bad('العكس للاستلام فقط ومع سبب');
  if((await find('WH Stock Move',[['reverses','=',m.name]],['name'])).length)bad('معكوس من قبل');
  const items=(await find('WH Stock Move',[['item','=',m.item]],['qty','from_location','from_status','to_location','to_status']));
  const have=items.reduce((n,x)=>n+(x.to_location===m.to_location&&x.to_status===m.to_status?x.qty:0)-(x.from_location===m.to_location&&x.from_status===m.to_status?x.qty:0),0);
  if(have<m.qty)bad('الرصيد لا يكفي للعكس');
  await move({item:m.item,qty:m.qty,from_location:m.to_location,from_status:m.to_status,reverses:m.name,reason:text(b.reason)});return {ok:'تم العكس'};
 }
 if(b.action==='fulfil'){
  const path='WH%20Transfer/'+encodeURIComponent(text(b.transfer)),t=await call('GET',path),l=t.lines[0];
  if(t.state!=='Approved'||t.lines.length!==1)bad('الطلب غير معتمد');
  if(!(qty>0&&qty<=l.qty_requested))bad('الكمية المطلوبة '+l.qty_requested);
  const i=await call('GET','WH%20Item/'+encodeURIComponent(l.item)),kind=i.discipline==='PPE'?'CAMP':i.discipline;
  const have=(await find('WH Stock Move',[['item','=',l.item]],['qty','from_location','from_status','to_location','to_status'])).reduce((n,m)=>n+(m.to_location==='LAHIB-'+kind&&m.to_status==='Unrestricted'?m.qty:0)-(m.from_location==='LAHIB-'+kind&&m.from_status==='Unrestricted'?m.qty:0),0);
  if(qty>have)bad('المتاح في اللهيب '+have+' فقط');
  await call('PUT',path,{state:'Picked',sent_by:'013',modified:t.modified,lines:[{...l,qty_sent:qty,remainder:qty<l.qty_requested?'Backorder':''}]});
  await move({item:l.item,qty,from_location:'LAHIB-'+kind,from_status:'Unrestricted',to_location:t.rig+'-'+kind,to_status:'In Transit',ref_doc:t.name});
  await call('PUT',path,{state:'In Transit'});return {ok:'خرج للنقل'};
 }
 if(!item||!(qty>0&&qty<=1e6))bad('الصنف أو الكمية غير صحيحة');
 const info=await call('GET','WH%20Item/'+encodeURIComponent(item));
 const kind=info.discipline==='PPE'?'CAMP':info.discipline;
 if(b.action==='receive'){
  if(!text(b.ref))bad('اكتب رقم أمر الشراء أو المستند');
  const status=b.qi?'Quality Inspection':'Unrestricted';
  await move({item,qty,to_location:'LAHIB-'+kind,to_status:status,ref_doc:text(b.ref),bin:text(b.bin,40)});return {ok:'تم الاستلام'};
 }
 if(b.action==='send'){
  const rig=text(b.rig,3),asked=Number(b.asked)||qty;
  if(!/^R(0[1-9]|1[0-2])$/.test(rig)||kind==='FLEET'||asked<qty)bad('الحفارة أو الكمية غير صحيحة');
  const have=await balance('LAHIB-'+kind);
  if(qty>have)bad('المتاح في اللهيب '+have+' فقط');
  const t=await call('POST','WH%20Transfer',{rig,state:'Picked',requested_by:'013',sent_by:'013',reason:text(b.reason),lines:[{item,qty_requested:asked,qty_sent:qty,remainder:asked>qty?'Backorder':''}]});
  await move({item,qty,from_location:'LAHIB-'+kind,from_status:'Unrestricted',to_location:rig+'-'+kind,to_status:'In Transit',ref_doc:t.name});
  await call('PUT','WH%20Transfer/'+encodeURIComponent(t.name),{state:'In Transit'});
  return {ok:'خرج للنقل: '+t.name};
 }
 bad('عملية غير معروفة');
}

async function store(request,env,reply,rig,head){
 const post=request.method==='POST';
 if(new URL(request.url).searchParams.has('probe'))return reply({ok:true},200,head);
 const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;
 if(!key)return reply({error:'erp_key_missing'},503);
 const call=async(method,path,body)=>{
  const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
  if(!r.ok)throw Error('erp '+r.status);
  return (await r.json()).data;
 };
 const list=(type,fields,filters,extra='')=>call('GET',encodeURIComponent(type)+'?limit_page_length=0&fields='+encodeURIComponent(JSON.stringify(fields))+'&filters='+encodeURIComponent(JSON.stringify(filters))+extra);
 const doc=name=>call('GET','WH%20Transfer/'+encodeURIComponent(name));
 const mine=v=>String(v||'').startsWith(rig+'-');
 if(!post){
  const F=['item','qty','from_location','from_status','to_location','to_status','creation'];
  const [items,into,out,open]=await Promise.all([
   list('WH Item',['item_code','name_ar','name_en','oem','discipline','uom'],[]),
   list('WH Stock Move',F,[['to_location','like',rig+'-%']]),
   list('WH Stock Move',F,[['from_location','like',rig+'-%']]),
   list('WH Transfer',['name'],[['rig','=',rig],['state','in',['Requested','Approved','Rejected','In Transit','Disputed']]],'&order_by=creation%20desc')]);
  const seen=new Set(),moves=[];
  for(const m of [...into,...out]){const k=JSON.stringify(m);if(seen.has(k))continue;seen.add(k);
   moves.push({...m,from_location:mine(m.from_location)?m.from_location:null,to_location:mine(m.to_location)?m.to_location:null});}
  const transfers=(await Promise.all(open.slice(0,20).map(t=>doc(t.name)))).map(t=>({name:t.name,state:t.state,creation:t.creation,lines:t.lines.map(l=>({line:l.name,item:l.item,asked:l.qty_requested,sent:l.qty_sent,good:l.qty_received,damaged:l.qty_damaged,short:l.qty_short}))}));
  return reply({rig,items,moves,transfers},200,head);
 }
 const bad=m=>{const e=Error(m);e.user=true;throw e;};
 const b=await request.json();
 if(b.action)return reply(await storeAct(b,rig,call,list),200,head);
 const t=await doc(String(b.transfer||''));
 if(t.rig!==rig)bad('الشحنة ليست لهذه الحفارة');
 if(t.state!=='In Transit')bad('الشحنة مستلمة من قبل');
 const reason=String(b.reason||'').trim().slice(0,140),todo=[];
 const lines=t.lines.map(l=>{
  const x=(b.lines||[]).find(y=>y.line===l.name),good=Number(x?.good),damaged=Number(x?.damaged||0);
  if(!x||!(good>=0)||!(damaged>=0)||good+damaged>l.qty_sent)bad('الكميات غير صحيحة');
  todo.push({item:l.item,good,damaged});
  return {...l,qty_received:good,qty_damaged:damaged,qty_short:l.qty_sent-good-damaged};
 });
 const issue=lines.some(l=>l.qty_damaged>0||l.qty_short>0);
 if(issue&&!reason)bad('اكتب سبب النقص أو التلف');
 const places=[];
 for(const d of todo){const i=await call('GET','WH%20Item/'+encodeURIComponent(d.item));places.push(rig+'-'+(i.discipline==='PPE'?'CAMP':i.discipline));}
 await call('PUT','WH%20Transfer/'+encodeURIComponent(t.name),{state:issue?'Disputed':'Received',received_by:rig+'-STORE',reason:[t.reason,reason].filter(Boolean).join(' | '),lines,modified:t.modified});
 for(let n=0;n<todo.length;n++){const d=todo[n],at=places[n];
  for(const [qty,status] of [[d.good,'Unrestricted'],[d.damaged,'Dispute']])
   if(qty>0)await call('POST','WH%20Stock%20Move',{item:d.item,qty,from_location:at,from_status:'In Transit',to_location:at,to_status:status,ref_doc:t.name,actor:rig+'-STORE',reason});
 }
 return reply({ok:issue?'تم الاستلام وفتحت تذكرة فرق':'تم الاستلام'},200,head);
}

const APPROVES={'005':'MECH','006':'ELEC','016':'CAMP'};
async function storeAct(b,rig,call,list){
 const text=(v,n=60)=>String(v??'').trim().slice(0,n),qty=Number(b.qty),item=text(b.item);
 if(!item||!(qty>0&&qty<=1e6))bad('الصنف أو الكمية غير صحيحة');
 const info=await call('GET','WH%20Item/'+encodeURIComponent(item));
 const kind=info.discipline==='PPE'?'CAMP':info.discipline,at=rig+'-'+kind;
 if(b.action==='issue'){
  const eq=text(b.equipment),to=text(b.to,10);
  if(!eq||!['TP','NTP','HES','MECH','ELEC','DRL','CAMP'].includes(to))bad('رقم المعدة والمستلم إلزامي');
  if((kind==='MECH'&&to==='ELEC')||(kind==='ELEC'&&to==='MECH'))bad('صنف تخصص آخر');
  const moves=await list('WH Stock Move',['qty','from_location','from_status','to_location','to_status'],[['item','=',item]]);
  const have=moves.reduce((n,m)=>n+(m.to_location===at&&m.to_status==='Unrestricted'?m.qty:0)-(m.from_location===at&&m.from_status==='Unrestricted'?m.qty:0),0);
  if(qty>have)bad('المتاح '+have+' فقط');
  await call('POST','WH%20Stock%20Move',{item,qty,from_location:at,from_status:'Unrestricted',ref_doc:'ISSUE',actor:rig+'-STORE',reason:'EQ '+eq+' | WO '+text(b.wo,30)+' | TO '+rig+'-'+to});
  return {ok:'تم الصرف'};
 }
 if(b.action==='request'){
  if(!['MECH','ELEC','CAMP'].includes(info.discipline))bad('هذا التخصص لا يطلب من هنا بعد');
  if(!text(b.reason))bad('اكتب السبب أو المعدة');
  await call('POST','WH%20Transfer',{rig,state:'Requested',requested_by:rig+'-STORE',reason:item+' x '+qty+' | '+(b.urgent?'عاجل | ':'')+text(b.reason),lines:[{item,qty_requested:qty}]});
  return {ok:'أرسل الطلب للاعتماد'};
 }
 bad('عملية غير معروفة');
}
async function approve(request,env,reply,id,head){
 const post=request.method==='POST';
 if(new URL(request.url).searchParams.has('probe'))return reply({ok:true},200,head);
 const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;
 if(!key)return reply({error:'erp_key_missing'},503);
 const call=async(method,path,body)=>{
  const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
  if(!r.ok)throw Error('erp '+r.status);
  return (await r.json()).data;
 };
 const doc=n=>call('GET','WH%20Transfer/'+encodeURIComponent(n));
 const mine=async t=>(await call('GET','WH%20Item/'+encodeURIComponent(t.lines[0].item))).discipline===APPROVES[id];
 if(!post){
  const open=await call('GET','WH%20Transfer?fields=%5B%22name%22%5D&limit_page_length=30&filters='+encodeURIComponent(JSON.stringify([['state','=','Requested']])));
  const requests=[];
  for(const o of open){const t=await doc(o.name);if(await mine(t))requests.push({name:t.name,rig:t.rig,by:t.requested_by,reason:t.reason});}
  return reply({requests},200,head);
 }
 const b=await request.json(),t=await doc(String(b.transfer||''));
 if(t.state!=='Requested')bad('تم البت في الطلب');
 if(!await mine(t))bad('ليس من تخصصك');
 await call('PUT','WH%20Transfer/'+encodeURIComponent(t.name),{state:b.ok?'Approved':'Rejected',approved_by:id,modified:t.modified});
 return reply({ok:b.ok?'اعتمد':'رفض'},200,head);
}
