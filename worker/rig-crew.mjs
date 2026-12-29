// Rig crew screen. Own rig only, no prices or balances, records are add-only.
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=100)=>String(v??'').replace(/\|/g,' ').trim().slice(0,n);
const NAME={m:'MECH',e:'ELEC',c:'CAMP',t:'TP',n:'NTP',d:'DRL'};
const TYPES={MECH:{fault:'عطل',hours:'ساعات تشغيل',oil:'عينة زيت'},ELEC:{fault:'عطل',reading:'قراءة مولد / حمل',megger:'Megger / تأريض'},CAMP:{need:'ملاحظة / احتياج'},TP:{fault:'عطل',need:'ملاحظة'},NTP:{fault:'عطل',need:'ملاحظة'},DRL:{fault:'إبلاغ عطل',need:'احتياج الموقع'}};
const SEND={MECH:['ELEC'],ELEC:['MECH'],CAMP:[],TP:['MECH','ELEC'],NTP:['MECH','ELEC'],DRL:['TP','NTP','MECH','ELEC']};
export async function crew(request,env,reply,id,head){
 try{
  const office={'005':'MECH','006':'ELEC'}[id],who=id[0]==='b'?NAME[id[3]]:null,rig=who?'R'+id.slice(1,3):null;
  if(!who&&!office)return reply({error:'not_allowed'},403);
  if(new URL(request.url).searchParams.get('crew')==='probe')return reply({ok:true},200,head);
  const post=request.method==='POST',key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const list=(type,fields,filters=[],extra='')=>call('GET',enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(filters))+extra);
  const lead=who==='TP'||who==='NTP';
  const [items,docs]=await Promise.all([
   list('WH Item',['item_code','name_ar','name_en','discipline']),
   list('WH Doc',['code','kind','site','status','data'],[['kind','in',['crew','pob']],...(rig?[['site','=',rig]]:[])])]);
  const item=c=>items.find(i=>i.item_code===c)||{};
  const label=c=>c+' - '+(item(c).name_ar||item(c).name_en||'');
  const mayOrder=who==='MECH'||who==='ELEC'?i=>i.discipline===who:null;
  const maySend=who==='MECH'||who==='ELEC'?i=>i.discipline===who:who==='CAMP'?i=>i.discipline==='CAMP'||i.discipline==='PPE':null;
  const entries=docs.filter(d=>d.kind==='crew').map(d=>({code:d.code,rig:d.site,status:d.status,...JSON.parse(d.data)})).filter(e=>office||lead||e.by===who||e.to.includes(who)).sort((a,b)=>b.at.localeCompare(a.at));
  const mayClose=e=>e.status==='open'&&(lead||(office?e.by===office||e.to.includes(office):e.by===who||e.to.includes(who)));
  if(!post){
   const data={role:id,who:who||office,rig,entries:entries.slice(0,60).map(e=>({...e,close:mayClose(e),refer:!!who&&mayClose(e)&&SEND[who].length>0})),types:who?TYPES[who]:{},send:who?SEND[who]:[],
    order:mayOrder?items.filter(mayOrder).map(i=>[i.item_code,label(i.item_code)]):[],scrap:maySend?items.filter(maySend).map(i=>[i.item_code,label(i.item_code)]):[],
    custody:[],requests:[],pob:null,emergencies:[]};
   if(who){
    const pob=docs.filter(d=>d.kind==='pob').sort((a,b)=>b.code.slice(-10).localeCompare(a.code.slice(-10)))[0];
    if(pob)data.pob=JSON.parse(pob.data).count+' ('+pob.code.slice(-10)+')';
    const heads=await list('WH Transfer',['name'],[['rig','=',rig]],'&order_by=creation%20desc');
    const all=await Promise.all(heads.slice(0,30).map(t=>call('GET','WH%20Transfer/'+enc(t.name))));
    data.requests=all.filter(t=>lead||who==='DRL'||String(t.requested_by)===rig+'-'+who).map(t=>({name:t.name,state:t.state,text:t.lines.map(l=>label(l.item)+' × '+l.qty_requested).join('، ')}));
    data.emergencies=all.filter(t=>t.emergency&&(lead||who==='DRL')).map(t=>t.name+' | '+(t.reason||''));
    if(who==='MECH'||who==='ELEC'){
     const moves=await list('WH Stock Move',['name','item','qty','from_location','ref_doc','reason','reverses']);
     data.custody=moves.filter(m=>m.ref_doc==='CUSTODY'&&m.from_location===rig+'-'+who&&!moves.some(x=>x.reverses===m.name)).map(m=>{const [,person,due,cal]=String(m.reason).split('|');return label(m.item)+' × '+m.qty+' | '+person+' | الإرجاع '+due+(cal?' | المعايرة '+cal:'');});
    }
   }
   return reply(data,200,head);
  }
  const b=await request.json(),done=ok=>reply({ok},200,head),now=new Date().toISOString().slice(0,19)+'Z',me=rig?rig+'-'+who:id;
  const text=clean(b.text),equipment=clean(b.equipment,40),qty=Number(b.qty);
  if(b.action==='crew-add'&&who){
   if(!TYPES[who][b.type])bad('نوع غير مسموح');
   if(!text||!equipment)bad('المعدة والوصف إلزاميان');
   const to=(Array.isArray(b.to)?b.to:[]).filter(t=>SEND[who].includes(t));
   if(who==='DRL'&&!to.length)bad('اختر الجهة المبلغة');
   await call('POST','WH%20Doc',{code:'CRW-'+rig+'-'+Date.now(),kind:'crew',site:rig,status:'open',data:JSON.stringify({type:b.type,by:who,to,equipment,text,value:clean(b.value,40),at:now,log:[]})});
   return done('سجل');
  }
  if(['crew-note','crew-refer','crew-close'].includes(b.action)){
   const e=entries.find(e=>e.code===b.code);if(!e||!mayClose(e))bad('السجل غير متاح لك');
   if(!text)bad('اكتب الملاحظة');
   const d=await call('GET','WH%20Doc/'+enc(e.code)),x=JSON.parse(d.data);
   if(b.action==='crew-refer'){if(!who||!SEND[who].includes(b.target))bad('جهة غير مسموحة');if(!x.to.includes(b.target))x.to.push(b.target);}
   x.log.push(now+' '+me+(b.action==='crew-refer'?' أحال إلى '+b.target:b.action==='crew-close'?' أغلق':'')+': '+text);
   await call('PUT','WH%20Doc/'+enc(e.code),{status:b.action==='crew-close'?'closed':d.status,data:JSON.stringify(x),modified:d.modified});
   return done('حفظ');
  }
  if(b.action==='crew-order'&&mayOrder){
   const i=item(clean(b.item));if(!i.item_code||!mayOrder(i))bad('الصنف ليس من تخصصك');
   if(!(qty>0&&qty<=1e6)||!text||!equipment)bad('الكمية والمعدة والسبب إلزامية');
   await call('POST','WH%20Transfer',{rig,state:'Requested',requested_by:me,equipment_id:equipment,reason:(i.item_code+' x '+qty+' | '+equipment+' | '+text).slice(0,140),lines:[{item:i.item_code,qty_requested:qty}]});
   return done('رفع الطلب للاعتماد');
  }
  if(b.action==='crew-scrap'&&maySend){
   const i=item(clean(b.item));if(!i.item_code||!maySend(i))bad('الصنف ليس من تخصصك');
   if(!(qty>0&&qty<=1e6)||!text||!equipment)bad('الكمية والمعدة والسبب إلزامية');
   await call('POST','WH%20Stock%20Move',{item:i.item_code,qty,to_location:rig+'-SCRAP_TEMP',to_status:'Blocked',bin:b.warranty?'W?':'',actor:me,reason:(me+' | '+equipment+' | '+text).slice(0,140)});
   return done('دخلت الرابش المؤقت');
  }
  bad('الإجراء غير متاح');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}
