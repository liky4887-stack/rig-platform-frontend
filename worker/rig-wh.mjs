// Read-only warehouse data for codes 013, 002, 001.
import {actorCookie,scopedRigSlots} from './rig-scoped-panels.mjs';
import {emergency} from './rig-emg.mjs';
import {parts} from './rig-parts.mjs';
import {guard,counts} from './rig-ops.mjs';
import {stock} from './rig-stock.mjs';
import {trace} from './rig-trace.mjs';
import {buy} from './rig-buy.mjs';
import {r2r} from './rig-r2r.mjs';
import {site} from './rig-site.mjs';
import {photo} from './rig-photo.mjs';
import {dash} from './rig-dash.mjs';
import {crew} from './rig-crew.mjs';
import {mech} from './rig-mech.mjs';
import {mechb} from './rig-mech-b.mjs';
import {gate} from './rig-gate.mjs';
import {elec} from './rig-elec.mjs';
import {hr} from './rig-hr.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
async function sign(key,text){
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return [...new Uint8Array(await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export async function warehouse(request,env,reply,verify=scopedRigSlots){
 const write=request.method==='POST';
 if(!write&&request.method!=='GET')return reply({error:'method_not_allowed'},405);
 if(write&&request.headers.get('Origin')!==new URL(request.url).origin)return reply({error:'origin_not_allowed'},403);
 const actor=actorCookie(request),c=(request.headers.get('Cookie')||'').match(/__Host-rig_role=(001|002|003|005|006|013|014|015|016|018|s0[1-9]|s1[0-2]|b0[1-9][mectnhd]|b1[0-2][mectnhd]|x[me])\.([0-9a-f]{64})/);
 if(!actor)return reply({error:'sign_in_required'},401);
 const rs=c&&(c[1]==='018'||c[1][0]==='s'||c[1][0]==='b'||c[1][0]==='x'),code=c&&env['RIG_EMPLOYEE_CODE_'+(rs?'001':c[1])];
 if(!code||await sign(code,(rs?c[1]+':':'')+actor.split('=')[1])!==c[2])return reply({error:'not_allowed'},403);
 if((await verify(request,env)).individualAccess!=='verified')return reply({error:'sign_in_required'},401);
 const head={'X-Wh-Role':c[1]};
 if(new URL(request.url).searchParams.has('hr'))return hr(request,env,reply,c[1],head);
 if(c[1]==='018')return reply({error:'not_allowed'},403,head);
 if(new URL(request.url).searchParams.has('elec'))return elec(request,env,reply,c[1],head);
 if(c[1]==='003'&&['notes','probe'].includes(new URL(request.url).searchParams.get('dash')))return dash(request,env,reply,c[1],head);
 // 003 also reads the camp kitchen hygiene checks on the crew screen
 if(c[1]==='003'&&(new URL(request.url).searchParams.has('camp')||new URL(request.url).searchParams.get('crew')==='probe'))return crew(request,env,reply,c[1],head);
 // 003 (HSE office) reaches the safety screen only; HSE records keep their own idempotency, so they skip the op guard
 if(c[1]==='003')return new URL(request.url).searchParams.has('site')?site(request,env,reply,c[1],head):reply({error:'not_allowed'},403);
 if(new URL(request.url).searchParams.has('drl'))return crew(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('hse'))return site(request,env,reply,c[1],head);
 if(write){const g=await guard(request,env,reply,c[1]);if(g.res)return g.res;request=g.request;}
 if(c[1]==='xe'&&new URL(request.url).searchParams.has('elec'))return elec(request,env,reply,c[1],head);
 if(c[1]==='xe'&&new URL(request.url).searchParams.has('gate'))return gate(request,env,reply,c[1],head);
 if(c[1][0]==='x')return new URL(request.url).searchParams.has('mech')?mech(request,env,reply,c[1],head):reply({error:'not_allowed'},403);
 if(new URL(request.url).searchParams.has('gate'))return gate(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('dash'))return dash(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('mechb'))return mechb(request,env,reply,c[1],head);
 if(c[1]==='014'&&!new URL(request.url).searchParams.has('buy'))return reply({error:'not_allowed'},403);
 if(new URL(request.url).searchParams.has('photo')&&!new URL(request.url).searchParams.has('mech'))return photo(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('mech'))return mech(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('crew'))return crew(request,env,reply,c[1],head);
 if(['site','alerts','print'].some(k=>new URL(request.url).searchParams.has(k)))return site(request,env,reply,c[1],head);
 if(c[1][0]==='b'&&'hd'.includes(c[1][3]))return reply({error:'not_allowed'},403);
 if(c[1][0]==='b')return substitute(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('r2r'))return r2r(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('buy'))return buy(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('stock'))return stock(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('count'))return counts(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('parts'))return parts(request,env,reply,c[1],head);
 if(c[1]==='015')return reply({error:'not_allowed'},403);
 if(new URL(request.url).searchParams.has('emg'))return emergency(request,env,reply,c[1],head);
 if(new URL(request.url).searchParams.has('tickets')){
  try{return await tickets(request,env,reply,c[1],head);}
  catch(e){return e.user?reply({error:e.message},409):reply({error:'erp_unavailable'},503);}
 }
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
   list('WH Transfer',['name','rig','state','emergency','requested_by','creation','reason','audit_log'],500)]);
  return reply({items,moves,transfers},200,head);
 }catch{return reply({error:'erp_unavailable'},503);}
}

