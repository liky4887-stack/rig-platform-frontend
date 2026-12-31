import {trace} from './rig-trace.mjs';
// Returns, tool custody, rig scrap, central scrap. Ledger moves only.
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const TECH={'005':'MECH','006':'ELEC','016':'CAMP'};
const camp=d=>d==='CAMP'||d==='PPE'; // only these stay scrappable at rig level
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const clean=(v,n=60)=>String(v??'').replace(/[|\r\n]/g,' ').trim().slice(0,n);
// wh-final-c2: numbers are kept in the ledger reason as "|" separated parts: "SN a,b", "Batch x" or "دفعة x × n".
const parted=r=>String(r||'').split('|').map(s=>s.trim());
const snOf=r=>parted(r).filter(s=>s.startsWith('SN ')&&s!=='SN غير مسجل').flatMap(s=>s.slice(3).split(',')).map(s=>s.trim()).filter(Boolean);
const lotsOf=r=>parted(r).flatMap(s=>s.startsWith('Batch ')?[{batch:s.slice(6).trim(),n:null}]:s.startsWith('دفعة ')?[...s.matchAll(/دفعة ([^×،]+?) ?× ?([0-9.]+)/g)].map(m=>({batch:m[1].trim(),n:Number(m[2])})):[]);
const scrapped=loc=>loc==='SCRAP'?'مسجل تالف من قبل':'';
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
   all('WH Item',['item_code','name_ar','name_en','discipline','has_serial','has_batch'])]);
  const item=c=>items.find(i=>i.item_code===c)||bad('صنف غير معروف');
  const label=c=>{const i=items.find(x=>x.item_code===c)||{};return c+' - '+(i.name_ar||i.name_en||'')};
  const kindOf=c=>{const d=item(c).discipline;return d==='PPE'?'CAMP':d;};
  const balance=(c,loc,st)=>moves.reduce((n,m)=>m.item!==c?n:n+(m.to_location===loc&&m.to_status===st?m.qty:0)-(m.from_location===loc&&m.from_status===st?m.qty:0),0);
  const mine=m=>String(m.from_location||'').startsWith(rig+'-');
  const reversed=n=>moves.reduce((s,m)=>s+(m.reverses===n?m.qty:0),0);
  const flags=c=>{const i=items.find(x=>x.item_code===c)||{};return {serial:!!i.has_serial,batch:!!i.has_batch};};
  // numbers the screen still has to ask for: tracked item and nothing usable recorded on the source movement
  const ask=(c,reason,n)=>({serial:flags(c).serial&&snOf(reason).length!==n,batch:flags(c).batch&&lotsOf(reason).length!==1});
  const issues=moves.filter(m=>rig&&mine(m)&&m.ref_doc==='ISSUE').map(m=>({name:m.name,item:m.item,at:m.from_location,left:m.qty-reversed(m.name),text:label(m.item)+' | '+m.reason})).filter(m=>m.left>0);
  const loans=moves.filter(m=>m.ref_doc==='CUSTODY'&&!reversed(m.name)&&(!rig||mine(m))).map(m=>{const [,who,due,cal]=String(m.reason).split('|');return {name:m.name,item:m.item,qty:m.qty,at:m.from_location,text:label(m.item),who,due,cal,ask:ask(m.item,m.reason,m.qty)};});
  const lots=moves.filter(m=>(String(m.to_location).endsWith('-SCRAP_TEMP')||(m.to_location==='LAHIB-SCRAP'&&/^(GRN|DMG)\|/.test(m.reason)))&&!String(m.ref_doc).startsWith('SCRAP:')).map(r=>{
   const steps=moves.filter(m=>m.ref_doc==='SCRAP:'+r.name).sort((a,b)=>String(a.creation).localeCompare(String(b.creation)));
   const last=steps.at(-1),tag=last?String(last.reason).split('|')[0]:'';
   const stage={'':'temp',send:'transit',recv:'pending',fixed:'pending',undo:'pending',d1:'wait2',d2:'destroyed',issueB:'issued',ship:'shipped',repl:'closed',replin:'closed',credit:'closed'}[tag]||tag;
   const grn=String(r.reason).startsWith('GRN|');
   const discipline=(items.find(i=>i.item_code===r.item)||{}).discipline,can=discipline==='PPE'?boss:!!tech&&tech===discipline;
   const history=steps.map(m=>String(m.creation).slice(0,16)+' '+m.actor+' '+m.reason);
   const d=moves.find(m=>m.ref_doc==='SCRAP:'+r.name&&String(m.reason).startsWith('d1|'));
   return {name:r.name,item:r.item,qty:r.qty,ask:ask(r.item,r.reason,r.qty),rig:r.to_location.split('-')[0],text:label(r.item),why:r.reason,warranty:r.bin==='W?',stage:grn&&!tag?'W':!tag&&String(r.reason).startsWith('DMG|')?'pending':stage,first:d&&d.actor,discipline,can:can&&!grn,history,last};
  }).filter(l=>!rig||(l.rig===rig&&camp(l.discipline)));
  const approved=[];
  if(id==='013')for(const o of await call('GET','WH%20Transfer?limit_page_length=30&filters='+encodeURIComponent(JSON.stringify([['state','=','Approved']])))){
   const t=await call('GET','WH%20Transfer/'+encodeURIComponent(o.name));if(t.lines.length===1)approved.push(t);
  }
  const damaged=id==='013'&&!post?(await call('GET','WH%20Doc?limit_page_length=0&fields='+encodeURIComponent(JSON.stringify(['code','site','data']))+'&filters='+encodeURIComponent(JSON.stringify([['kind','=','mech-dmg'],['status','=','open']])))).map(d=>{const x=JSON.parse(d.data);return {code:d.code,ask:flags(x.item),text:d.site+' | '+label(x.item)+' × '+x.qty+' | EQ '+x.eq+' | '+x.wo}}):[];
  if(!post)return reply({damaged,approved:approved.map(t=>({name:t.name,rig:t.rig,item:t.lines[0].item,asked:t.lines[0].qty_requested})),role:id,issues,loans:rig||boss||tech?loans.filter(l=>!tech||(tech==='CAMP'?kindOf(l.item)==='CAMP':['MECH','ELEC'].includes(kindOf(l.item)))):[],lots:lots.filter(l=>!tech||(tech==='CAMP'?l.discipline==='CAMP':['MECH','ELEC'].includes(l.discipline))).map(({last,...l})=>l).reverse(),items:rig?items:[]},200,head);

  const b=await request.json(),move=m=>call('POST','WH%20Stock%20Move',{actor:rig?rig+'-STORE':id,...m});
  const done=ok=>reply({ok},200,head),qty=Number(b.qty);
  const docPath=code=>'WH%20Doc/'+encodeURIComponent(code);
  const known=c=>call('GET','WH%20Doc?limit_page_length=0&fields='+encodeURIComponent(JSON.stringify(['code','kind','data']))+'&filters='+encodeURIComponent(JSON.stringify([['kind','in',['batch','serial']],['site','=',c]]))).then(l=>l.map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind})));
  // checks the typed (or already recorded) numbers of a tracked item; set() moves the serials to their new place
  const numbers=async(c,n,recorded,okLoc)=>{
   const f=flags(c),out={serials:[],batch:'',set:async()=>{}};
   if(!f.serial&&!f.batch)return out;
   const all=await known(c),recSN=snOf(recorded),recLots=lotsOf(recorded);
   if(f.serial){
    let sn=(Array.isArray(b.serials)?b.serials:String(b.serials??'').split(/[,،\n]/)).map(s=>clean(s)).filter(Boolean);
    if(!sn.length&&recSN.length===n)sn=recSN;
    if(!sn.length)bad('هذا الصنف يتتبع بالرقم التسلسلي: اكتب رقم Serial');
    if(sn.length!==n||new Set(sn).size!==n)bad('المطلوب '+n+' أرقام تسلسلية مختلفة، رقم لكل وحدة');
    const docs=sn.map(s=>{
     const d=all.find(x=>x.kind==='serial'&&x.serial===s);
     if(!d)bad('رقم تسلسلي غير معروف لهذا الصنف: '+s);
     if(recSN.length&&!recSN.includes(s))bad('الرقم '+s+' ليس ضمن أرقام هذه الحركة');
     const why=okLoc(s,d.loc,recSN.length>0);if(why)bad('الرقم '+s+' '+why);
     return d;
    });
    out.serials=sn;out.set=async loc=>{for(const d of docs)await call('PUT',docPath(d.code),{status:'out',data:JSON.stringify({serial:d.serial,loc})});};
   }
   if(f.batch){
    const batch=clean(b.batch)||(recLots.length===1?recLots[0].batch:'');
    if(!batch)bad('هذا الصنف يتتبع بالدفعة: اكتب رقم الدفعة (Batch)');
    if(!all.some(x=>x.kind==='batch'&&x.batch===batch))bad('رقم دفعة غير معروف لهذا الصنف: '+batch);
    if(recLots.length&&!recLots.some(x=>x.batch===batch))bad('الدفعة '+batch+' ليست ضمن هذه الحركة');
    out.batch=batch;
   }
   return out;
  };
  // counted: the quantity also enters the batch accounting of rig-trace (goods entering or leaving rig stock)
  const tagOf=(x,counted)=>{const t=[x.batch&&(counted?'دفعة '+x.batch+' × '+counted:'Batch '+x.batch),x.serials.length&&'SN '+x.serials.join(',')].filter(Boolean).join(' | ');if(t.length>80)bad('الأرقام كثيرة على حركة واحدة: قسّم الكمية');return t;};
  const plus=(text,t)=>t?text+' | '+t:text;
  if(b.action==='dmg-recv'){
   if(id!=='013')bad('استلام التالف لـ 013 فقط');
   const path=docPath(clean(b.code)),d=await call('GET',path);
   if(d.kind!=='mech-dmg'||d.status!=='open')bad('مستلمة من قبل أو غير موجودة');
   const x=JSON.parse(d.data);
   if(!moves.some(m=>m.ref_doc===d.code)){
    const site=String(d.site).split('-')[0],n=await numbers(x.item,x.qty,'',(s,loc)=>scrapped(loc)||(loc==='used'||loc===site?'':'ليس مصروفاً في '+site));
    const t=tagOf(n);
    await move({item:x.item,qty:x.qty,to_location:'LAHIB-SCRAP',to_status:'Quality Inspection',ref_doc:d.code,reason:('DMG|'+d.site+(t?' | '+t:'')+' | '+x.wo+' | EQ '+x.eq).slice(0,140)});
    await n.set('SCRAP');
   }
   await call('PUT',path,{status:'closed',data:JSON.stringify({...x,received:{by:id,at:new Date().toISOString()}}),modified:d.modified});
   return done('استلمت التالفة، بانتظار القرار الفني');
  }
  if(b.action==='return'){
   const s=issues.find(x=>x.name===b.move);if(!s)bad('اختر إذن الصرف');
   if(!(qty>0&&qty<=s.left))bad('المتبقي من الإذن '+s.left);
   const source=moves.find(m=>m.name===s.name).reason,prior=moves.filter(m=>m.reverses===s.name),returned=prior.flatMap(m=>snOf(m.reason));
   const n=await numbers(s.item,qty,source,(sn,loc,recorded)=>returned.includes(sn)?'أُرجع من قبل على هذا الإذن':scrapped(loc)||(loc==='used'||(!recorded&&loc===rig)?'':'ليس مصروفاً: موجود في الرصيد أو في موقع آخر'));
   const issued=lotsOf(source).filter(x=>x.batch===n.batch&&x.n!==null);
   if(issued.length){
    const left=issued.reduce((t,x)=>t+x.n,0)-prior.flatMap(m=>lotsOf(m.reason)).filter(x=>x.batch===n.batch).reduce((t,x)=>t+(x.n||0),0);
    if(qty>left)bad('المتبقي من الدفعة '+n.batch+' في هذا الإذن '+left);
   }
   await move({item:s.item,qty,to_location:s.at,to_status:'Unrestricted',reverses:s.name,ref_doc:'RETURN',reason:plus('إرجاع قطعة سليمة',tagOf(n,issued.length?qty:0))});
   await n.set(rig);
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
   const n=await numbers(c,qty,'',(s,loc)=>scrapped(loc)||(loc===rig?'':loc===rig+':CUS'?'في عهدة حالياً':'ليس في رصيد الحفارة')),t=tagOf(n);
   await move({item:c,qty,from_location:at,from_status:'Unrestricted',to_location:at,to_status:'Reserved',ref_doc:'CUSTODY',reason:['CUS',who,due,cal,...(t?[t]:[])].join('|')});
   await n.set(rig+':CUS');
   return done('سجلت العهدة');
  }
  if(b.action==='back'){
   const l=rig&&loans.find(x=>x.name===b.move);if(!l)bad('العهدة غير موجودة');
   const broken=!!b.broken;
   const n=await numbers(l.item,l.qty,moves.find(m=>m.name===l.name).reason,(s,loc,recorded)=>scrapped(loc)||(loc===(recorded?rig+':CUS':rig)?'':'ليس في هذه العهدة'));
   const t=tagOf(n,broken?l.qty:0);
   await move({item:l.item,qty:l.qty,from_location:l.at,from_status:'Reserved',to_location:broken?rig+'-SCRAP_TEMP':l.at,to_status:broken?'Blocked':'Unrestricted',reverses:l.name,reason:broken?['عهدة تالفة',t,l.who].filter(Boolean).join(' | '):plus('إرجاع عهدة',t)});
   await n.set(broken?'SCRAP':rig);
   return done(broken?'سجلت تالفة، تشحن إلى اللهيب 013':'رجعت العهدة');
  }
  if(b.action==='scrap'){
   if(!rig)bad('لأمين مخزن الحفارة فقط');
   const c=clean(b.item),why=clean(b.reason,100),kind=kindOf(c),at=rig+'-'+kind,stock=b.source==='stock';
   if(kind!=='CAMP')bad('لا رابش لهذا التخصص في الحفارة. القطعة التالفة تسلم إلى اللهيب 013');
   if(!why||!(qty>0&&qty<=1e6))bad('الكمية والسبب إلزاميان');
   if(stock&&qty>balance(c,at,'Unrestricted'))bad('المتاح '+balance(c,at,'Unrestricted'));
   const n=await numbers(c,qty,'',(s,loc)=>scrapped(loc)||(loc===rig||(!stock&&loc==='used')?'':'ليس في هذه الحفارة'));
   const t=tagOf(n,stock?qty:0);
   await move({item:c,qty,...(stock?{from_location:at,from_status:'Unrestricted'}:{}),to_location:rig+'-SCRAP_TEMP',to_status:'Blocked',bin:b.warranty?'W?':'',reason:t?(t+' | '+why).slice(0,140):why});
   await n.set('SCRAP');
   return done('دخلت الرابش المؤقت');
  }
  const l=lots.find(x=>x.name===b.lot);if(!l)bad('القطعة غير موجودة');
  const step=(tag,from,fs,to,ts,bin,extra)=>move({item:l.item,qty:l.qty,from_location:from,from_status:fs,...(to?{to_location:to,to_status:ts}:{}),bin:bin||'',ref_doc:'SCRAP:'+l.name,reason:plus(tag+'|'+clean(b.note,80),extra)});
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
  if(b.action==='recv'&&id==='013'&&(l.stage==='transit'||(l.stage==='temp'&&!camp(l.discipline)))){
   const source=moves.find(m=>m.name===l.name).reason;
   const n=await numbers(l.item,l.qty,source,(s,loc,recorded)=>recorded?'':scrapped(loc)||(loc==='used'||loc===l.rig?'':'ليس من هذه الحفارة'));
   const t=ask(l.item,source,l.qty),extra=t.serial||t.batch?tagOf(n):'';
   const moving=l.stage==='transit';
   await step('recv',moving?S:temp,moving?'In Transit':'Blocked',S,'Quality Inspection','',extra);
   await n.set('SCRAP');return done('استلمت باللهيب');
  }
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
