import {trace} from './rig-trace.mjs';
// Returns, tool custody, rig scrap, central scrap. Ledger moves only.
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const TECH={'005':'MECH','006':'ELEC','016':'CAMP'};
const camp=d=>d==='CAMP'||d==='PPE'; // only these stay scrappable at rig level
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const clean=(v,n=60)=>String(v??'').replace(/[|\r\n]/g,' ').trim().slice(0,n);
export async function parts(request,env,reply,id,head){
 try{
  const post=request.method==='POST',key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;
  const rig=id[0]==='s'?'R'+id.slice(1):null,boss=id==='001'||id==='002',tech=TECH[id];
  if(!rig&&!boss&&!tech&&id!=='013'&&id!=='015')return reply({error:'not_allowed'},403);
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
  const lots=moves.filter(m=>(String(m.to_location).endsWith('-SCRAP_TEMP')||(m.to_location==='LAHIB-SCRAP'&&/^(GRN|DMG)\|/.test(m.reason)))&&!String(m.ref_doc).startsWith('SCRAP:')).map(r=>{
   const steps=moves.filter(m=>m.ref_doc==='SCRAP:'+r.name).sort((a,b)=>String(a.creation).localeCompare(String(b.creation)));
   const last=steps.at(-1),tag=last?String(last.reason).split('|')[0]:'';
   const stage={'':'temp',send:'transit',recv:'pending',fixed:'pending',undo:'pending',d1:'wait2',d2:'destroyed',issueB:'issued',ship:'shipped',repl:'closed',replin:'closed',credit:'closed'}[tag]||tag;
   const grn=String(r.reason).startsWith('GRN|');
   const discipline=(items.find(i=>i.item_code===r.item)||{}).discipline,can=discipline==='PPE'?boss:!!tech&&tech===discipline;
   const history=steps.map(m=>String(m.creation).slice(0,16)+' '+m.actor+' '+m.reason);
   const d=moves.find(m=>m.ref_doc==='SCRAP:'+r.name&&String(m.reason).startsWith('d1|'));
   return {name:r.name,item:r.item,qty:r.qty,rig:r.to_location.split('-')[0],text:label(r.item),why:r.reason,warranty:r.bin==='W?',stage:grn&&!tag?'W':!tag&&String(r.reason).startsWith('DMG|')?'pending':stage,first:d&&d.actor,discipline,can:can&&!grn,history,last};
  }).filter(l=>!rig||(l.rig===rig&&camp(l.discipline)));
  const approved=[];
  if(id==='013')for(const o of await call('GET','WH%20Transfer?limit_page_length=30&filters='+encodeURIComponent(JSON.stringify([['state','=','Approved']])))){
   const t=await call('GET','WH%20Transfer/'+encodeURIComponent(o.name));if(t.lines.length===1)approved.push(t);
  }
  const damaged=id==='013'&&!post?(await call('GET','WH%20Doc?limit_page_length=0&fields='+encodeURIComponent(JSON.stringify(['code','site','data']))+'&filters='+encodeURIComponent(JSON.stringify([['kind','=','mech-dmg'],['status','=','open']])))).map(d=>{const x=JSON.parse(d.data);return {code:d.code,text:d.site+' | '+label(x.item)+' × '+x.qty+' | EQ '+x.eq+' | '+x.wo}}):[];
  if(!post)return reply({damaged,approved:approved.map(t=>({name:t.name,rig:t.rig,item:t.lines[0].item,asked:t.lines[0].qty_requested})),role:id,issues,loans:rig||boss||tech?loans.filter(l=>!tech||(tech==='CAMP'?kindOf(l.item)==='CAMP':['MECH','ELEC'].includes(kindOf(l.item)))):[],lots:lots.filter(l=>!tech||(tech==='CAMP'?l.discipline==='CAMP':['MECH','ELEC'].includes(l.discipline))).map(({last,...l})=>l).reverse(),items:rig?items:[]},200,head);

  const b=await request.json(),move=m=>call('POST','WH%20Stock%20Move',{actor:rig?rig+'-STORE':id,...m});
  const done=ok=>reply({ok},200,head),qty=Number(b.qty);
  if(b.action==='dmg-recv'){
   if(id!=='013')bad('استلام التالف لـ 013 فقط');
   const path='WH%20Doc/'+encodeURIComponent(clean(b.code)),d=await call('GET',path);
   if(d.kind!=='mech-dmg'||d.status!=='open')bad('مستلمة من قبل أو غير موجودة');
   const x=JSON.parse(d.data);
   if(!moves.some(m=>m.ref_doc===d.code))await move({item:x.item,qty:x.qty,to_location:'LAHIB-SCRAP',to_status:'Quality Inspection',ref_doc:d.code,reason:('DMG|'+d.site+' | '+x.wo+' | EQ '+x.eq).slice(0,140)});
   await call('PUT',path,{status:'closed',data:JSON.stringify({...x,received:{by:id,at:new Date().toISOString()}}),modified:d.modified});
   return done('استلمت التالفة، بانتظار القرار الفني');
  }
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
   return done(broken?'سجلت تالفة، تشحن إلى اللهيب 013':'رجعت العهدة');
  }
  if(b.action==='scrap'){
   if(!rig)bad('لأمين مخزن الحفارة فقط');
   const c=clean(b.item),why=clean(b.reason,100),kind=kindOf(c),at=rig+'-'+kind,stock=b.source==='stock';
   if(kind!=='CAMP')bad('لا رابش لهذا التخصص في الحفارة. القطعة التالفة تسلم إلى اللهيب 013');
   if(!why||!(qty>0&&qty<=1e6))bad('الكمية والسبب إلزاميان');
   if(stock&&qty>balance(c,at,'Unrestricted'))bad('المتاح '+balance(c,at,'Unrestricted'));
   await move({item:c,qty,...(stock?{from_location:at,from_status:'Unrestricted'}:{}),to_location:rig+'-SCRAP_TEMP',to_status:'Blocked',bin:b.warranty?'W?':'',reason:why});
   return done('دخلت الرابش المؤقت');
  }
  const l=lots.find(x=>x.name===b.lot);if(!l)bad('القطعة غير موجودة');
  const step=(tag,from,fs,to,ts,bin)=>move({item:l.item,qty:l.qty,from_location:from,from_status:fs,...(to?{to_location:to,to_status:ts}:{}),bin:bin||'',ref_doc:'SCRAP:'+l.name,reason:tag+'|'+clean(b.note,80)});
  const po=async kind=>{
   const r=moves.find(m=>m.name===l.name);if(!String(r.reason).startsWith('GRN|')||!String(r.ref_doc).startsWith('PR-'))return;
   const path='WH%20Doc/'+encodeURIComponent(r.ref_doc),doc=await call('GET',path),d=JSON.parse(doc.data);
   d.defective-=l.qty;d[kind]=(d[kind]||0)+l.qty;
   await call('PUT',path,{status:d.forced||d.received+(d.credited||0)>=d.qty?'closed':'ordered',data:JSON.stringify(d),modified:doc.modified});
  };
  const S='LAHIB-SCRAP',temp=l.rig+'-SCRAP_TEMP';
  if(b.action==='send'&&rig&&l.stage==='temp'&&camp(l.discipline)){
   if(balance(l.item,temp,'Blocked')<l.qty)bad('الرصيد لا يطابق');
   await step('send',temp,'Blocked',S,'In Transit');return done('سلمت لـ 014');
  }
  if(b.action==='recv'&&id==='013'&&l.stage==='transit'){await step('recv',S,'In Transit',S,'Quality Inspection');return done('استلمت باللهيب');}
  if(b.action==='recv'&&id==='013'&&l.stage==='temp'&&!camp(l.discipline)){await step('recv',temp,'Blocked',S,'Quality Inspection');return done('استلمت باللهيب');}
  const note=clean(b.note,80),need=()=>{if(!note)bad('الملاحظة / المرجع إلزامي')};
  if(b.action==='verdict'&&l.can&&l.stage==='pending'){
   const v=b.verdict;if(!['A','B','C','W'].includes(v))bad('قرار غير معروف');
   need();
   await step(v,S,'Quality Inspection',S,{A:'Blocked',B:'Unrestricted',C:'Blocked',W:'Warranty RTV'}[v],v);return done('سجل القرار '+v);
  }
  if(b.action==='destroy'&&boss&&l.stage==='C'){await step('d1',S,'Blocked',S,'Reserved','C');return done('سجلت الموافقة الأولى');}
  if(b.action==='destroy'&&boss&&l.stage==='wait2'){
   if(l.first===id)bad('الموافقة الثانية من الكود الآخر');
   await step('d2',S,'Reserved',null,null,'C');return done('تم الإتلاف النهائي');
  }
  if(b.action==='undo'&&((l.can&&['A','B','C','W'].includes(l.stage))||(boss&&l.stage==='wait2'))){
   need();const m=l.last,first=l.stage==='wait2';
   await move({item:l.item,qty:l.qty,from_location:S,from_status:m.to_status,to_location:S,to_status:first?'Blocked':'Quality Inspection',bin:m.bin||'',reverses:m.name,ref_doc:'SCRAP:'+l.name,reason:(first?'C':'undo')+'|'+note});
   return done('سجل القيد العكسي');
  }
  if(b.action==='fixed'&&id==='013'&&l.stage==='A'){need();await step('fixed',S,'Blocked',S,'Quality Inspection','A');return done('رجعت للفحص الفني');}
  if(b.action==='issueB'&&id==='013'&&l.stage==='B'){
   const t=approved.find(x=>x.name===b.transfer),eq=clean(b.equipment);
   if(!t||t.lines[0].item!==l.item)bad('اختر طلباً معتمداً لنفس الصنف');
   const x=t.lines[0],kind=kindOf(l.item),path='WH%20Transfer/'+encodeURIComponent(t.name);
   if(!eq)bad('رقم المعدة إلزامي');
   if(l.qty>x.qty_requested)bad('كمية القطعة أكبر من المطلوب');
   const tr=await trace(call,{code:l.item,site:'LAHIB',kind,qty:l.qty,b,used:true});
   await call('PUT',path,{state:'Picked',sent_by:'013',equipment_id:eq,modified:t.modified,lines:[{...x,qty_sent:l.qty,remainder:l.qty<x.qty_requested?'Backorder':''}]});
   await move({item:l.item,qty:l.qty,from_location:S,from_status:'Unrestricted',to_location:t.rig+'-'+kind,to_status:'In Transit',bin:'B',ref_doc:'SCRAP:'+l.name,reason:('issueB|'+t.name+' | '+tr.tag+'EQ '+eq).slice(0,140)});
   await tr.apply(t.rig);
   await call('PUT',path,{state:'In Transit'});return done('خرج للنقل على '+t.rig);
  }
  if(b.action==='ship'&&id==='013'&&l.stage==='W'){need();await step('ship',S,'Warranty RTV',S,'In Transit','W');return done('سجل التسليم للمورد');}
  if(b.action==='repl'&&id==='013'&&l.stage==='shipped'){
   need();await step('replin',null,null,'LAHIB-'+kindOf(l.item),'Unrestricted');
   await step('repl',S,'In Transit',null,null,'W');await po('received');return done('استلم البديل وأغلق الملف');
  }
  if(b.action==='credit'&&id==='015'&&l.stage==='shipped'){need();await step('credit',S,'In Transit',null,null,'W');await po('credited');return done('أكد الإشعار وأغلق الملف');}
  bad('الإجراء غير متاح لك أو تم من قبل');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:'write_failed_check_log'},503);}
}
