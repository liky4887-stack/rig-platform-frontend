import {trace} from './rig-trace.mjs';
// Rig-to-Rig via 014. Each storeman sees only his own side.
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=80)=>String(v??'').trim().slice(0,n);
export async function r2r(request,env,reply,id,head){
 try{
  const post=request.method==='POST',wh=id==='013',tech={'005':'MECH','006':'ELEC'}[id],rig=id[0]==='s'?'R'+id.slice(1):null;
  if(!wh&&!tech&&!rig)return reply({error:'not_allowed'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const list=(type,fields,filters=[])=>call('GET',enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(filters)));
  const [items,docs]=await Promise.all([list('WH Item',['item_code','name_ar','name_en','discipline']),list('WH Doc',['code','status','data'],[['kind','=','r2r']])]);
  const item=c=>items.find(i=>i.item_code===c)||bad('صنف غير معروف');
  const kindOf=c=>item(c).discipline==='PPE'?'CAMP':item(c).discipline;
  const label=c=>{const i=items.find(x=>x.item_code===c)||{};return c+' - '+(i.name_ar||i.name_en||'')};
  const balances=()=>list('WH Stock Move',['item','qty','from_location','from_status','to_location','to_status']);
  const bal=(moves,c,at)=>moves.reduce((n,m)=>m.item!==c?n:n+(m.to_location===at&&m.to_status==='Unrestricted'?m.qty:0)-(m.from_location===at&&m.from_status==='Unrestricted'?m.qty:0),0);
  const rows=docs.map(d=>({code:d.code,status:d.status,...JSON.parse(d.data)}));
  if(!post){
   if(rig)return reply({role:id,rows:rows.filter(r=>r.from===rig&&r.status==='open').map(r=>({code:r.code,item:r.item,label:label(r.item),qty:r.qty,to:r.to,status:r.status}))},200,head);
   const moves=await balances();
   const stock=items.filter(i=>tech?i.discipline===tech:i.discipline!=='FLEET').map(i=>({item:i.item_code,label:label(i.item_code),rigs:Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0')).map(r=>[r,bal(moves,i.item_code,r+'-'+kindOf(i.item_code))]).filter(x=>x[1]>0)}));
   return reply({role:id,stock,rows:rows.filter(r=>!tech||kindOf(r.item)===tech).map(r=>({...r,label:label(r.item)})).reverse()},200,head);
  }
  const b=await request.json(),done=ok=>reply({ok},200,head);
  if(b.action==='r2r-new'&&(wh||tech)){
   const c=item(clean(b.item)).item_code,qty=Number(b.qty),from=clean(b.from,3),to=clean(b.to,3),note=clean(b.note),ok=/^R(0[1-9]|1[0-2])$/;
   if(!ok.test(from)||!ok.test(to)||from===to||!(qty>0&&qty<=1e6)||!note)bad('حفارتين مختلفتين والكمية والسبب إلزامية');
   if(kindOf(c)==='FLEET'||(tech&&kindOf(c)!==tech))bad('ليس من تخصصك');
   const have=bal(await balances(),c,from+'-'+kindOf(c));if(qty>have)bad('المتاح في '+from+' = '+have);
   const code='R2R-'+Date.now();
   await call('POST','WH%20Doc',{code,kind:'r2r',site:from,status:wh?'open':'suggested',data:JSON.stringify({item:c,qty,from,to,note,by:id})});
   return done(wh?'صدر الأمر '+code:'رفعت التوصية إلى 013');
  }
  const r=rows.find(r=>r.code===b.code);if(!r)bad('الأمر غير موجود');
  const d=await call('GET','WH%20Doc/'+enc(r.code));
  const save=(status,extra)=>call('PUT','WH%20Doc/'+enc(r.code),{status,data:JSON.stringify({...JSON.parse(d.data),...extra}),modified:d.modified});
  if(b.action==='r2r-confirm'&&wh&&d.status==='suggested'){await save('open',{confirmed:id});return done('صدر الأمر');}
  if(b.action==='r2r-cancel'&&wh&&['suggested','open'].includes(d.status)){
   if(!clean(b.note))bad('السبب إلزامي');await save('cancelled',{cancel:clean(b.note)});return done('ألغي');
  }
  if(b.action==='handover'&&rig===r.from&&d.status==='open'){
   if(b.item!==r.item)bad('الصنف لا يطابق');
   const kind=kindOf(r.item),at=rig+'-'+kind,have=bal(await balances(),r.item,at);if(r.qty>have)bad('المتاح '+have+' فقط');
   const tr=await trace(call,{code:r.item,site:rig,kind,qty:r.qty,b});
   await save('sent',{sent:new Date().toISOString().slice(0,19)+'Z'});
   const t=await call('POST','WH%20Transfer',{rig:r.to,state:'Picked',requested_by:'013',sent_by:rig+'-STORE',reason:'Rig-to-Rig عبر 014 | '+r.code,lines:[{item:r.item,qty_requested:r.qty,qty_sent:r.qty}]});
   await call('POST','WH%20Stock%20Move',{item:r.item,qty:r.qty,from_location:at,from_status:'Unrestricted',to_location:r.to+'-'+kind,to_status:'In Transit',ref_doc:t.name,actor:rig+'-STORE',reason:tr.tag.slice(0,140)});
   await tr.apply(r.to);
   await call('PUT','WH%20Transfer/'+enc(t.name),{state:'In Transit'});
   return done('سلمت إلى 014');
  }
  bad('الإجراء غير متاح');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:'write_failed_check_log'},503);}
}
