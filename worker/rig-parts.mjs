// Returns, tool custody, rig scrap, central scrap. Ledger moves only.
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const TECH={'005':'MECH','006':'ELEC'};
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const clean=(v,n=60)=>String(v??'').replace(/[|\r\n]/g,' ').trim().slice(0,n);
export async function parts(request,env,reply,id,head){
 try{
  const post=request.method==='POST',key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;
  const rig=id[0]==='s'?'R'+id.slice(1):null,boss=id==='001'||id==='002',tech=TECH[id];
  if(!rig&&!boss&&!tech&&id!=='013')return reply({error:'not_allowed'},403);
  if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const all=(type,fields)=>call('GET',encodeURIComponent(type)+'?limit_page_length=0&fields='+encodeURIComponent(JSON.stringify(fields)));
  const [moves,items]=await Promise.all([
   all('WH Stock Move',['name','item','qty','from_location','from_status','to_location','to_status','bin','ref_doc','reason','reverses','actor','creation']),
   all('WH Item',['item_code','name_ar','name_en','discipline'])]);
  const item=c=>items.find(i=>i.item_code===c)||bad('صنف غير معروف');
  const label=c=>{const i=items.find(x=>x.item_code===c)||{};return c+' - '+(i.name_ar||i.name_en||'')};
  const kindOf=c=>{const d=item(c).discipline;return d==='PPE'?'CAMP':d;};
  const balance=(c,loc,st)=>moves.reduce((n,m)=>m.item!==c?n:n+(m.to_location===loc&&m.to_status===st?m.qty:0)-(m.from_location===loc&&m.from_status===st?m.qty:0),0);
  const mine=m=>String(m.from_location||'').startsWith(rig+'-');
  const reversed=n=>moves.reduce((s,m)=>s+(m.reverses===n?m.qty:0),0);
  const issues=moves.filter(m=>rig&&mine(m)&&m.ref_doc==='ISSUE').map(m=>({name:m.name,item:m.item,at:m.from_location,left:m.qty-reversed(m.name),text:label(m.item)+' | '+m.reason})).filter(m=>m.left>0);
  const loans=moves.filter(m=>m.ref_doc==='CUSTODY'&&!reversed(m.name)&&(!rig||mine(m))).map(m=>{const [,who,due,cal]=String(m.reason).split('|');return {name:m.name,item:m.item,qty:m.qty,at:m.from_location,text:label(m.item),who,due,cal};});
  const lots=moves.filter(m=>String(m.to_location).endsWith('-SCRAP_TEMP')&&!String(m.ref_doc).startsWith('SCRAP:')).map(r=>{
   const steps=moves.filter(m=>m.ref_doc==='SCRAP:'+r.name).map(m=>String(m.reason).split('|')[0]);
   const has=s=>steps.includes(s),bin=['A','B','C','W'].find(has);
   const stage=has('d2')?'destroyed':has('d1')?'wait2':bin||(has('recv')?'pending':has('send')?'transit':'temp');
   const d=moves.find(m=>m.ref_doc==='SCRAP:'+r.name&&String(m.reason).startsWith('d1|'));
   return {name:r.name,item:r.item,qty:r.qty,rig:r.to_location.split('-')[0],text:label(r.item),why:r.reason,warranty:r.bin==='W?',stage,first:d&&d.actor,discipline:(items.find(i=>i.item_code===r.item)||{}).discipline};
  }).filter(l=>!rig||l.rig===rig);
  if(!post)return reply({role:id,issues,loans:rig||boss||tech?loans.filter(l=>!tech||kindOf(l.item)===tech):[],lots:lots.filter(l=>!tech||l.discipline===tech).reverse(),items:rig?items:[]},200,head);

  const b=await request.json(),move=m=>call('POST','WH%20Stock%20Move',{actor:rig?rig+'-STORE':id,...m});
  const done=ok=>reply({ok},200,head),qty=Number(b.qty);
  if(b.action==='return'){
   const s=issues.find(x=>x.name===b.move);if(!s)bad('اختر إذن الصرف');
   if(!(qty>0&&qty<=s.left))bad('المتبقي من الإذن '+s.left);
   await move({item:s.item,qty,to_location:s.at,to_status:'Unrestricted',reverses:s.name,ref_doc:'RETURN',reason:'إرجاع قطعة سليمة'});
   return done('رجع للرصيد المتاح');
  }
  if(b.action==='lend'){
   if(!rig)bad('لأمين مخزن الحفارة فقط');
   const c=clean(b.item),who=clean(b.who),due=clean(b.due,10),cal=clean(b.cal,10),kind=kindOf(c),at=rig+'-'+kind;
   const today=new Date().toISOString().slice(0,10),date=/^\d{4}-\d\d-\d\d$/;
   if(!who||!date.test(due)||due<today)bad('المستلم وتاريخ الإرجاع إلزاميان');
   if(kind==='ELEC'&&!date.test(cal))bad('تاريخ انتهاء المعايرة إلزامي للأجهزة الكهربائية');
   if(cal&&cal<today)bad('المعايرة منتهية، ممنوع التسليم');
   if(!(qty>0)||qty>balance(c,at,'Unrestricted'))bad('المتاح '+balance(c,at,'Unrestricted'));
   await move({item:c,qty,from_location:at,from_status:'Unrestricted',to_location:at,to_status:'Reserved',ref_doc:'CUSTODY',reason:['CUS',who,due,cal].join('|')});
   return done('سجلت العهدة');
  }
  if(b.action==='back'){
   const l=rig&&loans.find(x=>x.name===b.move);if(!l)bad('العهدة غير موجودة');
   const broken=!!b.broken;
   await move({item:l.item,qty:l.qty,from_location:l.at,from_status:'Reserved',to_location:broken?rig+'-SCRAP_TEMP':l.at,to_status:broken?'Blocked':'Unrestricted',reverses:l.name,reason:broken?'عهدة تالفة | '+l.who:'إرجاع عهدة'});
   return done(broken?'حولت للرابش المؤقت':'رجعت العهدة');
  }
  if(b.action==='scrap'){
   if(!rig)bad('لأمين مخزن الحفارة فقط');
   const c=clean(b.item),why=clean(b.reason,100),kind=kindOf(c),at=rig+'-'+kind,stock=b.source==='stock';
   if(!why||!(qty>0&&qty<=1e6))bad('الكمية والسبب إلزاميان');
   if(stock&&qty>balance(c,at,'Unrestricted'))bad('المتاح '+balance(c,at,'Unrestricted'));
   await move({item:c,qty,...(stock?{from_location:at,from_status:'Unrestricted'}:{}),to_location:rig+'-SCRAP_TEMP',to_status:'Blocked',bin:b.warranty?'W?':'',reason:why});
   return done('دخلت الرابش المؤقت');
  }
  const l=lots.find(x=>x.name===b.lot);if(!l)bad('القطعة غير موجودة');
  const step=(tag,from,fs,to,ts,bin)=>move({item:l.item,qty:l.qty,from_location:from,from_status:fs,...(to?{to_location:to,to_status:ts}:{}),bin:bin||'',ref_doc:'SCRAP:'+l.name,reason:tag+'|'+clean(b.note,80)});
  const S='LAHIB-SCRAP',temp=l.rig+'-SCRAP_TEMP';
  if(b.action==='send'&&rig&&l.stage==='temp'){
   if(balance(l.item,temp,'Blocked')<l.qty)bad('الرصيد لا يطابق');
   await step('send',temp,'Blocked',S,'In Transit');return done('سلمت لـ 014');
  }
  if(b.action==='recv'&&id==='013'&&l.stage==='transit'){await step('recv',S,'In Transit',S,'Quality Inspection');return done('استلمت باللهيب');}
  if(b.action==='verdict'&&tech&&l.discipline===tech&&l.stage==='pending'){
   const v=b.verdict;if(!['A','B','C','W'].includes(v))bad('قرار غير معروف');
   if(!clean(b.note))bad('اكتب ملاحظة القرار');
   await step(v,S,'Quality Inspection',S,{A:'Blocked',B:'Unrestricted',C:'Blocked',W:'Warranty RTV'}[v],v);return done('سجل القرار '+v);
  }
  if(b.action==='destroy'&&boss&&l.stage==='C'){await step('d1',S,'Blocked',S,'Reserved','C');return done('سجلت الموافقة الأولى');}
  if(b.action==='destroy'&&boss&&l.stage==='wait2'){
   if(l.first===id)bad('الموافقة الثانية من الكود الآخر');
   await step('d2',S,'Reserved',null,null,'C');return done('تم الإتلاف النهائي');
  }
  bad('الإجراء غير متاح لك أو تم من قبل');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:'write_failed_check_log'},503);}
}
