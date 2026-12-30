// POB and PPE (?site), alerts (?alerts), printable forms (?print).
import {stamps} from './rig-time.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=80)=>String(v??'').replace(/\|/g,' ').trim().slice(0,n);
const day=(add=0)=>new Date(Date.now()+72e5+add*864e5).toISOString().slice(0,10);
// HSE: Stop Cards and incidents. Add-only records; a closure is a second record with a unique code.
const CLS={near:'Near Miss',aid:'First Aid',medical:'Medical',property:'Property',env:'Environmental',lti:'LTI'};
const SEV=['low','medium','high','critical'],STOP=['safe','act','condition'];
const serious=x=>x.cls!=='near'||x.sev==='high'||x.sev==='critical';
async function hse(request,env,reply,id,head){
 const post=request.method==='POST',rig=id[0]==='b'&&id[3]==='h'?'R'+id.slice(1,3):null,office=id==='003',boss=id==='001'||id==='002';
 if(!rig&&!office&&!boss)return reply({error:'not_allowed'},403);
 const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
 const call=async(method,path,body)=>{
  const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
  if(!r.ok){const e=Error('erp '+r.status);e.status=r.status;throw e;}
  return (await r.json()).data;
 };
 const add=async(code,kind,site,data)=>{try{await call('POST','WH%20Doc',{code,kind,site,data:JSON.stringify(data)});return true;}catch(e){if(e.status===409)return false;throw e;}};
 const docs=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["code","kind","site","data"]')+'&filters='+enc(JSON.stringify([['kind','in',['hse-stop','hse-inc','hse-close','hse-capa','hse-ptw','hse-ptwe','hse-jsa','hse-jmp','hse-tbt']],...(rig?[['site','=',rig]]:[])]))))
  .map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site}));
 const shape=d=>({...d,closed:docs.find(c=>c.code==='HSX-'+d.code)||null,
  ...(d.kind==='hse-inc'?{serious:serious(d),capa:[...(d.capa?[d.capa]:[]),...docs.filter(c=>c.kind==='hse-capa'&&c.ref===d.code)]}:{})});
 const all=docs.filter(d=>d.kind==='hse-stop'||d.kind==='hse-inc').sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at)).map(shape);
 const alerts=all.filter(d=>d.kind==='hse-inc'&&d.serious&&!d.closed);
 // PTW state is replayed from its add-only events
 const of=k=>docs.filter(d=>d.kind===k).sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at));
 const STEP={submit:'submitted',approve:'approved',activate:'active',close:'closed',cancel:'cancelled'};
 const ptws=of('hse-ptw').map(p=>{const events=docs.filter(d=>d.kind==='hse-ptwe'&&d.ref===p.code).sort((a,b)=>a.seq-b.seq),state=events.length?STEP[events.at(-1).e]:'draft';
  return {...p,events,state,late:!['draft','closed','cancelled'].includes(state)&&Date.parse(p.end)<Date.now()};});
 const done_=code=>docs.find(c=>c.code==='HSX-'+code)||null;
 const jsas=of('hse-jsa').map(x=>({...x,closed:done_(x.code)}));
 const jmps=of('hse-jmp').map(x=>{const closed=done_(x.code);return {...x,closed,late:!closed&&Date.parse(x.eta)<Date.now()};});
 const ptwLate=ptws.filter(p=>p.late),jmpLate=jmps.filter(x=>x.late);
 const photosOf=async codes=>(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["data"]')+'&filters='+enc(JSON.stringify([['kind','=','hse-photo'],['code','in',codes]])))).map(d=>JSON.parse(d.data));
 const slots=ref=>[1,2,3].map(n=>'HSPH-'+ref+'-'+n);
 if(!post){
  if(new URL(request.url).searchParams.get('hse')==='alerts')return rig?reply({error:'not_allowed'},403):reply({alerts,ptwLate,jmpLate},200,head);
   // hes-d: photos of one visible record, and the dated archive
  const qs=new URL(request.url).searchParams;
  if(qs.has('shot')){const x=all.find(d=>d.code===qs.get('shot'));if(!x)return reply({error:'not_allowed'},403);return reply({photos:(await photosOf(slots(x.code))).map(p=>({img:p.img,by:p.by,at:p.recorded_at}))},200,head);}
  if(qs.has('from')||qs.has('to')){
   const from=qs.get('from')||'',to=qs.get('to')||'',iso=v=>/^\d{4}-\d\d-\d\d$/.test(v),lib=v=>new Date(Date.parse(v)+72e5).toISOString().slice(0,10),within=v=>lib(v)>=from&&lib(v)<=to;
   if(!iso(from)||!iso(to)||from>to)return reply({error:'اختر من تاريخ وإلى تاريخ بشكل صحيح'},409);
   const rec=x=>within(x.recorded_at);
   return reply({stops:all.filter(d=>d.kind==='hse-stop'&&rec(d)),incidents:all.filter(d=>d.kind==='hse-inc'&&rec(d)),ptws:ptws.filter(p=>rec(p)||within(p.start)||p.events.some(rec)),jsas:jsas.filter(rec),jmps:jmps.filter(x=>rec(x)||within(x.depart)),tbts:of('hse-tbt').filter(x=>x.date>=from&&x.date<=to)},200,head);
  }
 const cut=kind=>{const x=all.filter(d=>d.kind===kind);return [...x.filter(d=>!d.closed),...x.filter(d=>d.closed).slice(0,40)];};
  return reply({role:id,rig,canAdd:!!rig,canClose:!!rig||office,stops:cut('hse-stop'),incidents:cut('hse-inc'),ptws:[...ptws.filter(p=>!['closed','cancelled'].includes(p.state)),...ptws.filter(p=>['closed','cancelled'].includes(p.state)).slice(0,100)],jsas:jsas.slice(0,60),tbts:of('hse-tbt').slice(0,100),jmps:[...jmps.filter(x=>!x.closed),...jmps.filter(x=>x.closed).slice(0,40)],alerts:rig?[]:alerts},200,head);
 }
 if(boss)return reply({error:'read_only_code'},403);
 const b=await request.json(),now=new Date().toISOString(),done=ok=>reply({ok},200,head),op=clean(b.op,40),by=rig?rig+'-HES':id;
 if(!/^[A-Za-z0-9-]{8,40}$/.test(op))bad('معرف العملية ناقص');
 const t=Date.parse(b.recorded_at);
 if(!(t<=Date.now()+3e5&&t>Date.now()-30*864e5))bad('وقت التسجيل غير مقبول، راجع ساعة الجهاز');
 const stamp={by,recorded_at:new Date(t).toISOString(),synced_at:now};
 const date=v=>/^\d{4}-\d\d-\d\d$/.test(v);
 const capaOf=()=>{const action=clean(b.action_text,200),owner=clean(b.owner,60),due=clean(b.due,10);
  if(!action&&!owner&&!due)return null;if(!action||!owner||!date(due))bad('الإجراء التصحيحي يحتاج: الإجراء والمسؤول وتاريخ الاستحقاق');return {action,owner,due};};
 if(b.photo&&!(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.photo)&&b.photo.length<=220000))bad('الصورة غير صالحة أو كبيرة');
 const savePhoto=async ref=>{if(!b.photo)return;if((await photosOf(slots(ref))).some(p=>p.op===op))return;for(const c of slots(ref))if(await add(c,'hse-photo',rig,{ref,img:b.photo,op,...stamp}))return;bad('الحد 3 صور لكل سجل');};
 if(b.action==='site-hse-stop'||b.action==='site-hse-inc'){
  if(!rig||b.rig!==rig)bad('الإضافة لضابط سلامة الحفارة نفسها فقط');
  const place=clean(b.place,60),desc=clean(b.desc,400);if(!place||!desc)bad('الموقع على الحفارة والوصف إلزاميان');
  if(b.action==='site-hse-stop'){
   const now_=clean(b.fix,300);if(!STOP.includes(b.type)||!now_)bad('النوع والإجراء الفوري إلزاميان');
   const fresh=await add('HSS-'+rig+'-'+op,'hse-stop',rig,{type:b.type,place,desc,fix:now_,...stamp});
   await savePhoto('HSS-'+rig+'-'+op);
   return done(fresh?'سجلت بطاقة التوقف':'مسجلة من قبل');
  }
  if(!CLS[b.cls]||!SEV.includes(b.sev))bad('التصنيف والشدة إلزاميان');
  const capa=capaOf(),fresh=await add('HSI-'+rig+'-'+op,'hse-inc',rig,{cls:b.cls,sev:b.sev,place,desc,rca:clean(b.rca,400),capa,...stamp});
  await savePhoto('HSI-'+rig+'-'+op);
  return done(!fresh?'مسجل من قبل':serious(b)?'سجل الحادث وظهر تنبيه للإدارة. اتصل بالراديو/الهاتف أيضاً':'سجل البلاغ');
 }
 const when=v=>{const n=Date.parse(v);if(!Number.isFinite(n))bad('أدخل التاريخ والوقت');return new Date(n).toISOString();};
 const own=()=>{if(!rig||b.rig!==rig)bad('الإضافة لضابط سلامة الحفارة نفسها فقط');};
 const create=async(prefix,kind,data,ok)=>done(await add(prefix+'-'+rig+'-'+op,kind,rig,{...data,...stamp})?ok:'مسجل من قبل');
 if(b.action==='site-hse-ptw'){
  own();const type=b.type,place=clean(b.place,60),desc=clean(b.desc,400),start=when(b.start),end=when(b.end);
  if(!['cold','hot','confined','height','isolation'].includes(type)||!place||!desc)bad('النوع والموقع والوصف إلزامية');
  if(Date.parse(end)<=Date.parse(start)||Date.parse(end)-Date.parse(start)>7*864e5)bad('النهاية بعد البداية وخلال 7 أيام');
  return create('HSP','hse-ptw',{type,place,desc,loto:clean(b.loto,60),start,end},'حفظت مسودة التصريح');
 }
 if(b.action==='site-hse-jsa'){
  own();const title=clean(b.title,100),steps=(Array.isArray(b.steps)?b.steps:[]).slice(0,20).map(s=>({step:clean(s.step,150),hazard:clean(s.hazard,150),control:clean(s.control,200),risk:s.risk}));
  if(!title||!steps.length||steps.some(s=>!s.step||!s.hazard||!s.control||!['low','medium','high'].includes(s.risk)))bad('العنوان، ولكل خطوة: الخطر والتحكم ومستوى الخطر المتبقي');
  const ptw=clean(b.ptw,120);if(ptw&&!ptws.some(p=>p.code===ptw&&p.rig===rig))bad('التصريح المرتبط غير موجود');
  return create('HSJ','hse-jsa',{title,steps,ptw},'حفظ تحليل المخاطر');
 }
 if(b.action==='site-hse-jmp'){
  own();const route=clean(b.route,200),driver=clean(b.driver,60),vehicle=clean(b.vehicle,40),depart=when(b.depart),eta=when(b.eta);
  if(!route||!driver||!vehicle||Date.parse(eta)<=Date.parse(depart))bad('المسار والسائق والمركبة إلزامية، والوصول بعد المغادرة');
  return create('HSM','hse-jmp',{route,driver,vehicle,depart,eta},'سجلت الرحلة');
 }
 if(b.action==='site-hse-tbt'){
  own();const topic=clean(b.topic,200),n=Number(b.count),on=clean(b.date,10);
  if(!['Toolbox Talk','Fire Drill','H2S Drill','BOP Drill','Evacuation'].includes(b.type)||!date(on)||on>day()||!topic||!(Number.isInteger(n)&&n>=1&&n<=2000))bad('النوع والتاريخ (غير مستقبلي) والموضوع وعدد الحاضرين إلزامية');
  return create('HST','hse-tbt',{type:b.type,date:on,topic,count:n,notes:clean(b.notes,400)},'سجلت المحاضرة / التمرين');
 }
 if(!rig&&!office)bad('الإجراء غير متاح');
 if(b.action==='site-hse-step'){
  const p=ptws.find(p=>p.code===b.ref);if(!p)bad('التصريح غير متاح لك');
  if(p.events.some(e=>e.op===op))return done('مسجلة من قبل');
  const e=b.step,note=clean(b.note,300),open=Date.parse(p.end)>Date.now();
  const may={submit:!!rig&&p.state==='draft'&&open,approve:office&&p.state==='submitted'&&open,activate:p.state==='approved'&&open&&Date.parse(p.start)<=Date.now(),close:p.state==='active',cancel:!['closed','cancelled'].includes(p.state)};
  if(!may[e])bad(e==='activate'&&p.state==='approved'?'خارج وقت التصريح':!open&&(e==='submit'||e==='approve')?'انتهى وقت التصريح':'الخطوة غير متاحة لهذه الحالة أو لصلاحيتك');
  if((e==='close'||e==='cancel')&&!note)bad('اكتب ملاحظة الإغلاق أو الإلغاء');
  let gas=null;
  if(e==='activate'&&['hot','confined'].includes(p.type)){
   // hes-c: limits and the 60 minute window await the owner's confirmation
   const g=b.gas||{},num=(v,max)=>{const s=clean(v,10),n=Number(s);if(!s||!(n>=0&&n<=max))bad('فحص الغاز إلزامي: O2 و LEL و H2S و CO');return n;};
   gas={o2:num(g.o2,100),lel:num(g.lel,100),h2s:num(g.h2s,10000),co:num(g.co,100000),at:when(g.at),tester:clean(g.tester,60)};
   if(!gas.tester)bad('اسم الفاحص إلزامي');
   const age=t-Date.parse(gas.at);if(age<-3e5||age>36e5)bad('وقت فحص الغاز يجب أن يكون خلال آخر 60 دقيقة');
   if(gas.o2<19.5||gas.o2>23.5||gas.lel>=10||gas.h2s>=10||gas.co>=35)bad('قراءات غير آمنة. ممنوع التفعيل (O2 19.5-23.5، LEL أقل من 10، H2S أقل من 10، CO أقل من 35)');
  }
  const seq=p.events.length+1;
  if(!await add('HSEV-'+p.code+'-'+seq,'hse-ptwe',p.rig,{ref:p.code,seq,e,note,op,...(gas?{gas}:{}),...stamp}))bad('تغيرت حالة التصريح، حدث الصفحة');
  return done('تم');
 }
 if(b.action==='site-hse-done'){
  const x=[...jsas,...jmps].find(x=>x.code===b.ref);if(!x)bad('السجل غير متاح لك');
  if(!await add('HSX-'+x.code,'hse-close',x.rig,{ref:x.code,note:clean(b.note,300),...stamp}))return done('مغلق من قبل');
  return done('تم');
 }
 const x=all.find(d=>d.code===b.ref);if(!x)bad('السجل غير متاح لك');
 if(b.action==='site-hse-photo'){own();if(x.closed||!b.photo)bad('اختر صورة لسجل مفتوح');await savePhoto(x.code);return done('حفظت الصورة');}
 if(b.action==='site-hse-capa'&&x.kind==='hse-inc'){
  if(x.closed)bad('السجل مغلق');const capa=capaOf();if(!capa)bad('اكتب الإجراء والمسؤول والتاريخ');
  await add('HSC-'+x.rig+'-'+op,'hse-capa',x.rig,{ref:x.code,...capa,...stamp});return done('أضيف الإجراء التصحيحي');
 }
 if(b.action==='site-hse-close'){
  const note=clean(b.note,300),rca=clean(b.rca,400)||x.rca||'';
  if(!note)bad('اكتب ما تم قبل الإغلاق');
  if(x.kind==='hse-inc'&&x.serious&&!rca)bad('RCA إلزامي قبل إغلاق الحادث');
  if(!await add('HSX-'+x.code,'hse-close',x.rig,{ref:x.code,note,rca,...stamp}))bad('مغلق من قبل');
  return done('تم الإغلاق');
 }
 bad('الإجراء غير متاح');
}

