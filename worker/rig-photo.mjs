// Damage photos: small JPEGs kept in WH Doc. Add only.
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const enc=encodeURIComponent;
export async function photo(request,env,reply,id,head){
 try{
  const rig=id[0]==='s'?'R'+id.slice(1):null,post=request.method==='POST';
  if(!rig&&!['001','002','005','006','013','016'].includes(id))return reply({error:'not_allowed'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const list=(type,fields,filters,extra='')=>call('GET',enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(filters))+extra);
  const refs=async()=>{
   const t=await list('WH Transfer',['name','rig','state'],[['state','in',['In Transit','Received','Disputed','Closed']],...(rig?[['rig','=',rig]]:[])],'&order_by=creation%20desc');
   const m=await list('WH Stock Move',['name','item','qty','to_location','bin','reason','ref_doc'],[['to_location','in',[...Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0')+'-SCRAP_TEMP'),'LAHIB-SCRAP']]]);
   const keep=rig?new Set((await list('WH Item',['item_code'],[['discipline','in',['CAMP','PPE']]])).map(i=>i.item_code)):null;
   const lots=m.filter(x=>(!keep||keep.has(x.item))&&!String(x.ref_doc).startsWith('SCRAP:')&&(x.to_location.endsWith('SCRAP_TEMP')||/^(GRN|DMG)\|/.test(x.reason))&&(!rig||x.to_location.startsWith(rig+'-')));
   return [...t.slice(0,60).map(x=>({ref:x.name,label:'شحنة '+x.name+' | '+x.rig+' | '+x.state})),...lots.slice(-60).reverse().map(x=>({ref:x.name,label:(x.bin==='W?'||x.to_location==='LAHIB-SCRAP'?'ضمان':'رابش')+' | '+x.item+' × '+x.qty+' | '+x.to_location}))];
  };
  const allowed=await refs();
  if(!post){
   const ref=new URL(request.url).searchParams.get('ref');
   if(!ref)return reply({refs:allowed},200,head);
   if(!allowed.some(a=>a.ref===ref))return reply({error:'not_allowed'},403);
   const rows=await list('WH Doc',['data'],[['kind','=','photo'],['site','=',ref]]);
   return reply({photos:rows.map(r=>JSON.parse(r.data))},200,head);
  }
  const b=await request.json(),ref=String(b.ref||''),img=String(b.img||'');
  if(!allowed.some(a=>a.ref===ref))return reply({error:'المرجع غير متاح لك'},409);
  if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img)||img.length>220000)return reply({error:'الصورة غير صالحة أو كبيرة'},409);
  if((await list('WH Doc',['code'],[['kind','=','photo'],['site','=',ref]])).length>=6)return reply({error:'الحد 6 صور لكل مرجع'},409);
  await call('POST','WH%20Doc',{code:'PH-'+ref+'-'+Date.now(),kind:'photo',site:ref,data:JSON.stringify({img,note:String(b.note||'').slice(0,100),by:rig?rig+'-STORE':id,at:new Date().toISOString().slice(0,16)+'Z'})});
  return reply({ok:'حفظت الصورة'},200,head);
 }catch{return reply({error:'erp_unavailable'},503);}
}
