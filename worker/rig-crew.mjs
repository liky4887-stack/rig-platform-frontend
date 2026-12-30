import {stamps} from './rig-time.mjs';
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
  // camp calls also carry drl=1 so the router skips the op guard: they keep their own idempotency
  if(new URL(request.url).searchParams.has('camp'))return camp(request,env,reply,id,head);
  if(new URL(request.url).searchParams.has('drl'))return drl(request,env,reply,id,head);
  if(['001','002','003','016'].includes(id)&&new URL(request.url).searchParams.get('crew')==='probe')return reply({ok:true},200,head);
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
  const maySend=who==='CAMP'?i=>i.discipline==='CAMP'||i.discipline==='PPE':null;
  const entries=docs.filter(d=>d.kind==='crew').map(d=>({code:d.code,rig:d.site,status:d.status,...JSON.parse(d.data)})).filter(e=>office||lead||e.by===who||e.to.includes(who)).sort((a,b)=>b.at.localeCompare(a.at));
  const mayClose=e=>e.status==='open'&&(lead||(office?e.by===office||e.to.includes(office):e.by===who||e.to.includes(who)));
  if(!post){
   const data={role:id,who:who||office,rig,entries:entries.slice(0,60).map(e=>({...e,start:e.type==='campfault'&&e.status==='open'&&!e.progress&&e.to.includes(who||office),close:mayClose(e),refer:!!who&&mayClose(e)&&SEND[who].length>0})),types:who?TYPES[who]:{},send:who?SEND[who]:[],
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
  if(['crew-note','crew-refer','crew-close','crew-start'].includes(b.action)){
   const e=entries.find(e=>e.code===b.code);if(!e||!mayClose(e))bad('السجل غير متاح لك');
   if(!text)bad('اكتب الملاحظة');
   if(b.action==='crew-start'&&!(e.type==='campfault'&&e.status==='open'&&e.to.includes(who||office)))bad('بدء التنفيذ للجهة الموجه لها البلاغ فقط');
   const d=await call('GET','WH%20Doc/'+enc(e.code)),x=JSON.parse(d.data);
   if(b.action==='crew-refer'){if(!who||!SEND[who].includes(b.target))bad('جهة غير مسموحة');if(!x.to.includes(b.target))x.to.push(b.target);}
   if(b.action==='crew-start')x.progress=true;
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

// Camp daily meals / occupancy and camp fault reports. Daily records are add-only: a correction is a void plus a new record.
const MEALS=['breakfast','lunch','dinner','night','residents'];
const CATS={ac:'تكييف',power:'كهرباء',water:'مياه',plumbing:'سباكة',kitchen:'مطبخ'};
const HYG={storage:'التخزين',cooling:'التبريد',expiry:'تواريخ الصلاحية',kitchen:'نظافة المطبخ والمطعم',water:'المياه'};
const RESULT={pass:'مقبول',notes:'ملاحظات',fail:'مرفوض'};
async function camp(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  const rig=id[0]==='b'&&id[3]==='c'?'R'+id.slice(1,3):null,viewer=['001','002','003','016'].includes(id);
  if(!rig&&!viewer)return reply({error:'not_allowed'},403);
  if(post&&!rig)return reply({error:'read_only_code'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok){const e=Error('erp '+r.status);e.status=r.status;throw e;}
   return (await r.json()).data;
  };
  const add=async(code,kind,data,status)=>{try{await call('POST','WH%20Doc',{code,kind,site:rig,...(status?{status}:{}),data:JSON.stringify(data)});return true;}catch(e){if(e.status===409)return false;throw e;}};
  const docs=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["code","kind","site","status","data"]')+'&filters='+enc(JSON.stringify([['kind','in',['camp-day','camp-void','crew','camp-hyg','camp-beds','pob']],...(rig?[['site','=',rig]]:[])]))))
   .map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site,status:d.status}));
  const days=docs.filter(d=>d.kind==='camp-day').map(d=>({...d,voided:docs.find(v=>v.code==='CMV-'+d.code)||null})).sort((a,b)=>b.date.localeCompare(a.date)||b.recorded_at.localeCompare(a.recorded_at));
  const today=new Date(Date.now()+72e5).toISOString().slice(0,10);
  const hyg=docs.filter(d=>d.kind==='camp-hyg').sort((a,b)=>b.date.localeCompare(a.date)||b.recorded_at.localeCompare(a.recorded_at));
  const beds=docs.filter(d=>d.kind==='camp-beds').sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at));
  if(!post){
   // latest record of each rig wins; older ones stay as the history
   const latest=rows=>[...new Map([...rows].reverse().map(x=>[x.rig,x])).values()].sort((a,b)=>a.rig.localeCompare(b.rig));
   const office=id==='003';
   const occupancy=office?[]:latest(beds).map(x=>{const p=docs.find(d=>d.code==='POB-'+x.rig+'-'+today),pob=p?p.count:null;
    return {rig:x.rig,date:x.date,beds:x.beds,occupied:x.occupied,maint:x.maint,cleaning:x.cleaning,note:x.note,by:x.by,pob,short:pob!==null&&pob>x.beds?pob-x.beds:0};});
   const alerts=[...latest(hyg).filter(x=>x.result==='fail').map(x=>x.rig+' | نظافة المطبخ مرفوضة ('+x.date+')'+(x.note?' | '+x.note:'')),
    ...occupancy.filter(x=>x.short).map(x=>x.rig+' | عجز أسرّة '+x.short+' (POB اليوم '+x.pob+'، المتاح '+x.beds+')')];
   return reply({role:id,rig,today,days:office?[]:days.slice(0,rig?60:300),
    faults:rig||office?[]:docs.filter(d=>d.kind==='crew'&&d.type==='campfault').sort((a,b)=>(a.status==='closed')-(b.status==='closed')||b.at.localeCompare(a.at)).slice(0,100),
    checks:HYG,results:RESULT,hyg:hyg.slice(0,rig?60:300),occupancy,alerts},200,head);
  }
  const b=await request.json(),done=ok=>reply({ok},200,head),op=clean(b.op,40),by=rig+'-CAMP';
  if(!/^[A-Za-z0-9-]{8,40}$/.test(op))bad('معرف العملية ناقص');
  if(b.rig!==rig)bad('هذا السجل لحفارة أخرى');
  const stamp={by,op,...stamps(request)};
  if(b.action==='camp-day'){
   if(days.some(d=>d.op===op))return done('مسجل من قبل');
   const date=clean(b.date,10),t=Date.parse(date+'T00:00:00Z');
   if(!/^\d{4}-\d\d-\d\d$/.test(date)||!(t<=Date.parse(today)&&t>=Date.parse(today)-30*864e5))bad('التاريخ: اليوم أو خلال 30 يوماً مضت');
   const n={};for(const k of MEALS){n[k]=Number(b[k]);if(b[k]===''||b[k]===undefined||!Number.isInteger(n[k])||n[k]<0||n[k]>5000)bad('أكمل كل الأعداد (أرقام صحيحة، 0 لو لا يوجد)');}
   const same=days.filter(d=>d.date===date);
   if(same.some(d=>!d.voided))bad('يوجد سجل ليوم '+date+'. اعكسه أولاً ثم أدخل الصحيح');
   // numbered code: two entries for the same day cannot both be created
   if(!await add('CMD-'+rig+'-'+date+'-'+(same.length+1),'camp-day',{date,...n,note:clean(b.note,200),...stamp}))bad('تغير السجل، حدث الصفحة');
   return done('سجل يوم '+date);
  }
  if(b.action==='camp-hyg'){
   if(hyg.some(d=>d.op===op))return done('مسجل من قبل');
   const date=clean(b.date,10),t=Date.parse(date+'T00:00:00Z'),note=clean(b.note,300);
   if(!/^\d{4}-\d\d-\d\d$/.test(date)||!(t<=Date.parse(today)&&t>=Date.parse(today)-30*864e5))bad('التاريخ: اليوم أو خلال 30 يوماً مضت');
   const items={};for(const k of Object.keys(HYG)){if(!['ok','bad'].includes(b.items?.[k]))bad('أكمل كل بنود الفحص');items[k]=b.items[k];}
   if(!Object.hasOwn(RESULT,b.result))bad('اختر النتيجة');
   if(b.result==='pass'&&Object.values(items).includes('bad'))bad('يوجد بند غير سليم، النتيجة لا تكون مقبول');
   if(b.result!=='pass'&&!note)bad('اكتب الملاحظات');
   return done(await add('CMH-'+rig+'-'+op,'camp-hyg',{date,items,result:b.result,note,...stamp})?'سجل فحص '+date:'مسجل من قبل');
  }
  if(b.action==='camp-beds'){
   if(beds.some(d=>d.op===op))return done('مسجل من قبل');
   const n={};for(const [k,max] of [['beds',5000],['occupied',5000],['maint',500],['cleaning',500]]){n[k]=Number(b[k]);if(b[k]===''||b[k]===undefined||!Number.isInteger(n[k])||n[k]<0||n[k]>max)bad('أكمل كل الأعداد (أرقام صحيحة، 0 لو لا يوجد)');}
   if(n.occupied>n.beds)bad('الأسرّة المشغولة أكثر من المتاحة');
   const date=new Date(Date.parse(stamp.recorded_at)+72e5).toISOString().slice(0,10);
   return done(await add('CMB-'+rig+'-'+op,'camp-beds',{date,...n,note:clean(b.note,200),...stamp})?'سجل الإشغال':'مسجل من قبل');
  }
  if(b.action==='camp-void'){
   const x=days.find(d=>d.code===b.ref),why=clean(b.why,200);
   if(!x)bad('السجل غير متاح لك');if(!why)bad('اكتب سبب العكس');
   if(x.voided||!await add('CMV-'+x.code,'camp-void',{ref:x.code,why,...stamp}))bad('معكوس من قبل');
   return done('عكس السجل، أدخل الصحيح');
  }
  if(b.action==='camp-fault'){
   const place=clean(b.place,60),desc=clean(b.text,300);
   if(!CATS[b.cat]||!['MECH','ELEC'].includes(b.route)||!['normal','urgent'].includes(b.severity)||!place||!desc)bad('أكمل نوع العطل والتوجيه والشدة والمكان والوصف');
   const fresh=await add('CRW-'+rig+'-F'+op,'crew',{type:'campfault',by:'CAMP',to:[b.route],equipment:place,text:(b.severity==='urgent'?'🚨 عاجل | ':'')+CATS[b.cat]+' | '+desc,cat:b.cat,severity:b.severity,value:'',at:stamp.recorded_at,log:[],op,recorded_at:stamp.recorded_at,synced_at:stamp.synced_at},'open');
   return done(fresh?'وصل البلاغ إلى '+b.route:'مسجل من قبل');
  }
  bad('الإجراء غير متاح');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}