const bad=m=>{const e=Error(m);e.user=true;throw e;};
async function act(b,env){
 if(['receive','fulfil'].includes(b.action))bad('من صفحة المخزون /stock');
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
  if(m.from_location||m.reverses||/^(SCRAP:|CC-|PR-|DMG-)/.test(m.ref_doc)||String(m.to_location).endsWith('SCRAP_TEMP')||!text(b.reason))bad('العكس للاستلام فقط ومع سبب');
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
  bad('الصرف المباشر موقوف: من طلب معتمد أو طوارئ Rig-Down');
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

async function store(request,env,reply,rig,head,who=rig+'-STORE',absent=''){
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
   list('WH Item',['item_code','name_ar','name_en','oem','discipline','uom','has_serial','has_batch'],[]),
   list('WH Stock Move',F,[['to_location','like',rig+'-%']]),
   list('WH Stock Move',F,[['from_location','like',rig+'-%']]),
   list('WH Transfer',['name'],[['rig','=',rig],['state','in',['Requested','Approved','Picked','Rejected','In Transit','Disputed','Closed']]],'&order_by=creation%20desc')]);
  const seen=new Set(),moves=[];
  for(const m of [...into,...out]){const k=JSON.stringify(m);if(seen.has(k))continue;seen.add(k);
   moves.push({...m,from_location:mine(m.from_location)?m.from_location:null,to_location:mine(m.to_location)?m.to_location:null});}
  const transfers=(await Promise.all(open.slice(0,20).map(t=>doc(t.name)))).map(t=>({name:t.name,state:t.state,creation:t.creation,audit:t.audit_log,lines:t.lines.map(l=>({line:l.name,item:l.item,asked:l.qty_requested,sent:l.qty_sent,good:l.qty_received,damaged:l.qty_damaged,short:l.qty_short}))}));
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
 await call('PUT','WH%20Transfer/'+encodeURIComponent(t.name),{state:issue?'Disputed':'Received',received_by:who,...(absent?{audit_log:(new Date().toISOString().slice(0,19)+'Z | '+who+' | استلام بالنيابة: '+absent+'\n'+(t.audit_log||'')).slice(0,3000)}:{}),reason:[t.reason,reason].filter(Boolean).join(' | ').slice(0,140),lines,modified:t.modified});
 for(let n=0;n<todo.length;n++){const d=todo[n],at=places[n];
  for(const [qty,status] of [[d.good,'Unrestricted'],[d.damaged,'Dispute']])
   if(qty>0)await call('POST','WH%20Stock%20Move',{item:d.item,qty,from_location:at,from_status:'In Transit',to_location:at,to_status:status,ref_doc:t.name,actor:who,reason});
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
  // wh-final-c1: a tracked item leaves only with numbers already known for it (same FEFO / serial rules as the other issues)
  let tr={tag:'',apply:async()=>{}};
  if(info.has_batch||info.has_serial){
   const batch=info.has_batch?text(b.batch):'',serials=info.has_serial&&Array.isArray(b.serials)?b.serials.map(s=>text(s)).filter(Boolean):[];
   if(info.has_batch&&!batch)bad('هذا الصنف يتتبع بالدفعة: اكتب رقم الدفعة (Batch)');
   if(info.has_serial){
    if(!serials.length)bad('هذا الصنف يتتبع بالرقم التسلسلي: اكتب رقم Serial');
    if(serials.length!==qty||new Set(serials).size!==qty)bad('المطلوب '+qty+' أرقام تسلسلية مختلفة، رقم لكل وحدة');
   }
   const known=(await list('WH Doc',['kind','data'],[['kind','in',['batch','serial']],['site','=',item]])).map(d=>({...JSON.parse(d.data),kind:d.kind}));
   const lot=known.find(x=>x.kind==='batch'&&x.batch===batch);
   if(info.has_batch&&!lot)bad('رقم دفعة غير معروف لهذا الصنف: '+batch);
   const odd=serials.find(s=>!known.some(x=>x.kind==='serial'&&x.serial===s));
   if(odd)bad('رقم تسلسلي غير معروف لهذا الصنف: '+odd);
   try{tr=await trace(call,{code:item,site:rig,kind,qty,b:{batch,serials}});}
   catch(e){
    if(!e.message.startsWith('TRACE:'))throw e;
    const first=JSON.parse(e.message.slice(6)).batch?.[0];
    bad(first&&first.batch!==batch?'اصرف أولاً من الدفعة الأقدم (FEFO): '+first.batch:'راجع الأرقام التسلسلية');
   }
   // the rig has no batch trail for this stock: keep the typed number, but never an expired one
   if(info.has_batch&&!tr.tag.includes('دفعة '+batch+' ×')){
    if(lot.exp<new Date(Date.now()+72e5).toISOString().slice(0,10))bad('الدفعة '+batch+' منتهية');
    tr={...tr,tag:'Batch '+batch+' | '+tr.tag};
   }
   if(tr.tag.length>100)bad('الأرقام كثيرة على حركة واحدة: اصرف على دفعات أصغر');
  }
  await call('POST','WH%20Stock%20Move',{item,qty,from_location:at,from_status:'Unrestricted',ref_doc:'ISSUE',actor:rig+'-STORE',reason:(tr.tag+'EQ '+eq+' | WO '+text(b.wo,30)+' | TO '+rig+'-'+to).slice(0,140)});
  await tr.apply('used');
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
  const list=(type,fields,filters,extra)=>call('GET',encodeURIComponent(type)+'?fields='+encodeURIComponent(JSON.stringify(fields))+'&filters='+encodeURIComponent(JSON.stringify(filters))+extra);
  // List every open request (names only), drop requesters this code can never see, read own requesters first.
  const skip={'016':/-(MECH|ELEC|HES|TP|NTP|DRL)$/,'005':/-(CAMP|HES)$/,'006':/-(CAMP|HES)$/}[id];
  const rank=o=>String(o.requested_by).endsWith('-'+APPROVES[id])?0:String(o.requested_by).endsWith('-STORE')?1:2;
  const [all,items,pobs]=await Promise.all([
   list('WH Transfer',['name','requested_by'],[['state','=','Requested']],'&limit_page_length=0&order_by=creation%20asc'),
   list('WH Item',['item_code','discipline'],[],'&limit_page_length=0'),
   id==='016'?list('WH Doc',['site','data'],[['kind','=','pob']],'&limit_page_length=400&order_by=creation%20desc'):[]]);
  const open=all.filter(o=>!skip.test(String(o.requested_by))).sort((a,b)=>rank(a)-rank(b));
  const disc=t=>items.find(i=>i.item_code===t.lines[0]?.item)?.discipline;
  const requests=[];
  // at most 40 documents are read, to stay within the Worker subrequest limit
  const docs=await Promise.all(open.slice(0,40).map(o=>doc(o.name)));
  for(const t of docs){const d=disc(t),own=d===APPROVES[id];
   if(!own&&!(id!=='016'&&['MECH','ELEC'].includes(d)))continue;
   const p=pobs.find(x=>x.site===t.rig);
   requests.push({name:t.name,rig:t.rig,by:t.requested_by,reason:(own?'':'[للاطلاع فقط] ')+t.reason+(p?' | POB الحالي '+JSON.parse(p.data).count:'')});}
  return reply({requests},200,head);
 }
 const b=await request.json(),t=await doc(String(b.transfer||''));
 if(t.state!=='Requested')bad('تم البت في الطلب');
 if(!await mine(t))bad('ليس من تخصصك');
 await call('PUT','WH%20Transfer/'+encodeURIComponent(t.name),{state:b.ok?'Approved':'Rejected',approved_by:id,modified:t.modified});
 return reply({ok:b.ok?'اعتمد':'رفض'},200,head);
}

