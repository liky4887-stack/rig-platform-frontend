// Idempotency, count freeze, cycle count.
import {stamps} from './rig-time.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
function erp(env,key){return async(method,path,body)=>{
 const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
 if(!r.ok){const e=Error('erp '+r.status);e.status=r.status;throw e;}
 return (await r.json()).data;
};}
const q=(type,fields,filters=[])=>enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(filters));
const openCounts=async call=>(await call('GET',q('WH Doc',['code','site','status','data'],[['kind','=','count'],['status','in',['open','review']]]))).map(d=>({...d,data:JSON.parse(d.data)}));
// A failed mechanic write releases its operation id for resend. Stock actions are never released.
const RETRY=/^(mech-(?!part)|ho-|oil-step|camp-(supply|loss|note|close)$|pr-grn$)/;
export async function opFailed(env,request,id){
 try{
  const op=String(request.headers.get('X-Op-Id')||'');if(!/^[\w-]{8,60}$/.test(op))return;
  const call=erp(env,env.RIG_WH_WRITE_KEY),path='WH%20Doc/'+enc('OP-'+id+'-'+op),d=await call('GET',path);
  await call('PUT',path,{data:JSON.stringify({...JSON.parse(d.data),failed:true}),modified:d.modified});
 }catch{} // ERP unreachable: the id stays claimed
}
export async function guard(request,env,reply,id){
 let claimed=false;
 try{
  if(!env.RIG_WH_WRITE_KEY)return {res:reply({error:'erp_key_missing'},503)};
  const call=erp(env,env.RIG_WH_WRITE_KEY),url=new URL(request.url),op=String(request.headers.get('X-Op-Id')||'');
  if(/^[\w-]{8,60}$/.test(op)){
   try{await call('POST','WH%20Doc',{code:'OP-'+id+'-'+op,kind:'op',data:JSON.stringify(stamps(request))});claimed=true;}
   catch(e){
    if(e.status!==409)throw e;
    const action=String((await request.clone().json().catch(()=>({}))).action),path='WH%20Doc/'+enc('OP-'+id+'-'+op);
    const d=RETRY.test(action)?await call('GET',path):null,x=d&&JSON.parse(d.data||'{}');
    if(!x?.failed)return {res:reply({error:'هذه العملية وصلت من قبل. حدّث الصفحة وراجع السجل'},423)};
    await call('PUT',path,{data:JSON.stringify({...x,failed:false}),modified:d.modified});claimed=true;
   }
  }
  if(url.searchParams.has('count'))return {request};
  const open=await openCounts(call);if(!open.length)return {request};
  const b=await request.clone().json();
  if(String(b.action).startsWith('pr-')||String(b.action).startsWith('site-')||String(b.action).startsWith('fleet-')||String(b.action).startsWith('crew-')||/^(mech|oil|wo|req|ho|elec)-/.test(b.action)||String(b.action).startsWith('gate-')||b.action==='request'||b.action==='card'||b.action==='backorder'||b.action==='approve'||b.action==='reject'||b.action==='tech'||(!b.action&&'ok' in b))return {request};
  const rigs=[id[0]==='s'||id[0]==='b'?'R'+id.slice(1,3):'LAHIB'];
  let items=b.item?[b.item]:[];
  const ref=b.move||b.lot;
  if(ref)items.push((await call('GET','WH%20Stock%20Move/'+enc(ref))).item);
  if(b.transfer){const t=await call('GET','WH%20Transfer/'+enc(b.transfer));rigs.push(t.rig);items.push(...t.lines.map(l=>l.item));}
  if(b.rig)rigs.push(b.rig);
  const hit=open.find(c=>rigs.includes(c.site.split('-')[0])&&c.data.items.some(i=>items.includes(i)));
  if(!hit)return {request};
  if(url.searchParams.has('emg')&&b.action==='issue')return {request:new Request(request,{body:JSON.stringify({...b,frozen:true})})};
  return {res:reply({error:'مجمد للجرد '+hit.code+' (الطوارئ فقط)'},409)};
 }catch{if(claimed)await opFailed(env,request,id);return {res:reply({error:'write_failed_check_log'},503)};}
}
export async function counts(request,env,reply,id,head){
 try{
  const post=request.method==='POST',rig=id[0]==='s'?'R'+id.slice(1):null,boss=id==='001'||id==='002';
  if(!rig&&!boss&&id!=='013')return reply({error:'not_allowed'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=erp(env,key),site=rig||'LAHIB';
  const sites=boss?[]:(rig?['MECH','ELEC','CAMP']:['MECH','ELEC','CAMP','FLEET']).map(k=>site+'-'+k);
  const items=await call('GET',q('WH Item',['item_code','name_ar','name_en','discipline']));
  const cfg=async()=>{let d;try{d=JSON.parse((await call('GET','WH%20Doc/CFG')).data);}catch(e){if(e.status!==404)throw e;d={qty:2,pct:5,fresh:true};}return {...d,value:d.value||2500,pr:d.pr||10000};};
  if(!post){
   const rows=(await openCounts(call)).filter(c=>boss||c.site.startsWith(site+'-')).map(c=>({code:c.code,site:c.site,status:c.status,...c.data}));
   // wh-final-b2: money (LYD) is for 013 and 001 / 002; a rig storekeeper gets quantities only
   const full=await cfg(),money=boss||id==='013';
   const noCaps=({value,pr,pending,...c})=>({...c,...(pending&&{pending:{qty:pending.qty,pct:pending.pct,by:pending.by}})});
   return reply({role:id,sites,items,rows:money?rows:rows.map(({total,...c})=>c),cfg:money?full:noCaps(full)},200,head);
  }
  const b=await request.json(),done=ok=>reply({ok},200,head);
  if(b.action==='config'){
   if(!boss)bad('لـ 001 و002 فقط');
   const v={qty:Number(b.qty),pct:Number(b.pct),value:Number(b.value),pr:Number(b.pr)};if(!(v.value>0&&v.pr>0))bad('السقفان إلزاميان');if(!(v.qty>=0&&v.pct>=0)||b.qty===''||b.pct==='')bad('قيم غير صحيحة');
   const old=await cfg(),p=old.pending,ok=p&&p.by!==id&&p.qty===v.qty&&p.pct===v.pct&&p.value===v.value&&p.pr===v.pr;
   const data=JSON.stringify(ok?{...v,by:p.by+'+'+id}:{qty:old.qty,pct:old.pct,value:old.value,pr:old.pr,pending:{...v,by:id}});
   if(old.fresh)await call('POST','WH%20Doc',{code:'CFG',kind:'cfg',data});else await call('PUT','WH%20Doc/CFG',{data});
   return done(ok?'اعتمد الحد الجديد':'اقتراح مسجل، يلزم الكود الآخر بنفس القيم');
  }
  if(b.action==='start'){
   if(!sites.includes(b.site))bad('الموقع ليس من صلاحيتك');
   const kind=b.site.split('-')[1];
   let list=items.filter(i=>(i.discipline==='PPE'?'CAMP':i.discipline)===kind).map(i=>i.item_code);
   if(b.items?.length)list=list.filter(c=>b.items.includes(c));
   if(!list.length)bad('لا توجد أصناف');
   if(site==='LAHIB')for(const m of await call('GET',q('WH Stock Move',['item','qty','from_location','from_status','to_location','to_status'],[['item','in',list]])).then(all=>list.map(i=>({i,n:all.reduce((n,m)=>m.item!==i?n:n+(m.to_location===b.site&&m.to_status==='Reserved'?m.qty:0)-(m.from_location===b.site&&m.from_status==='Reserved'?m.qty:0),0)}))))if(m.n>0)bad('اشحن أو ألغ حجز '+m.i+' قبل الجرد');
   if((await openCounts(call)).some(c=>c.site===b.site))bad('يوجد جرد مفتوح لهذا الموقع');
   const code='CC-'+b.site+'-'+Date.now();
   await call('POST','WH%20Doc',{code,kind:'count',site:b.site,status:'open',data:JSON.stringify({items:list,by:id})});
   return done('بدأ الجرد وتجمد الموقع: '+code);
  }
  const path='WH%20Doc/'+enc(String(b.code||'')),c=await call('GET',path);
  if(c.kind!=='count'||!['open','review'].includes(c.status))bad('المحضر مغلق');
  if(!boss&&!c.site.startsWith(site+'-'))bad('ليس موقعك');
  const d=JSON.parse(c.data),save=status=>call('PUT',path,{status,data:JSON.stringify(d),modified:c.modified});
  const book=async code=>(await call('GET',q('WH Stock Move',['qty','from_location','from_status','to_location','to_status'],[['item','=',code]]))).reduce((n,m)=>n+(m.to_location===c.site&&m.to_status==='Unrestricted'?m.qty:0)-(m.from_location===c.site&&m.from_status==='Unrestricted'?m.qty:0),0);
  if(b.action==='cancel'){d.closed=id;await save('cancelled');return done('ألغي الجرد وفك التجميد');}
  if(b.action==='submit'&&c.status==='open'&&!boss){
   const big=await cfg();d.lines=[];d.big=false;d.total=0;
   const prices=Object.fromEntries((await call('GET',q('WH Doc',['code','data'],[['kind','=','price']]))).map(p=>[p.code.slice(2),JSON.parse(p.data).price]));
   for(const code of d.items){
    const v=b.actual?.[code],actual=Number(v);if(v===undefined||v===''||!(actual>=0))bad('أدخل العد الفعلي لكل صنف');
    const have=await book(code),diff=actual-have;d.lines.push({item:code,book:have,actual,diff});
    const price=prices[code];d.total+=Math.abs(diff)*(price||0);
    if(diff&&!(big.value>0&&price)&&(Math.abs(diff)>big.qty||Math.abs(diff)*100>big.pct*Math.abs(have)))d.big=true;
   }
   if(big.value>0&&d.total>big.value)d.big=true;
   d.counted=id;d.approvals=[];await save('review');
   return done(d.big?'رفع المحضر: فرق كبير (002 و001)':'رفع المحضر: ينتظر 002 أو 001');
  }
  if(b.action==='approve'&&c.status==='review'&&boss){
   if(d.approvals.includes(id))bad('اعتمدت من قبل');
   const final=!d.big||d.approvals.length>0;
   if(final)for(const l of d.lines)if(l.diff<0&&await book(l.item)<-l.diff)bad('الرصيد تغير، ألغ المحضر وأعد الجرد');
   d.approvals.push(id);await save(final?'approved':'review');
   if(final)for(const l of d.lines)if(l.diff)await call('POST','WH%20Stock%20Move',{item:l.item,qty:Math.abs(l.diff),...(l.diff>0?{to_location:c.site,to_status:'Unrestricted'}:{from_location:c.site,from_status:'Unrestricted'}),ref_doc:c.code,actor:id,reason:'تسوية جرد | '+d.approvals.join('+')});
   return done(final?'اعتمدت التسوية':'اعتمادك سجل، يلزم الكود الآخر');
  }
  bad('الإجراء غير متاح');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:'write_failed_check_log'},503);}
}