export async function site(request,env,reply,id,head){
 try{
  if(new URL(request.url).searchParams.has('hse'))return await hse(request,env,reply,id,head);
  // 003 sees the safety records only, never POB, stock or forms
  if(id==='003')return request.method==='GET'?reply({role:id,rig:null,hes:false,camp:false,today:day(),pobs:[],items:[],requests:[]},200,head):reply({error:'not_allowed'},403);
  const url=new URL(request.url),post=request.method==='POST';
  const rig=id[0]==='s'?'R'+id.slice(1):id[0]==='b'?'R'+id.slice(1,3):null;
  const hes=id[0]==='b'&&id[3]==='h',camp=id[0]==='b'&&id[3]==='c',store=id[0]==='s',boss=id==='001'||id==='002',wh=id==='013';
  const mode=url.searchParams.has('site')?'site':url.searchParams.has('alerts')?'alerts':'print';
  const allowed=mode==='site'?hes||camp||id==='016'||wh||boss:mode==='alerts'?store||wh||boss||['005','006','016'].includes(id):store||wh||boss;
  if(!allowed||(post&&mode!=='site'))return reply({error:'not_allowed'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const list=(type,fields,filters=[])=>call('GET',enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(filters)));
  const items=await list('WH Item',['item_code','name_ar','name_en','discipline','uom','reorder_point']);
  const item=c=>items.find(i=>i.item_code===c)||{};
  const label=c=>c+' - '+(item(c).name_ar||item(c).name_en||'');
  const docs=await list('WH Doc',['code','kind','site','status','data'],[['kind','in',['pob','batch','count']]]);
  const transfer=n=>call('GET','WH%20Transfer/'+enc(n));
  const transfers=async(filters,max=60)=>Promise.all((await list('WH Transfer',['name'],filters)).slice(-max).map(t=>transfer(t.name)));

  if(mode==='site'){
   const pobs=docs.filter(d=>d.kind==='pob'&&(!rig||d.site===rig)).sort((a,b)=>b.code.slice(-10).localeCompare(a.code.slice(-10))).slice(0,36).map(d=>({rig:d.site,date:d.code.slice(-10),...JSON.parse(d.data)}));
   const open=hes?(await transfers([['rig','=',rig],['state','=','Requested']])).filter(t=>t.lines.length===1&&item(t.lines[0].item).discipline==='PPE'):[];
   if(!post)return reply({role:id,rig,hes,camp,today:day(),pobs,
    items:items.filter(i=>(hes&&i.discipline==='PPE')||(camp&&['CAMP','PPE'].includes(i.discipline))).map(i=>({code:i.item_code,label:label(i.item_code)})),
    requests:open.map(t=>({name:t.name,by:t.requested_by,text:label(t.lines[0].item)+' × '+t.lines[0].qty_requested,reason:t.reason}))},200,head);
   const b=await request.json(),done=ok=>reply({ok},200,head),today=pobs.find(p=>p.date===day());
   if(b.action==='site-pob'&&hes){
    const n=Number(b.count);if(b.count===''||!Number.isInteger(n)||n<0||n>2000)bad('عدد غير صحيح');
    const code='POB-'+rig+'-'+day(),path='WH%20Doc/'+enc(code),by=rig+'-HES',at=stamps(request);
    // re-read right before writing: the log is built on the current record and PUT carries its modified
    const doc=today?await call('GET',path):null,old=doc?JSON.parse(doc.data):null;
    const data=JSON.stringify({count:n,by,...at,log:[...(old?.log||[]),at.recorded_at.slice(11,16)+'Z = '+n],audit:[...(old?.audit||[]),{by,count:n,was:old?old.count:null,...at}]});
    try{if(doc)await call('PUT',path,{data,modified:doc.modified});else await call('POST','WH%20Doc',{code,kind:'pob',site:rig,data});}
    catch(e){if(/^erp (409|417)$/.test(e.message))bad('تغير سجل POB للتو. حدث الصفحة وأعد الإدخال');throw e;}
    return done('سجل POB: '+n);
   }
   if(b.action==='site-request'&&(hes||camp)){
    const c=clean(b.item),qty=Number(b.qty),d=item(c).discipline;
    if(!(hes?d==='PPE':['CAMP','PPE'].includes(d)))bad('الصنف ليس من تخصصك');
    if(!(qty>0&&qty<=1e6)||!clean(b.reason))bad('الكمية والسبب إلزاميان');
    if(!today)bad('سجل HES عدد POB لليوم أولاً');
    await call('POST','WH%20Transfer',{rig,state:'Requested',requested_by:rig+(hes?'-HES':'-CAMP'),reason:(c+' x '+qty+' | POB '+today.count+' | '+clean(b.reason)).slice(0,140),lines:[{item:c,qty_requested:qty}]});
    return done('رفع الطلب');
   }
   if(b.action==='site-approve'&&hes){
    const t=open.find(t=>t.name===b.transfer);if(!t)bad('الطلب غير متاح');
    await call('PUT','WH%20Transfer/'+enc(t.name),{state:b.pass?'Approved':'Rejected',approved_by:rig+'-HES',modified:t.modified});
    return done(b.pass?'اعتمد':'رفض');
   }
   bad('الإجراء غير متاح');
  }

  const moves=await list('WH Stock Move',['name','item','qty','from_location','from_status','to_location','to_status','ref_doc','reverses','reason','actor','bin','creation']);
  const reversed=n=>moves.some(m=>m.reverses===n);

  if(mode==='alerts'){
   const alerts=[],central=!store,prefix=rig||'LAHIB';
   const stockAt=c=>moves.reduce((n,m)=>m.item!==c?n:n+(String(m.to_location).startsWith(prefix+'-')&&m.to_status==='Unrestricted'?m.qty:0)-(String(m.from_location).startsWith(prefix+'-')&&m.from_status==='Unrestricted'?m.qty:0),0);
   const old=d=>String(d).slice(0,10)<day(-90);
   for(const i of items){
    const have=stockAt(i.item_code),mine=moves.filter(m=>m.item===i.item_code&&(String(m.from_location).startsWith(prefix+'-')||String(m.to_location).startsWith(prefix+'-')));
    if(i.reorder_point>0&&have<=i.reorder_point)alerts.push('تحت حد الطلب: '+label(i.item_code)+' = '+have);
    if(have>0&&mine.length&&old(mine[0].creation)&&!mine.some(m=>m.from_location&&String(m.from_location).startsWith(prefix+'-')&&!old(m.creation)))alerts.push('راكد 90 يوم: '+label(i.item_code));
   }
   for(const t of await transfers([['state','=','In Transit'],...(rig?[['rig','=',rig]]:[])]))if(String(t.modified).slice(0,10)<=day(-3))alerts.push('شحنة متأخرة في النقل: '+t.name+' → '+t.rig);
   for(const t of await transfers([['emergency','=',1],...(rig?[['rig','=',rig]]:[])],30)){
    const tags=[...String(t.audit_log||'').matchAll(/#EMG:(\S+)/g)].map(m=>m[1]),at=(tags.find(x=>x.startsWith('open:'))||'').slice(5);
    if(at&&!tags.includes('rej')&&!(tags.includes('sup')&&tags.includes('boss'))&&Date.now()-Date.parse(at)>864e5)alerts.push('طوارئ تجاوزت 24 ساعة: '+t.name+' ('+t.rig+')');
   }
   if(central)for(const d of docs.filter(d=>d.kind==='batch')){const x=JSON.parse(d.data);if(x.exp<=day(30)&&stockAt(d.site)>0)alerts.push((x.exp<day()?'دفعة منتهية: ':'دفعة قرب الانتهاء: ')+label(d.site)+' '+x.batch+' '+x.exp);}
   for(const m of moves.filter(m=>m.ref_doc==='CUSTODY'&&!reversed(m.name)&&(!rig||String(m.from_location).startsWith(rig+'-')))){
    const [,who,due,cal]=String(m.reason).split('|'),at=String(m.from_location).split('-')[0];
    if(due<day())alerts.push('عهدة متأخرة: '+at+' '+label(m.item)+' | '+who);
    if(cal&&cal<=day(30))alerts.push('معايرة '+(cal<day()?'منتهية':'قرب الانتهاء')+': '+at+' '+label(m.item)+' '+cal);
   }
   return reply({alerts},200,head);
  }

  // print: every form returns {title,no,date,meta,columns,rows,signs}
  const own=loc=>!rig||String(loc).startsWith(rig+'-');
  const when=v=>String(v||'').slice(0,16);
  const isIssue=m=>m.from_location&&!m.reverses&&(m.ref_doc==='ISSUE'||(String(m.reason).startsWith('طوارئ |')&&!m.to_location));
  const isReceipt=m=>!m.from_location&&m.to_location&&!m.reverses&&m.ref_doc&&!/^(SCRAP:|CC-|ISSUE|RETURN|CUSTODY)/.test(m.ref_doc)&&!String(m.reason).startsWith('GRN|');
  const lots=moves.filter(m=>(String(m.to_location).endsWith('-SCRAP_TEMP')||(m.to_location==='LAHIB-SCRAP'&&/^(GRN|DMG)\|/.test(m.reason)))&&!String(m.ref_doc).startsWith('SCRAP:')&&own(m.to_location)&&(!store||['CAMP','PPE'].includes(item(m.item).discipline))).map(r=>{
   const steps=moves.filter(m=>m.ref_doc==='SCRAP:'+r.name).sort((a,b)=>String(a.creation).localeCompare(String(b.creation)));
   const v=steps.filter(m=>['A','B','C','W','undo'].includes(String(m.reason).split('|')[0])).at(-1);
   const verdict=v?String(v.reason).split('|')[0]:String(r.reason).startsWith('GRN|')?'W':'';
   return {r,steps,verdict,by:v?.actor,note:v?String(v.reason).split('|')[1]:r.reason};
  });
  const want=url.searchParams.get('key')||'',[type,...rest]=want.split(':'),ref=rest.join(':');
  const moved=rows=>rows.map((m,i)=>[i+1,label(m.item),m.qty,item(m.item).uom||'']);
  const lotForm=(l,title,signs)=>({title,no:l.r.name,date:when(l.r.creation),meta:[['الموقع',l.r.to_location],['القرار',l.verdict],['صاحب القرار',l.by||''],['السبب',l.note||''],...(l.r.ref_doc?[['المرجع',l.r.ref_doc]]:[])],columns:['#','الصنف','الكمية','الوحدة'],rows:moved([l.r]),signs});
  const all=await transfers(rig?[['rig','=',rig]]:[]);
  const counts=docs.filter(d=>d.kind==='count'&&(!rig||d.site.startsWith(rig+'-')));
  const grn=[...new Set(moves.filter(m=>isReceipt(m)&&own(m.to_location)).map(m=>m.ref_doc))].slice(-60);
  if(!want){
   const keys=[
    ...moves.filter(m=>isIssue(m)&&own(m.from_location)).slice(-60).map(m=>['issue:'+m.name,'إذن صرف | '+label(m.item)+' × '+m.qty+' | '+when(m.creation)]),
    ...all.flatMap(t=>[['sto:'+t.name,'إذن تحويل STO | '+t.name+' → '+t.rig],...(['In Transit','Received','Disputed','Closed'].includes(t.state)?[['way:'+t.name,'بوليصة 014 | '+t.name+' → '+t.rig]]:[])]),
    ...grn.map(r=>['grn:'+r,'GRN | '+r]),
    ...counts.filter(d=>d.status!=='open').map(d=>['count:'+d.code,'محضر جرد | '+d.code]),
    ...lots.filter(l=>l.verdict==='W').map(l=>['rtv:'+l.r.name,'مطالبة ضمان RTV | '+label(l.r.item)]),
    ...lots.filter(l=>['A','B','C'].includes(l.verdict)).map(l=>['scrap:'+l.r.name,'محضر رابش '+l.verdict+' | '+label(l.r.item)])];
   return reply({keys:keys.reverse()},200,head);
  }
  let doc;
  if(type==='issue'){const m=moves.find(m=>m.name===ref&&isIssue(m)&&own(m.from_location));if(m)doc={title:'إذن صرف مخزني',no:m.name,date:when(m.creation),meta:[['من',m.from_location],['البيان',m.reason||''],['أمين المخزن',m.actor],...(reversed(m.name)?[['تنبيه','عليه قيد إرجاع']]:[])],columns:['#','الصنف','الكمية','الوحدة'],rows:moved([m]),signs:['أمين المخزن','المستلم','المشرف']};}
  if(type==='sto'||type==='way'){const t=all.find(t=>t.name===ref);if(t)doc={title:type==='sto'?'إذن تحويل مخزني STO':'بوليصة شحن 014',no:t.name,date:when(t.creation),meta:[['إلى',t.rig],['الحالة',t.state],['طالب',t.requested_by||''],['المعتمد',t.approved_by||''],['المرسل',t.sent_by||''],['البيان',t.reason||''],['دفعة / SN',t.lines.map(l=>l.note).filter(Boolean).join('، ')]],columns:['#','الصنف','المطلوب','المشحون','المستلم سليم','تالف'],rows:t.lines.map((l,i)=>[i+1,label(l.item),l.qty_requested,l.qty_sent||'',l.qty_received||'',l.qty_damaged||'']),signs:type==='sto'?['المخزن المرسل','المعتمد','المخزن المستلم']:['المرسل','سائق 014 / رقم الشاحنة','المستلم']};}
  if(type==='grn'&&grn.includes(ref)){const rows=moves.filter(m=>isReceipt(m)&&m.ref_doc===ref&&own(m.to_location));doc={title:'محضر استلام GRN',no:ref,date:when(rows[0].creation),meta:[['المرجع',ref],['المستلم',rows[0].actor]],columns:['#','الصنف','الكمية','الوحدة','الموقع','تاريخ','ملاحظة'],rows:rows.map((m,i)=>[i+1,label(m.item),m.qty,item(m.item).uom||'',m.to_location+' '+(m.bin||''),when(m.creation),(m.to_status==='Quality Inspection'?'QI ':'')+(reversed(m.name)?'معكوس':'')]),signs:['أمين المخزن','المورد / الناقل','الفحص الفني']};}
  if(type==='count'){const d=counts.find(d=>d.code===ref);if(d){const x=JSON.parse(d.data);doc={title:'محضر جرد وتسوية',no:d.code,date:when(new Date(Number(d.code.split('-').at(-1))).toISOString()),meta:[['الموقع',d.site],['الحالة',d.status],['العداد',x.counted||x.by],['الاعتماد',(x.approvals||[]).join(' + ')]],columns:['#','الصنف','دفتري','فعلي','الفرق'],rows:(x.lines||[]).map((l,i)=>[i+1,label(l.item),l.book,l.actual,l.diff]),signs:['القائم بالعد','002','001']};}}
  if(type==='rtv'){const l=lots.find(l=>l.r.name===ref&&l.verdict==='W');if(l)doc=lotForm(l,'مطالبة ضمان ومرتجع مورد RTV',['أمين المخزن 013','015','المورد']);}
  if(type==='scrap'){const l=lots.find(l=>l.r.name===ref&&['A','B','C'].includes(l.verdict));if(l)doc=lotForm(l,'محضر رابش '+l.verdict,['013','الفني 005/006/016',l.verdict==='C'?'002 و001':'الإدارة']);}
  if(!doc)bad('المستند غير موجود');
  return reply({doc},200,head);
 }catch(e){return e.user?reply({error:e.message},409):reply({error:'erp_unavailable'},503);}
}