const VERDICT={ok:'صالحة للاستخدام',repair:'تحتاج إصلاح',dead:'تالفة بالكامل'};
const DECIDE={writeoff:'اعتماد العجز',return:'إرجاع للهيب',scrap:'تحويل للرابش',close:'تم التسليم/الحل'};
async function tickets(request,env,reply,id,head){
 const post=request.method==='POST',boss=id==='001'||id==='002',tech={'005':'MECH','006':'ELEC'}[id];
 if(!boss&&!tech)return reply({error:'not_allowed'},403);
 const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;
 if(!key)return reply({error:'erp_key_missing'},503);
 const call=async(method,path,body)=>{
  const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
  if(!r.ok)throw Error('erp '+r.status);
  return (await r.json()).data;
 };
 const list=(type,fields,filters)=>call('GET',encodeURIComponent(type)+'?limit_page_length=0&fields='+encodeURIComponent(JSON.stringify(fields))+'&filters='+encodeURIComponent(JSON.stringify(filters)));
 const load=async name=>{
  const t=await call('GET','WH%20Transfer/'+encodeURIComponent(name));
  const moves=await list('WH Stock Move',['name','item','qty','from_location','from_status','to_location','to_status','reason'],[['ref_doc','=',t.name]]);
  const lines=[];
  for(const l of t.lines){
   const i=await call('GET','WH%20Item/'+encodeURIComponent(l.item)),kind=i.discipline==='PPE'?'CAMP':i.discipline,at=t.rig+'-'+kind;
   const mv=moves.filter(m=>m.item===l.item);
   const pool=s=>mv.reduce((n,m)=>n+(m.to_location===at&&m.to_status===s?m.qty:0)-(m.from_location===at&&m.from_status===s?m.qty:0),0);
   const done=ks=>mv.filter(m=>ks.some(k=>String(m.reason).startsWith('DEC:'+k))).reduce((n,m)=>n+m.qty,0);
   const transit=pool('In Transit'),dispute=pool('Dispute');
   const short=Math.max(0,(l.qty_short||0)-done(['writeoff','return','close-s'])),damaged=Math.max(0,(l.qty_damaged||0)-done(['scrap','close-d']));
   lines.push({item:l.item,name:i.name_ar||i.name_en,discipline:i.discipline,kind,at,sent:l.qty_sent,good:l.qty_received,short:l.qty_short,damaged:l.qty_damaged,openShort:short,openDamaged:damaged,transit,dispute,send:mv.find(m=>m.to_status==='In Transit')?.name});
  }
  return {t,lines};
 };
 if(!post){
  const open=await list('WH Transfer',['name'],[['state','in',['Disputed','Closed']]]);
  const out=[];
  for(const o of open.slice(0,30)){
   const {t,lines}=await load(o.name);
   if(tech&&!lines.some(l=>l.discipline===tech))continue;
   out.push({name:t.name,rig:t.rig,state:t.state,sender:t.sent_by,receiver:t.received_by,note:t.reason,tech:t.tech_note,audit:t.audit_log,lines});
  }
  return reply({role:id,tickets:out},200,head);
 }
 const bad=m=>{const e=Error(m);e.user=true;throw e;};
 const b=await request.json(),{t,lines}=await load(String(b.transfer||''));
 const note=String(b.note||'').trim().slice(0,80);
 if(t.state!=='Disputed')bad('التذكرة مغلقة');
 const path='WH%20Transfer/'+encodeURIComponent(t.name),when=new Date().toISOString().slice(0,19)+'Z';
 if(b.decision==='tech'){
  if(!tech||!VERDICT[b.verdict]||!lines.some(l=>l.discipline===tech&&l.openDamaged>0))bad('لا يوجد تالف من تخصصك');
  await call('PUT',path,{tech_note:(when+' | '+id+' | '+VERDICT[b.verdict]+' | '+note+'\n'+(t.tech_note||'')).slice(0,1000),modified:t.modified});
  return reply({ok:'سجل الحكم الفني'},200,head);
 }
 if(!boss)bad('القرار لـ 001 أو 002 فقط');
 if(!DECIDE[b.decision])bad('قرار غير معروف');
 if(!note)bad('السبب إلزامي');
 if(b.decision==='return'&&String(t.reason).startsWith('Rig-to-Rig'))bad('شحنة بين حفارتين: لا ترجع للهيب من هنا');
 const todo=[];
 for(const l of lines){
  let transit=l.transit,dispute=l.dispute;
  const take=(qty,tag,to,status,order)=>{
   for(const s of order){const have=s==='In Transit'?transit:dispute,n=Math.min(qty,have);if(n<=0)continue;
    todo.push({item:l.item,qty:n,from_location:l.at,from_status:s,...(to?{to_location:to,to_status:status}:{}),...(tag==='return'&&l.send?{reverses:l.send}:{}),reason:('DEC:'+tag+' | '+note).slice(0,140)});
    if(s==='In Transit')transit-=n;else dispute-=n;qty-=n;}
   if(qty>0)bad('رصيد المعلق لا يطابق التذكرة، راجع سجل الحركات');
  };
  const S=['In Transit','Dispute'],Dm=['Dispute'];
  if(b.decision==='writeoff'&&l.openShort)take(l.openShort,'writeoff',null,null,S);
  if(b.decision==='return'&&l.openShort)take(l.openShort,'return','LAHIB-'+l.kind,'Unrestricted',S);
  if(b.decision==='scrap'&&l.openDamaged)take(l.openDamaged,'scrap',l.at.split('-')[0]+'-SCRAP_TEMP','Blocked',Dm);
  if(b.decision==='close'){
   if(l.openDamaged)take(l.openDamaged,'close-d',l.at,'Unrestricted',Dm);
   if(l.openShort)take(l.openShort,'close-s',l.at,'Unrestricted',S);
  }
 }
 if(!todo.length)bad('لا توجد كمية معلقة لهذا القرار');
 const left=lines.reduce((n,l)=>n+l.openShort+l.openDamaged,0)-todo.reduce((n,m)=>n+m.qty,0);
 await call('PUT',path,{audit_log:(when+' | '+id+' | '+DECIDE[b.decision]+' | '+note+'\n'+(t.audit_log||'')).slice(0,3000),modified:t.modified});
 for(const m of todo)await call('POST','WH%20Stock%20Move',{actor:id,ref_doc:t.name,...m});
 if(left<=0)await call('PUT',path,{state:'Closed'});
 return reply({ok:left<=0?'تم القرار وأغلقت التذكرة':'تم القرار، وباقي كمية معلقة'},200,head);
}