// DDR, drilling summary and timesheet. Add-only: corrections are a void plus a new record.
async function drl(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  const who=id[0]==='b'?{d:'DRL',t:'TP',n:'NTP'}[id[3]]:null,rig=who?'R'+id.slice(1,3):null,lead=who==='TP'||who==='NTP',boss=id==='001'||id==='002',fleet=id==='014';
  if(!who&&!boss&&!fleet)return reply({error:'not_allowed'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||'https://erpnext-mig-qqc.jh.frappe.cloud')+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok){const e=Error('erp '+r.status);e.status=r.status;throw e;}
   return (await r.json()).data;
  };
  const add=async(code,kind,site,data)=>{try{await call('POST','WH%20Doc',{code,kind,site,data:JSON.stringify(data)});return true;}catch(e){if(e.status===409)return false;throw e;}};
  const docs=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["code","kind","site","data"]')+'&filters='+enc(JSON.stringify([['kind','in',['drl-ddr','drl-ts','drl-act','drl-rel','drl-mill','drl-move','drl-stage','drl-bha','drl-csg','pob']],...(rig?[['site','=',rig]]:[])]))))
   .map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site}));
  const acts=ref=>docs.filter(d=>d.kind==='drl-act'&&d.ref===ref).sort((a,b)=>a.seq-b.seq);
  const state=d=>({approve:'approved',return:'returned',void:'void'})[acts(d.code).at(-1)?.act]||'draft';
  const shape=d=>({...d,state:state(d),acts:acts(d.code)});
  // the newest revision of a rig, date and shift replaces older ones that were never approved
  const slot=d=>d.rig+'|'+d.date+'|'+d.shift;
  const all=docs.filter(d=>d.kind==='drl-ddr').sort((a,b)=>b.synced_at.localeCompare(a.synced_at)).map(shape);
  const ddrs=all.filter((d,i)=>d.state!=='draft'||all.findIndex(o=>slot(o)===slot(d))===i).sort((a,b)=>(b.date+b.shift).localeCompare(a.date+a.shift));
  const ts=docs.filter(d=>d.kind==='drl-ts').map(shape).sort((a,b)=>b.date.localeCompare(a.date));
  const live=ts.filter(t=>t.state!=='void');
  const pobOf=(r,date)=>{const p=docs.find(d=>d.code==='POB-'+r+'-'+date);return p?p.count:null;};
  const of=k=>docs.filter(d=>d.kind===k).sort((a,b)=>b.synced_at.localeCompare(a.synced_at));
  const rels=of('drl-rel').map(shape),mills=of('drl-mill').map(shape);
  const bhas=of('drl-bha').map(shape),csgs=of('drl-csg').map(shape);
  const STAGES=['rigdown','move','rigup'];
  const moves=of('drl-move').map(m=>{
   const events=docs.filter(d=>d.kind==='drl-stage'&&d.ref===m.code).sort((a,b)=>a.seq-b.seq),stages={};
   for(const s of STAGES){const e=events.filter(e=>e.stage===s).at(-1);stages[s]={status:e?e.status:'pending',at:e?e.recorded_at:null,by:e?e.by:''};}
   const cancelled=events.find(e=>e.stage==='cancel'),state=cancelled?'cancelled':STAGES.every(s=>stages[s].status==='done')?'completed':'active';
   return {...m,events,stages,state,late:state==='active'&&m.target<new Date(Date.now()+72e5).toISOString().slice(0,10)};
  });
  if(fleet)return post?reply({error:'read_only_code'},403):reply({role:id,who:'014',rig:null,lead:false,ddrs:[],summary:[],timesheet:[],releases:[],mills:[],moves},200,head);
  if(!post){
   // drl-c: dated archive (own rig; 001/002 see approved DDR only, as on the screen)
   const qs=new URL(request.url).searchParams;
   if(qs.has('from')||qs.has('to')){
    const from=qs.get('from')||'',to=qs.get('to')||'',iso=v=>/^\d{4}-\d\d-\d\d$/.test(v),within=v=>v>=from&&v<=to,lib=v=>new Date(Date.parse(v)+72e5).toISOString().slice(0,10);
    if(!iso(from)||!iso(to)||from>to)return reply({error:'اختر من تاريخ وإلى تاريخ بشكل صحيح'},409);
    return reply({ddr:(boss?ddrs.filter(d=>d.state==='approved'):ddrs).filter(d=>within(d.date)),release:rels.filter(r=>within(lib(r.released))),mill:mills.filter(m=>within(m.date)),move:moves.filter(m=>(m.start<=to&&m.target>=from)||m.events.some(e=>within(lib(e.recorded_at)))),bha:bhas.filter(x=>within(x.date)),casing:csgs.filter(x=>within(x.date))},200,head);
   }
   const sum={};
   for(const d of ddrs.filter(d=>d.state==='approved')){
    const k=d.rig+'|'+d.well+'|'+d.unit,s=sum[k]||(sum[k]={rig:d.rig,well:d.well,unit:d.unit,progress:0,npt:0,rigdown:0,depth:0,last:'',dates:[]});
    s.progress+=d.to-d.from;s.npt+=d.hours.npt;s.rigdown+=d.hours.rigdown;
    const when=d.date+(d.shift==='night'?'2':'1');if(when>s.last){s.last=when;s.depth=d.to;}
    if(!s.dates.includes(d.date))s.dates.push(d.date);
   }
   const summary=Object.values(sum).map(({dates,last,...s})=>({...s,progress:Math.round(s.progress*100)/100,days:dates.length,date:last.slice(0,10)}));
   const rows=(boss?ts.filter(t=>t.state==='approved'):ts).slice(0,boss?2000:300).map(t=>({...t,pob:pobOf(t.rig,t.date)}));
   return reply({role:id,who:who||'MGMT',rig,lead,ddrs:(boss?ddrs.filter(d=>d.state==='approved'):ddrs).slice(0,60),summary,timesheet:rows,releases:rels.slice(0,60),mills:mills.slice(0,100),moves:moves.slice(0,60),bha:bhas.slice(0,60),casing:csgs.slice(0,60)},200,head);
  }
  if(boss)return reply({error:'read_only_code'},403);
  const b=await request.json(),done=ok=>reply({ok},200,head),op=clean(b.op,40),by=rig+'-'+who;
  if(!/^[A-Za-z0-9-]{8,40}$/.test(op))bad('معرف العملية ناقص');
  if(b.rig!==rig)bad('هذا السجل لحفارة أخرى');
  const stamp={by,op,...stamps(request)},num=v=>v===''||v===undefined?NaN:Number(v),day=clean(b.date,10);
  const goodDay=()=>{if(!/^\d{4}-\d\d-\d\d$/.test(day)||day>new Date(Date.now()+72e5).toISOString().slice(0,10))bad('تاريخ غير صحيح');};
  if(docs.some(d=>d.op===op))return done('مسجلة من قبل');
  if(b.action==='drl-ddr'){
   if(who!=='DRL')bad('المسودة يكتبها DRL');goodDay();
   const well=clean(b.well,40).toUpperCase(),from=num(b.from),to=num(b.to),status=clean(b.status,200);
   const hours=Object.fromEntries(['drilling','tripping','rigdown','npt'].map(k=>[k,num(b.hours?.[k])]));
   if(!['day','night'].includes(b.shift)||!['m','ft'].includes(b.unit)||!well||!status)bad('الوردية والوحدة والبئر والحالة إلزامية');
   if(!(from>=0&&to>=from&&to<=1e5))bad('العمق النهائي لا يقل عن البدائي');
   if(Object.values(hours).some(h=>!(h>=0))||Object.values(hours).reduce((a,h)=>a+h,0)>12)bad('الساعات إلزامية ومجموعها لا يتجاوز 12 للوردية');
   const data={date:day,shift:b.shift,unit:b.unit,well,from,to,status,hours,mw:clean(b.mw,20),vis:clean(b.vis,20),notes:clean(b.notes,500),...stamp};
   if(all.some(d=>slot(d)===slot({...data,rig})&&d.state==='approved'))bad('تقرير هذه الوردية معتمد. اطلب من TP/NTP إلغاءه أولاً');
   await add('DDR-'+rig+'-'+op,'drl-ddr',rig,data);return done('حفظت المسودة، تنتظر TP/NTP');
  }
  if(b.action==='drl-ts'){
   goodDay();const name=clean(b.name,50).replace(/\s+/g,' '),job=clean(b.job,40),base=num(b.base),extra=num(b.extra||0);
   if(!name||!['day','night'].includes(b.shift))bad('الاسم والوردية إلزامية');
   if(!(base>0&&base<=12&&extra>=0&&base+extra<=24))bad('الأساسي من 1 إلى 12، والمجموع لا يتجاوز 24');
   const same=ts.filter(t=>t.date===day&&t.name===name);
   if(same.some(t=>t.state!=='void'))bad('مسجل لهذا اليوم من قبل');
   const pob=pobOf(rig,day);if(pob!==null&&live.filter(t=>t.date===day).length>=pob)bad('عدد المسجلين وصل POB اليوم ('+pob+')');
   if(!await add('TS-'+rig+'-'+day+'-'+name+'-'+same.length,'drl-ts',rig,{date:day,shift:b.shift,name,job,base,extra,...stamp}))bad('مسجل لهذا اليوم من قبل');
   return done(pob===null?'سجلت الساعات (لا يوجد POB لهذا اليوم بعد)':'سجلت الساعات');
  }
  if(b.action==='drl-rel'){
   if(!lead)bad('الإقرار يرفعه TP / NTP');
   const well=clean(b.well,40).toUpperCase(),at=Date.parse(b.released),summary=clean(b.summary,400);
   if(!well||!['completed','pa','suspended','next'].includes(b.final)||!summary)bad('البئر والحالة النهائية والملخص إلزامية');
   if(!(at<=Date.now()+3e5))bad('وقت التحرير غير صحيح');
   if(rels.some(r=>r.well===well&&r.state==='approved'))bad('لهذا البئر إقرار معتمد. ألغه أولاً');
   await add('REL-'+rig+'-'+op,'drl-rel',rig,{well,released:new Date(at).toISOString(),final:b.final,summary,notes:clean(b.notes,500),date:day,...stamp});return done('رفع الإقرار، ينتظر الاعتماد');
  }
  if(b.action==='drl-mill'){
   if(who!=='DRL')bad('المسودة يكتبها DRL');
   const well=clean(b.well,40).toUpperCase(),heat=clean(b.heat,40),size=clean(b.size,30),grade=clean(b.grade,30),qty=num(b.qty),length=num(b.length);
   if(!well||!heat||!['casing','tubing','drillpipe','other'].includes(b.pipe)||!size||!grade)bad('البئر و Heat No والنوع والمقاس والدرجة إلزامية');
   if(!(qty>0&&Number.isInteger(qty)&&qty<=1e5)||!(length>0&&length<=1e6))bad('العدد والطول الإجمالي غير صحيح');
   await add('MIL-'+rig+'-'+op,'drl-mill',rig,{well,heat,pipe:b.pipe,size,grade,weight:clean(b.weight,30),qty,length,unit:b.unit==='ft'?'ft':'m',inspection:clean(b.inspection,500),date:day,...stamp});return done('حفظت المسودة، تنتظر TP/NTP');
  }
  if(b.action==='drl-bha'){
   if(who!=='DRL')bad('المسودة يكتبها DRL');goodDay();
   const well=clean(b.well,40).toUpperCase(),bit=clean(b.bit,40),type=clean(b.type,60),size=clean(b.size,20),dull=clean(b.dull,80),din=num(b.din),dout=num(b.dout),hrs=num(b.hrs);
   if(!well||!bit||!type||!size||!dull||!['m','ft'].includes(b.unit))bad('البئر ورقم البِت والنوع والمقاس وحالة البلى إلزامية');
   if(!(din>=0&&dout>=din&&dout<=1e5&&hrs>0&&hrs<=1000))bad('أعماق الدخول والخروج والساعات غير صحيحة');
   await add('BHA-'+rig+'-'+op,'drl-bha',rig,{date:day,well,bit,type,size,bha:clean(b.bha,400),unit:b.unit,din,dout,hrs,rop:Math.round((dout-din)/hrs*100)/100,dull,...stamp});return done('حفظت المسودة، تنتظر TP/NTP');
  }
  if(b.action==='drl-csg'){
   if(!lead)bad('سجل التغليف يرفعه TP / NTP');goodDay();
   const well=clean(b.well,40).toUpperCase(),size=clean(b.size,20),weight=clean(b.weight,30),depth=num(b.depth),volume=num(b.volume),density=num(b.density),pressure=num(b.pressure);
   if(!well||!size||!weight||!['m','ft'].includes(b.unit)||!['pass','fail'].includes(b.result))bad('البئر والقطر والوزن ونتيجة الاختبار إلزامية');
   if(!(depth>0&&depth<=1e5&&volume>0&&volume<=1e5&&density>0&&density<=30&&pressure>0&&pressure<=30000))bad('العمق وحجم وكثافة الأسمنت (ppg) وضغط الاختبار (psi) غير صحيحة');
   await add('CSG-'+rig+'-'+op,'drl-csg',rig,{date:day,well,size,weight,unit:b.unit,depth,volume,density,pressure,result:b.result,notes:clean(b.notes,500),...stamp});return done('حفظ سجل التغليف، ينتظر الاعتماد');
  }
  const isDate=v=>/^\d{4}-\d\d-\d\d$/.test(v);
  if(b.action==='drl-move'){
   if(!lead)bad('خطة النقل لـ TP / NTP');
   const from=clean(b.from,80),to=clean(b.to,80),start=clean(b.start,10),target=clean(b.target,10);
   if(!from||!to||!isDate(start)||!isDate(target)||target<start)bad('من وإلى والتاريخان إلزامية، والهدف بعد البدء');
   if(moves.some(m=>m.state==='active'))bad('توجد خطة نقل نشطة لهذه الحفارة');
   await add('MOV-'+rig+'-'+op,'drl-move',rig,{from,to,start,target,note:clean(b.note,300),date:day,...stamp});return done('سجلت خطة النقل');
  }
  if(b.action==='drl-stage'){
   if(!lead)bad('تحديث المراحل لـ TP / NTP');
   const m=moves.find(m=>m.code===b.ref),stage=b.stage,status=b.status,note=clean(b.note,300);
   if(!m||m.state==='cancelled')bad('الخطة غير متاحة');
   const i=STAGES.indexOf(stage),rank={pending:0,active:1,done:2};
   if(stage==='cancel'){if(!note||m.state!=='active')bad('الإلغاء لخطة نشطة ومع سبب');}
   else{
    if(i<0||!(status in rank)||m.stages[stage].status===status)bad('اختر مرحلة وحالة جديدة');
    if(rank[status]>0&&i>0&&m.stages[STAGES[i-1]].status!=='done')bad('أكمل المرحلة السابقة أولاً');
    if(rank[status]<rank[m.stages[stage].status]){if(!note)bad('التراجع يحتاج سبب');if(STAGES.slice(i+1).some(s=>m.stages[s].status!=='pending'))bad('أرجع المرحلة اللاحقة أولاً');}
   }
   const seq=m.events.length+1;
   if(!await add('DRS-'+m.code+'-'+seq,'drl-stage',rig,{ref:m.code,seq,stage,status:stage==='cancel'?'cancelled':status,note,...stamp}))bad('تغيرت الخطة للتو، حدث الصفحة');
   return done('تم التحديث');
  }
  if(b.action==='drl-act'){
   if(!lead)bad('الاعتماد لـ TP / NTP');
   const d=[...ddrs,...ts,...rels,...mills,...bhas,...csgs].find(d=>d.code===b.ref),act=b.act,note=clean(b.note,300);
   if(!d)bad('السجل غير متاح لك');
   const now_=state(d),may={approve:now_==='draft',return:now_==='draft'&&d.kind!=='drl-ts',void:now_==='approved'||(d.kind==='drl-ts'&&now_==='draft')};
   if(!may[act])bad('الإجراء غير متاح لهذه الحالة');
   if(act==='approve'&&d.kind==='drl-rel'&&rels.some(r=>r.well===d.well&&r.state==='approved'))bad('لهذا البئر إقرار معتمد');
   if(act!=='approve'&&!note)bad('السبب إلزامي');
   const seq=d.acts.length+1;
   if(!await add('DRA-'+d.code+'-'+seq,'drl-act',rig,{ref:d.code,seq,act,note,...stamp}))bad('تغير السجل للتو، حدث الصفحة');
   return done({approve:'اعتمد',return:'أعيد إلى DRL',void:'سجل الإلغاء'}[act]);
  }
  bad('الإجراء غير متاح');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_retry':'erp_unavailable'},503);}
}
