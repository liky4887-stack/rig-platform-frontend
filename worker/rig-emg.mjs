import {trace} from './rig-trace.mjs';
// Rig-Down emergency: issue now, approve within 24h.
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const SUP={MECH:'005',ELEC:'006',CAMP:'016',PPE:'016'};
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const clean=(v,n=60)=>String(v??'').replace(/[#|\r\n]/g,' ').trim().slice(0,n);
const tags=t=>String(t.audit_log||'').split('\n').map(x=>(x.match(/#EMG:(\S+)/)||[])[1]).filter(Boolean);
export async function emergency(request,env,reply,id,head){
 try{
  const post=request.method==='POST',key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;
  if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const list=(type,fields,filters,extra='')=>call('GET',encodeURIComponent(type)+'?limit_page_length=0&fields='+encodeURIComponent(JSON.stringify(fields))+'&filters='+encodeURIComponent(JSON.stringify(filters))+extra);
  const path=n=>'WH%20Transfer/'+encodeURIComponent(n);
  const balance=async(item,at)=>(await list('WH Stock Move',['qty','from_location','from_status','to_location','to_status'],[['item','=',item]])).reduce((n,m)=>n+(m.to_location===at&&m.to_status==='Unrestricted'?m.qty:0)-(m.from_location===at&&m.from_status==='Unrestricted'?m.qty:0),0);
  const itemOf=c=>call('GET','WH%20Item/'+encodeURIComponent(c));
  const rigStore=id[0]==='s'?'R'+id.slice(1):null,boss=id==='001'||id==='002';
  const load=async name=>{
   const t=await call('GET',path(name));if(!t.emergency)bad('ليست حركة طارئة');
   const l=t.lines[0],i=await itemOf(l.item),g=tags(t),sup=SUP[i.discipline];
   const rejected=g.includes('rej'),approved=g.includes('sup')&&g.includes('boss');
   const opened=(g.find(x=>x.startsWith('open:'))||'').slice(5),due=opened?new Date(Date.parse(opened)+864e5).toISOString():null;
   const can=!rejected&&!approved&&((id===sup&&!g.includes('sup'))||(boss&&!g.includes('boss')));
   const fate=['installed','returned'].find(x=>g.includes(x))||null;
   return {t,l,i,g,sup,v:{name:t.name,rig:t.rig,by:t.requested_by,item:l.item,label:i.name_ar||i.name_en,qty:l.qty_sent,equipment:t.equipment_id,why:t.reason,state:t.state,due,overdue:!approved&&!rejected&&!!due&&Date.parse(due)<Date.now(),status:rejected?'rejected':approved?'approved':'pending',sup,can,fate,settle:rejected&&!fate&&t.rig===rigStore,audit:t.audit_log}};
  };
  const stamp=(t,label,note,tag)=>(label+' | '+id+' | '+new Date().toISOString().slice(0,19)+'Z'+(note?' | '+note:'')+' #EMG:'+tag+'\n'+(t.audit_log||'')).slice(0,3000);
  if(!post){
   const open=await list('WH Transfer',['name'],[['emergency','=',1],...(rigStore?[['rig','=',rigStore]]:[])],'&order_by=creation%20desc');
   const rows=[];
   for(const o of open.slice(0,30)){const x=await load(o.name);if(boss||id==='013'||rigStore||x.sup===id)rows.push(x.v);}
   const items=rigStore||id==='013'?await list('WH Item',['item_code','name_ar','name_en','discipline'],[]):[];
   return reply({role:id,rows,items},200,head);
  }
  const b=await request.json();
  if(b.action==='issue'){
   if(!rigStore&&id!=='013')bad('الصرف الطارئ من المخزن فقط');
   const rig=rigStore||clean(b.rig,3),item=clean(b.item),qty=Number(b.qty),count=Number(b.count),eq=clean(b.equipment),why=clean(b.reason,100);
   if(!/^R(0[1-9]|1[0-2])$/.test(rig)||!item||!(qty>0&&qty<=1e6))bad('الحفارة أو الصنف أو الكمية غير صحيحة');
   if(!eq||!why)bad('رقم المعدة وسبب التوقف إلزاميان');
   if(b.count===''||!(count>=0))bad('العد الفعلي إلزامي');
   if(qty>count)bad('الكمية أكبر من العد الفعلي');
   const i=await itemOf(item);if(!SUP[i.discipline])bad('لا يوجد مشرف معتمد لهذا التخصص');
   const kind=i.discipline==='PPE'?'CAMP':i.discipline,at=(rigStore?rig:'LAHIB')+'-'+kind,have=await balance(item,at);
   const note=[b.frozen?'حركة طارئة أثناء الجرد':'',count!==have?'فرق عد: فعلي '+count+' / النظام '+have:''].filter(Boolean).join(' - ');
   const by=rigStore?rig+'-STORE':'013';
   const tr=await trace(call,{code:item,site:rigStore?rig:'LAHIB',kind,qty,b,emergency:true});
   const t=await call('POST','WH%20Transfer',{rig,emergency:1,state:rigStore?'Received':'Picked',requested_by:by,sent_by:by,equipment_id:eq,reason:(why+(note?' | '+note:'')).slice(0,140),audit_log:stamp({},'طوارئ Rig-Down',note,'open:'+new Date().toISOString()),lines:[{item,qty_requested:qty,qty_sent:qty,...(rigStore?{qty_received:qty}:{})}]});
   await call('POST','WH%20Stock%20Move',{item,qty,from_location:at,from_status:'Unrestricted',...(rigStore?{}:{to_location:rig+'-'+kind,to_status:'In Transit'}),ref_doc:t.name,actor:by,reason:('طوارئ | '+tr.tag+'EQ '+eq+(note?' | '+note:'')).slice(0,140)});
   await tr.apply(rigStore?'used':rig);
   if(!rigStore)await call('PUT',path(t.name),{state:'In Transit'});
   return reply({ok:'تم الصرف الطارئ: '+t.name},200,head);
  }
  const {t,l,i,g,sup,v}=await load(clean(b.transfer)),note=clean(b.note,80);
  if(b.action==='approve'||b.action==='reject'){
   if(!v.can)bad('لا يوجد قرار مطلوب منك');
   const no=b.action==='reject';if(no&&!note)bad('سبب الرفض إلزامي');
   await call('PUT',path(t.name),{audit_log:stamp(t,no?'طوارئ مرفوضة للمراجعة الإدارية':'اعتماد لاحق',note,no?'rej':boss?'boss':'sup'),...(id===sup?{approved_by:id}:{}),modified:t.modified});
   return reply({ok:no?'سجل الرفض':'سجل اعتمادك'},200,head);
  }
  if(!v.settle)bad('لا يوجد إجراء مطلوب');
  if(!['Received','Closed'].includes(t.state))bad('أكد استلام الشحنة أو أغلق تذكرتها أولاً');
  const kind=i.discipline==='PPE'?'CAMP':i.discipline,at=t.rig+'-'+kind,sent013=t.requested_by==='013';
  const qty=sent013?Number(l.qty_received):Number(l.qty_sent);
  if(b.action==='installed'){
   const issue=sent013&&qty>0&&await balance(l.item,at)>=qty;
   await call('PUT',path(t.name),{audit_log:stamp(t,'رُكبت وتبقى على المعدة',note,'installed'),modified:t.modified});
   if(issue)await call('POST','WH%20Stock%20Move',{item:l.item,qty,from_location:at,from_status:'Unrestricted',ref_doc:t.name,actor:id,reason:('طوارئ مرفوضة | EQ '+t.equipment_id).slice(0,140)});
   return reply({ok:'سجلت: محملة على المعدة'},200,head);
  }
  if(b.action==='return'){
   const moves=await list('WH Stock Move',['name','from_location','to_location','reverses'],[['ref_doc','=',t.name]]);
   const orig=moves.find(m=>m.from_location===(sent013?'LAHIB-'+kind:at)&&!m.reverses);
   if(!orig||!(qty>0))bad('لا توجد كمية للإرجاع');
   if(moves.some(m=>m.reverses===orig.name))bad('أرجعت من قبل');
   if(sent013&&await balance(l.item,at)<qty)bad('الرصيد لا يكفي للإرجاع');
   await call('PUT',path(t.name),{audit_log:stamp(t,'لم تركب - قيد عكسي',note,'returned'),modified:t.modified});
   await call('POST','WH%20Stock%20Move',{item:l.item,qty,...(sent013?{from_location:at,from_status:'Unrestricted',to_location:'LAHIB-'+kind}:{to_location:at}),to_status:'Unrestricted',reverses:orig.name,ref_doc:t.name,actor:id,reason:'إرجاع طوارئ مرفوضة'});
   return reply({ok:'تم القيد العكسي'},200,head);
  }
  bad('عملية غير معروفة');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:'write_failed_check_log'},503);}
}