async function substitute(request,env,reply,id,head){
 if(!new URL(request.url).searchParams.has('sub'))return reply({error:'not_allowed'},403);
 const post=request.method==='POST',key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;
 if(!key)return reply({error:'erp_key_missing'},503);
 const rig='R'+id.slice(1,3),kind={m:'MECH',e:'ELEC',c:'CAMP',t:'TP',n:'NTP'}[id[3]],who=rig+'-'+kind;
 const get=async path=>{const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{redirect:'manual',headers:{Authorization:'token '+key,Accept:'application/json'}});if(!r.ok)throw Error('erp '+r.status);return (await r.json()).data;};
 const mine=async t=>{const lines=[];for(const l of t.lines){const i=await get('WH%20Item/'+encodeURIComponent(l.item)),d=i.discipline==='PPE'?'CAMP':i.discipline;
  if(kind!=='TP'&&kind!=='NTP'&&d!==kind)return null;lines.push({line:l.name,label:l.item+' - '+(i.name_ar||i.name_en||''),sent:l.qty_sent});}return lines;};
 try{
  if(!post){
   const open=await get('WH%20Transfer?limit_page_length=30&filters='+encodeURIComponent(JSON.stringify([['rig','=',rig],['state','=','In Transit']])));
   const rows=[];for(const o of open){const t=await get('WH%20Transfer/'+encodeURIComponent(o.name)),lines=await mine(t);if(lines)rows.push({name:t.name,lines});}
   return reply({who,rows},200,head);
  }
  const b=await request.json(),t=await get('WH%20Transfer/'+encodeURIComponent(String(b.transfer||''))),absent=String(b.absent||'').trim().slice(0,100);
  if(t.rig!==rig||t.state!=='In Transit'||!await mine(t))bad('الشحنة غير متاحة لك');
  if(!absent&&kind!=='CAMP')bad('اكتب سبب غياب أمين المخزن');
  const body=JSON.stringify({transfer:t.name,reason:b.reason,lines:b.lines});
  return await store(new Request(request.url,{method:'POST',body}),env,reply,rig,head,who,absent);
 }catch(e){return e.user?reply({error:e.message},409):reply({error:'erp_unavailable'},503);}
}
