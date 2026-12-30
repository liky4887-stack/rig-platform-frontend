// Central boards: fleet (014), camp (016), admin (001, 002).
import {stamps} from './rig-time.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const VTYPE={truck:'شاحنة',pickup:'بيك أب',crane:'رافعة',tanker:'ناقلة'},VSTAT={active:'نشطة',service:'صيانة',stopped:'متوقفة'};
const iso=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&new Date(v+'T00:00:00Z').toJSON()?.slice(0,10)===v;
// Licence, insurance and service: expired, or due within 14 days (500 km for odometer-based service).
const LTYPE={fuel:'وقود',preventive:'صيانة وقائية',repair:'إصلاح'},TSTAT={scheduled:'مجدولة',enroute:'في الطريق',completed:'مكتملة',cancelled:'ملغاة'};
const stamp16=v=>/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v)&&iso(v.slice(0,10))&&v.slice(11)<'24:00'&&v.slice(14)<'60';
const PRE={tires:'الإطارات',brakes:'الفرامل',lights:'الأنوار',extinguisher:'طفاية الحريق',firstaid:'الإسعافات',horn:'الفلاشة / المنبه'},CRIT=['tires','brakes','extinguisher'];
const MSTAT={active:'نشطة',completed:'مكتملة',cancelled:'ملغاة'};
export function driverAlerts(list,today){
 const limit=new Date(Date.parse(today)+14*864e5).toISOString().slice(0,10),out=[];
 for(const v of list)if(v.status!=='stopped')for(const [k,name] of [['licExp','رخصة القيادة'],['ddcExp','DDC'],['medExp','الفحص الطبي']])if(v[k]<=limit)out.push({late:v[k]<today,text:'السائق '+v.name+' | '+name+(v[k]<today?' منتهية منذ ':' تنتهي ')+v[k]});
 return out;
}
// L/100km of each fill = litres / distance since the previous fill (assumes full tank). Alert: latest > 150% of earlier average, 3+ readings.
export function fuelUse(logs){
 const by={},out={};
 for(const x of logs){const m=(by[x.plate]??=new Map());m.set(x.km,(m.get(x.km)||0)+x.litres);}
 for(const [plate,m] of Object.entries(by)){
  const p=[...m].sort((a,b)=>a[0]-b[0]),rates=p.slice(1).map(([km,l],i)=>l/(km-p[i][0])*100);
  if(!rates.length)continue;
  const prev=rates.slice(0,-1),avg=prev.reduce((n,v)=>n+v,0)/prev.length,last=rates.at(-1),r=v=>Math.round(v*10)/10;
  out[plate]={last:r(last),avg:prev.length?r(avg):null,alert:p.length>=3&&last>1.5*avg};
 }
 return out;
}
export function fleetAlerts(list,today){
 const limit=new Date(Date.parse(today)+14*864e5).toISOString().slice(0,10),out=[];
 for(const v of list){
  for(const [k,name] of [['licExp','الرخصة'],['insExp','التأمين'],['svcDate','الصيانة']])if(v[k]&&v[k]<=limit)out.push({late:v[k]<today,text:v.plate+' | '+name+(v[k]<today?' منتهية منذ ':' تنتهي ')+v[k]});
  if(v.svcKm&&v.svcKm-v.km<=500)out.push({late:v.km>v.svcKm,text:v.plate+' | صيانة العداد '+v.svcKm+' km | '+(v.km>v.svcKm?'متجاوزة':'باقي '+(v.svcKm-v.km)+' km')});
 }
 return out;
}
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=60)=>String(v??'').trim().slice(0,n);
const SITES=['LAHIB',...Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0'))];
export async function dash(request,env,reply,id,head){
 try{
  const post=request.method==='POST',fleet=id==='014',camp=id==='016',admin=id==='001'||id==='002';
  if((!fleet&&!camp&&!admin)||(post&&!fleet&&!camp))return reply({error:'not_allowed'},403);
  if(new URL(request.url).searchParams.get('dash')==='probe')return reply({role:id},200,head);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const list=(type,fields,filters=[],extra='')=>call('GET',enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(filters))+extra);
  // 016 writes only here: note / close an open camp report. Add-only log, note required for both.
  if(camp&&post){
   if(!/^[\w-]{8,60}$/.test(request.headers.get('X-Op-Id')||''))bad('معرف العملية ناقص');
   const b=await request.json(),note=clean(b.note,300),close=b.action==='camp-close',code=String(b.code||'');
   if(!close&&b.action!=='camp-note')bad('الإجراء غير متاح');
   if(!note)bad(close?'ملاحظة الإغلاق إلزامية':'اكتب الملاحظة');
   if(!/^CRW-/.test(code))bad('البلاغ غير متاح');
   const path='WH%20Doc/'+enc(code),d=await call('GET',path),x=JSON.parse(d.data);
   if(d.kind!=='crew'||x.by!=='CAMP'||d.status!=='open')bad('البلاغ غير متاح أو مغلق');
   const at=stamps(request);
   x.log=[...(x.log||[]),at.recorded_at.slice(0,19)+'Z '+id+(close?' أغلق':'')+': '+note];
   x.audit=[...(x.audit||[]),{by:id,action:close?'close':'note',note,...at}];
   await call('PUT',path,{status:close?'closed':'open',data:JSON.stringify(x),modified:d.modified});
   return reply({ok:close?'أغلق البلاغ':'سجلت الملاحظة'},200,head);
  }
  const items=await list('WH Item',['item_code','name_ar','name_en','discipline','uom','reorder_point']);
  const item=c=>items.find(i=>i.item_code===c)||{};
  const label=c=>c+' - '+(item(c).name_ar||item(c).name_en||'');
  const docs=await list('WH Doc',['code','kind','site','status','data'],[['kind','in',['nopo','conflict','crew','trip','r2r','pob','pr','price','count','cfg','veh','vlog','vtrip','drl-move','drl-stage','drv',...(camp?['camp-day','camp-void']:[])]]]);
  const of=k=>docs.filter(d=>d.kind===k).map(d=>({code:d.code,site:d.site,status:d.status,...JSON.parse(d.data)}));
  const transfers=async(filters,max=80)=>Promise.all((await list('WH Transfer',['name'],filters,'&order_by=creation%20desc')).slice(0,max).map(t=>call('GET','WH%20Transfer/'+enc(t.name))));
  const moves=await list('WH Stock Move',['name','item','qty','from_location','from_status','to_location','to_status','bin','ref_doc','reason','creation']);
  const lots=moves.filter(m=>String(m.to_location).endsWith('-SCRAP_TEMP')&&!String(m.ref_doc).startsWith('SCRAP:')).map(r=>{
   const last=moves.filter(m=>m.ref_doc==='SCRAP:'+r.name).sort((a,b)=>String(a.creation).localeCompare(String(b.creation))).at(-1);
   return {r,tag:last?String(last.reason).split('|')[0]:''};
  });

  const vehicles=of('veh').map(({log,...v})=>v).sort((a,b)=>String(a.plate).localeCompare(String(b.plate)));
  const undone=new Map(of('vlog').filter(x=>x.reverses).map(x=>[x.reverses,x.note]));
  const fuel=of('vlog').filter(x=>!x.reverses).map(x=>({...x,voided:undone.get(x.code)||''})).sort((a,b)=>b.date.localeCompare(a.date)||b.recorded_at.localeCompare(a.recorded_at)).slice(0,1000);
  const vtrips=of('vtrip').map(({log,...t})=>({...t,failed:log.filter(l=>l.state==='check-failed').length})).sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at)).slice(0,1000);
  const stages=of('drl-stage'),mstate=m=>{const ev=stages.filter(e=>e.ref===m.code).sort((a,b)=>a.seq-b.seq);return ev.some(e=>e.stage==='cancel')?'cancelled':['rigdown','move','rigup'].every(s=>ev.filter(e=>e.stage===s).at(-1)?.status==='done')?'completed':'active';};
  const rmoves=of('drl-move').map(m=>({code:m.code,start:m.start,state:mstate(m),text:m.site+' | '+m.from+' ← '+m.to+' | '+m.start})).sort((a,b)=>b.start.localeCompare(a.start)).slice(0,500);
  const drivers=of('drv').map(({log,...v})=>v).sort((a,b)=>a.name.localeCompare(b.name));
  const economy=fuelUse(of('vlog').filter(x=>x.type==='fuel'&&!undone.has(x.code))),day=new Date(Date.now()+72e5).toISOString().slice(0,10);
  const thirsty=Object.entries(economy).filter(([,u])=>u.alert).map(([p,u])=>({late:true,text:p+' | استهلاك شاذ '+u.last+' L/100km (المتوسط '+u.avg+')'}));
  const month=day.slice(0,7),sum=(rows,key,n)=>Object.entries(rows.reduce((m,r)=>(m[r[key]]=(m[r[key]]||0)+n(r),m),{})).sort((a,b)=>b[1]-a[1]);
  const kpi={month,total:vehicles.length,active:vehicles.filter(v=>v.status==='active').length,
   drivers:sum(of('vtrip').filter(t=>t.state==='completed'&&t.arriveAt.startsWith(month)),'driver',()=>1),
   litres:sum(of('vlog').filter(x=>x.type==='fuel'&&!undone.has(x.code)&&x.date.startsWith(month)),'plate',x=>x.litres)};
  const fleetView={kpi,drivers,economy,pre:PRE,mstat:MSTAT,fuel,trips:vtrips,rmoves,ltype:LTYPE,tstat:TSTAT,vehicles,vehAlerts:[...fleetAlerts(vehicles,day),...driverAlerts(drivers,day),...thirsty],vtype:VTYPE,vstat:VSTAT}; // Tripoli date

  if(fleet){
   const orders=[];
   for(const t of await transfers([['state','in',['Picked','In Transit','Received','Disputed']]])){
    const code=(String(t.reason).match(/R2R-\d+/)||[])[0];
    orders.push({ref:code||t.name,kind:code?'تحويل بين حفارتين':t.emergency?'شحنة طوارئ':'شحنة مواد',from:code?String(t.sent_by).split('-')[0]:'اللهيب',to:t.rig,cargo:t.lines.map(l=>label(l.item)+' × '+(l.qty_sent||l.qty_requested)),open:t.state==='Picked'||t.state==='In Transit'});
   }
   for(const r of of('r2r').filter(r=>r.status==='open'))orders.push({ref:r.code,kind:'تحويل بين حفارتين',from:r.from,to:r.to,cargo:[label(r.item)+' × '+r.qty],open:true});
   for(const l of lots.filter(l=>l.tag==='send'))orders.push({ref:l.r.name,kind:'رابش راجع',from:l.r.to_location.split('-')[0],to:'اللهيب',cargo:[label(l.r.item)+' × '+l.r.qty],open:true});
   for(const m of moves.filter(m=>String(m.reason).startsWith('ship|')))orders.push({ref:m.name,kind:'مرتجع ضمان للمورد',from:'اللهيب',to:'المورد',cargo:[label(m.item)+' × '+m.qty],open:true});
   const trips=of('trip'),trip=ref=>trips.find(t=>t.code==='TRIP-'+ref);
   for(const s of of('crew').filter(s=>s.type==='oil'&&s.status==='open'))orders.push({ref:s.code,kind:'عينة زيت',from:s.site,to:'اللهيب',cargo:[s.equipment+' | '+s.text],open:trip(s.code)?.status!=='delivered'});
   if(!post){
    // no balances or prices: cargo and route only
    const rows=orders.map(o=>{const t=trip(o.ref)||{};return {...o,status:t.status||'waiting',truck:t.truck||'',driver:t.driver||'',licNo:t.licNo||'',signer:t.signer||'',sign:t.sign||''};}).filter(o=>o.open||o.status!=='delivered').filter(o=>o.open||trip(o.ref));
    return reply({role:id,rows,...fleetView},200,head);
   }
   const b=await request.json();
   const today=new Date(Date.now()+72e5).toISOString().slice(0,10),post1=(code,kind,status,data)=>call('POST','WH%20Doc',{code,kind,site:'LAHIB',status,data:JSON.stringify(data)});
   const newId=p=>p+'-'+Date.now()+'-'+crypto.randomUUID().slice(0,4),done=ok=>reply({ok},200,head);
   if(b.action==='fleet-log'){
    const plate=clean(b.plate,30).toUpperCase(),date=clean(b.date,10),km=Number(clean(b.km)||NaN),litres=b.type==='fuel'?Number(b.litres):0;
    const veh=docs.find(d=>d.kind==='veh'&&d.code==='VEH-'+plate);
    if(!veh)bad('اختر مركبة مسجلة');
    if(!Object.hasOwn(LTYPE,b.type)||!iso(date)||date>today||!(km>=0&&km<=1e7))bad('النوع والتاريخ (غير مستقبلي) وقراءة العداد إلزامية');
    if(b.type==='fuel'&&!(litres>0&&litres<=1e5))bad('أدخل كمية الوقود باللتر');
    const prev=b.type==='preventive',nextKm=prev?Number(clean(b.nextKm)||0):0,nextDate=prev?clean(b.nextDate,10):'';
    if(!(nextKm===0||(nextKm>km&&nextKm<=1e7))||(nextDate&&!(iso(nextDate)&&nextDate>date)))bad('الموعد القادم يجب أن يكون بعد قراءة وتاريخ هذه الصيانة');
    const code=newId('VLOG'),at=stamps(request);
    await post1(code,'vlog','done',{plate,date,type:b.type,km,litres,note:clean(b.note,200),...(prev?{nextKm,nextDate}:{}),by:id,...at});
    const path='WH%20Doc/'+enc(veh.code),doc=await call('GET',path),v=JSON.parse(doc.data),set={};
    if(km>v.km)set.km=km;
    if(prev){
     const k=nextKm||(v.everyKm?km+v.everyKm:0),due=nextDate||(v.everyDays?new Date(Date.parse(date)+v.everyDays*864e5).toISOString().slice(0,10):'');
     if(k&&(nextKm||k>v.svcKm))set.svcKm=k;
     if(due&&(nextDate||due>v.svcDate))set.svcDate=due;
    }
    if(Object.keys(set).length)await call('PUT',path,{data:JSON.stringify({...v,...set,log:[...(v.log||[]),{by:id,...at,note:code,was:Object.fromEntries(Object.keys(set).map(k=>[k,v[k]]))}]}),modified:doc.modified});
    const moved=set.svcKm||set.svcDate,left=fleetAlerts([{...v,...set}],today).map(a=>a.text).filter(t=>/العداد|الصيانة/.test(t));
    return done('سجل القيد'+(set.km?' وحدث العداد':'')+(moved?' وموعد الصيانة':prev?' | موعد الصيانة لم يتحدث':'')+(left.length?' | تنبيه: '+left.join(' ، '):''));
   }
   if(b.action==='fleet-log-void'){
    const x=of('vlog').find(x=>x.code===b.code&&!x.reverses),note=clean(b.note,200);
    if(!x||of('vlog').some(y=>y.reverses===x.code))bad('القيد غير موجود أو ملغى');
    if(!note)bad('سبب الإلغاء إلزامي');
    await post1(newId('VLOG'),'vlog','done',{reverses:x.code,note,by:id,...stamps(request)});
    return done('سجل القيد العكسي. راجع عداد المركبة');
   }
   if(b.action==='fleet-trip'){
    const plate=clean(b.plate,30).toUpperCase(),driver=clean(b.driver),from=clean(b.from),to=clean(b.to),move=clean(b.move,80),departAt=clean(b.departAt,16);
    if(!docs.some(d=>d.kind==='veh'&&d.code==='VEH-'+plate))bad('اختر مركبة مسجلة');
    if(!driver||!from||!to||!stamp16(departAt))bad('السائق ومن وإلى وموعد المغادرة إلزامية');
    if(move&&!docs.some(d=>d.kind==='drl-move'&&d.code===move))bad('خطة النقل غير موجودة');
    const at=stamps(request);
    await post1(newId('VT'),'vtrip','scheduled',{plate,driver,from,to,move,departAt,arriveAt:'',km:0,state:'scheduled',note:clean(b.note,200),by:id,...at,log:[{state:'scheduled',by:id,...at}]});
    return done('جدولت الرحلة');
   }
   if(b.action==='fleet-trip-update'){
    const have=docs.find(d=>d.kind==='vtrip'&&d.code===b.code);if(!have)bad('الرحلة غير موجودة');
    const path='WH%20Doc/'+enc(have.code),doc=await call('GET',path),x=JSON.parse(doc.data),note=clean(b.note,200);
    if(x.order)bad('هذه الرحلة تدار من أمر الشحن');
    const next={scheduled:['enroute','cancelled'],enroute:['completed','cancelled']}[x.state]||[];
    if(!next.includes(b.state))bad('لا يمكن تغيير الحالة بهذا الشكل');
    if(b.state==='cancelled'&&!note)bad('سبب الإلغاء إلزامي');
    if(b.state==='enroute'){
     const d=clean(b.departAt,16),check={};if(!stamp16(d))bad('وقت المغادرة إلزامي');
     for(const k in PRE){if(!['ok','bad'].includes(b.check?.[k]))bad('أكمل فحص ما قبل الرحلة');check[k]=b.check[k];}
     const failed=CRIT.filter(k=>check[k]==='bad');
     if(failed.length){ // keep the failed inspection on record, the trip stays scheduled
      x.log.push({state:'check-failed',by:id,...stamps(request),check});
      await call('PUT',path,{data:JSON.stringify(x),modified:doc.modified});
      return reply({error:'ممنوع الانطلاق: فشل فحص '+failed.map(k=>PRE[k]).join('، ')},409);
     }
     x.departAt=d;x.check=check;
    }
    if(b.state==='completed'){
     const a=clean(b.arriveAt,16),km=Number(b.km);
     if(!stamp16(a)||a<x.departAt||!(km>0&&km<=1e5))bad('وقت الوصول بعد المغادرة، والمسافة km إلزامية');
     x.arriveAt=a;x.km=km;
    }
    x.state=b.state;x.log.push({state:b.state,by:id,...stamps(request),note});
    await call('PUT',path,{status:b.state,data:JSON.stringify(x),modified:doc.modified});
    return done('حدثت الرحلة');
   }
   if(b.action==='fleet-driver'){
    const name=clean(b.name),licNo=clean(b.licNo,30).toUpperCase(),licExp=clean(b.licExp,10),ddcExp=clean(b.ddcExp,10),medExp=clean(b.medExp,10),note=clean(b.note,200),status=b.status==='stopped'?'stopped':'active';
    if(!name||!licNo||/[\/\\?#%<>]/.test(licNo))bad('الاسم ورقم الرخصة (بدون رموز خاصة) إلزامية');
    if(![licExp,ddcExp,medExp].every(iso))bad('تواريخ الرخصة و DDC والطبي إلزامية');
    const code='DRV-'+licNo,have=docs.find(d=>d.kind==='drv'&&d.code===code),path='WH%20Doc/'+enc(code);
    const doc=have?await call('GET',path):null,old=doc?JSON.parse(doc.data):null,next={name,licNo,licExp,ddcExp,medExp,status};
    const was=old?Object.fromEntries(Object.keys(next).filter(k=>old[k]!==next[k]).map(k=>[k,old[k]])):null;
    if(was&&!Object.keys(was).length)return done('لا يوجد تغيير');
    if(was&&!note)bad('سبب التعديل إلزامي');
    const at=stamps(request),data=JSON.stringify({...next,...at,log:[...(old?.log||[]),{by:id,...at,note,was}]});
    if(doc)await call('PUT',path,{status,data,modified:doc.modified});else await post1(code,'drv',status,{...JSON.parse(data)});
    return done('حفظ السائق');
   }
   if(b.action==='fleet-vehicle'){
    const plate=clean(b.plate,30).toUpperCase(),location=clean(b.location),licExp=clean(b.licExp,10),insExp=clean(b.insExp,10),svcDate=clean(b.svcDate,10),km=Number(clean(b.km)||NaN),svcKm=clean(b.svcKm)?Number(b.svcKm):0,note=clean(b.note,200);
    const everyKm=Number(clean(b.everyKm)||0),everyDays=Number(clean(b.everyDays)||0);
    if(![everyKm,everyDays].every(n=>Number.isInteger(n)&&n>=0&&n<=1e6))bad('فترة الصيانة أرقام صحيحة');
    if(!plate||/[\/\\?#%<>]/.test(plate))bad('رقم اللوحة إلزامي وبدون رموز خاصة');
    if(!Object.hasOwn(VTYPE,b.type)||!Object.hasOwn(VSTAT,b.status)||!location)bad('النوع والحالة والموقع إلزامية');
    if(!iso(licExp)||!iso(insExp)||(svcDate&&!iso(svcDate)))bad('تاريخ غير صالح');
    if(!(km>=0&&km<=1e7)||!(svcKm>=0&&svcKm<=1e7)||(!svcDate&&!svcKm))bad('أدخل قراءة العداد، وموعد الصيانة بالتاريخ أو km');
    const code='VEH-'+plate,have=docs.find(d=>d.kind==='veh'&&d.code===code),path='WH%20Doc/'+enc(code);
    const doc=have?await call('GET',path):null,old=doc?JSON.parse(doc.data):null,next={plate,type:b.type,status:b.status,location,licExp,insExp,svcDate,svcKm,km,everyKm,everyDays};
    const was=old?Object.fromEntries(Object.keys(next).filter(k=>(old[k]??0)!==next[k]).map(k=>[k,old[k]])):null;
    if(was&&!Object.keys(was).length)return reply({ok:'لا يوجد تغيير'},200,head);
    if(was&&!note)bad('سبب التعديل إلزامي');
    const at=stamps(request),data=JSON.stringify({...next,...at,log:[...(old?.log||[]),{by:id,...at,note,was}]});
    if(doc)await call('PUT',path,{status:b.status,data,modified:doc.modified});else await call('POST','WH%20Doc',{code,kind:'veh',site:'LAHIB',status:b.status,data});
    return reply({ok:'حفظت المركبة'},200,head);
   }
   const o=orders.find(o=>o.ref===b.ref);if(b.action!=='fleet-update'||!o)bad('الأمر غير موجود');
   const plate=clean(b.plate,30).toUpperCase(),licNo=clean(b.licNo,30).toUpperCase(),drv=docs.find(d=>d.kind==='drv'&&d.code==='DRV-'+licNo);
   if(!docs.some(d=>d.kind==='veh'&&d.code==='VEH-'+plate)||!drv)bad('اختر المركبة والسائق من السجل');
   const old=trip(o.ref),truck=plate,driver=JSON.parse(drv.data).name,signer=clean(b.signer),sign=String(b.sign||''),order=['waiting','road','delivered'];
   if(old?.status==='delivered')bad('تم التسليم والتوقيع من قبل');
   if(!order.includes(b.status)||order.indexOf(b.status)<order.indexOf(old?.status||'waiting'))bad('لا ترجع الحالة للخلف');
   if(b.status==='delivered'&&(!signer||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sign)||sign.length>100000))bad('اسم المستلم وتوقيعه إلزاميان');
   // one linked trip per order; leaving 'waiting' needs the same pre-trip check as any trip
   const tcode='VT-ORD-'+o.ref,have=docs.find(d=>d.kind==='vtrip'&&d.code===tcode),tpath='WH%20Doc/'+enc(tcode),at=stamps(request),nowT=new Date(Date.now()+72e5).toISOString().slice(0,16);
   const tdoc=have?await call('GET',tpath):null,x=tdoc?JSON.parse(tdoc.data):{plate,driver,from:o.from,to:o.to,move:'',departAt:nowT,arriveAt:'',km:0,state:'scheduled',note:o.kind,order:o.ref,by:id,...at,log:[]};
   const km=Number(clean(b.km)||0);if(!(km>=0&&km<=1e5))bad('المسافة km غير صالحة');
   const saveTrip=async()=>{const data=JSON.stringify(x);if(tdoc)await call('PUT',tpath,{status:x.state,data,modified:tdoc.modified});else await call('POST','WH%20Doc',{code:tcode,kind:'vtrip',site:'LAHIB',status:x.state,data});};
   const gone=!tdoc&&old?.status==='road'; // left before trips were linked
   if(b.status!=='waiting'&&!gone&&(!x.check||x.plate!==plate)){
    const check={};for(const k in PRE){if(!['ok','bad'].includes(b.check?.[k]))bad('أكمل فحص ما قبل الرحلة');check[k]=b.check[k];}
    const failed=CRIT.filter(k=>check[k]==='bad');
    if(failed.length){x.log.push({state:'check-failed',by:id,...at,plate,check});await saveTrip();return reply({error:'ممنوع الانطلاق: فشل فحص '+failed.map(k=>PRE[k]).join('، ')},409);}
    x.check=check;
   }
   const state={waiting:'scheduled',road:'enroute',delivered:'completed'}[b.status];
   if(state!=='scheduled'&&x.state==='scheduled')x.departAt=nowT;
   if(state==='completed'){x.arriveAt=nowT;x.km=km;}
   Object.assign(x,{plate,driver,state});x.log.push({state,by:id,...at,plate,driver});
   await saveTrip();
   const data=JSON.stringify({status:b.status,truck,driver,licNo,...(b.status==='delivered'?{signer,sign}:{}),log:[...(old?.log||[]),new Date().toISOString().slice(0,19)+'Z '+b.status+' '+truck+' '+driver]});
   if(old)await call('PUT','WH%20Doc/'+enc(old.code),{status:b.status,data});else await call('POST','WH%20Doc',{code:'TRIP-'+o.ref,kind:'trip',site:o.to.slice(0,20),status:b.status,data});
   return reply({ok:'حفظت حالة النقل'},200,head);
  }

  // on hand per item and site, usable and reserved stock only
  const stock={};
  for(const m of moves)for(const [loc,st,q] of [[m.to_location,m.to_status,m.qty],[m.from_location,m.from_status,-m.qty]]){
   if(!loc||(st!=='Unrestricted'&&st!=='Reserved'))continue;
   const [site,kind]=loc.split('-');if(kind==='SCRAP'||kind==='SCRAP_TEMP'||(st==='Reserved'&&site!=='LAHIB'))continue;
   const k=m.item+'|'+site;stock[k]=(stock[k]||0)+q;
  }
  const pob=s=>of('pob').filter(p=>p.site===s).sort((a,b)=>b.code.slice(-10).localeCompare(a.code.slice(-10)))[0];
  if(camp){
   const mine=items.filter(i=>i.discipline==='CAMP'||i.discipline==='PPE');
   const voided=new Set(of('camp-void').map(v=>v.ref)),days=of('camp-day').filter(x=>x.date===day&&!voided.has(x.code));
   const sites=SITES.map(s=>{
    const p=pob(s),rig=s!=='LAHIB',today=!!p&&p.code.slice(-10)===day,m=days.find(x=>x.site===s);
    return {site:s,rig,pob:p?p.count+' ('+p.code.slice(-10)+')':'-',pobToday:today,
     meals:m?{breakfast:m.breakfast,lunch:m.lunch,dinner:m.dinner,night:m.night,residents:m.residents}:null,
     over:!!(m&&today&&[m.breakfast,m.lunch,m.dinner,m.night,m.residents].some(n=>n>p.count)),
     // only items that have moved through this rig: a never-stocked item is not listed
     low:rig?mine.filter(i=>{const n=stock[i.item_code+'|'+s];return i.discipline==='CAMP'&&i.reorder_point>0&&n!==undefined&&n<=i.reorder_point;}).map(i=>label(i.item_code)+' = '+stock[i.item_code+'|'+s]+' (الحد '+i.reorder_point+')'):[],
     stock:mine.map(i=>[label(i.item_code),stock[i.item_code+'|'+s]||0]).filter(x=>x[1]).map(x=>x.join(' = '))};
   });
   const reports=of('crew').filter(r=>r.by==='CAMP'&&r.status==='open').sort((a,b)=>(b.severity==='urgent')-(a.severity==='urgent')||String(b.at).localeCompare(String(a.at)))
    .map(r=>({code:r.code,rig:r.site,at:r.at,fault:r.type==='campfault',to:r.to||[],progress:!!r.progress,equipment:r.equipment,text:r.text,log:r.log||[]}));
   // requests past approval, by RXX-CAMP or RXX-STORE. Capped to stay within the Worker subrequest limit.
   const by=SITES.slice(1).flatMap(s=>[s+'-CAMP',s+'-STORE']);
   const names=states=>list('WH Transfer',['name','requested_by'],[['requested_by','in',by],['state','in',states]],'&order_by=creation%20desc');
   const [live,ended]=await Promise.all([names(['Approved','Picked','In Transit','Disputed']),names(['Received','Closed'])]);
   const first=l=>[...l].sort((a,b)=>String(b.requested_by).endsWith('-CAMP')-String(a.requested_by).endsWith('-CAMP'));
   const pick=[...first(live).slice(0,25),...first(ended).slice(0,8)];
   const docs2=await Promise.all(pick.map(t=>call('GET','WH%20Transfer/'+enc(t.name))));
   const requests=docs2.filter(t=>String(t.requested_by).endsWith('-CAMP')||t.lines.some(l=>item(l.item).discipline==='CAMP')).map(t=>({name:t.name,rig:t.rig,by:t.requested_by,state:t.state,
    lines:t.lines.map(l=>({label:label(l.item),asked:l.qty_requested,sent:l.qty_sent??null,got:['Received','Disputed','Closed'].includes(t.state)?l.qty_received??null:null,short:l.qty_short||0,damaged:l.qty_damaged||0}))}));
   return reply({role:id,today:day,sites,reports,requests,unchecked:live.length+ended.length-pick.length},200,head);
  }
  const prices=Object.fromEntries(of('price').map(p=>[p.code.slice(2),p.price]));
  const emg=(await transfers([['emergency','=',1]],60)).map(t=>{const g=[...String(t.audit_log||'').matchAll(/#EMG:(\S+)/g)].map(m=>m[1]),at=(g.find(x=>x.startsWith('open:'))||'').slice(5);
   return {rig:t.rig,open:!g.includes('rej')&&!(g.includes('sup')&&g.includes('boss')),late:Date.now()-Date.parse(at)>864e5};}).filter(e=>e.open);
  const disputed=await transfers([['state','=','Disputed']]);
  const old=Date.now()-90*864e5,time=v=>Date.parse(String(v).replace(' ','T'));
  let value=0,unpriced=0;
  const sites=SITES.map(s=>{
   let v=0,low=0,idle=0;
   for(const i of items){
    const c=i.item_code,n=stock[c+'|'+s];if(n===undefined)continue;
    if(n>0){if(prices[c])v+=n*prices[c];else unpriced++;}
    if(i.reorder_point>0&&n<=i.reorder_point)low++;
    const mine=moves.filter(m=>m.item===c&&(String(m.to_location).startsWith(s+'-')||String(m.from_location).startsWith(s+'-')));
    if(n>0&&mine.some(m=>time(m.creation)<old)&&!mine.some(m=>String(m.from_location).startsWith(s+'-')&&time(m.creation)>=old))idle++;
   }
   value+=v;const e=emg.filter(x=>x.rig===s);
   return {site:s,value:Math.round(v),low,idle,emergencies:e.length,late:e.filter(x=>x.late).length,disputes:disputed.filter(t=>t.rig===s).length,destroy:lots.filter(l=>(l.tag==='C'||l.tag==='d1')&&l.r.to_location.startsWith(s+'-')).length};
  });
  const cfg=of('cfg')[0]||{},prs=of('pr');
  const waiting=[
   ...prs.filter(p=>p.status==='approval').map(p=>({text:'PR '+p.code+' | '+label(p.item)+' × '+p.qty+' | '+Math.round(p.value||0)+' د.ل | وافق '+(p.approvals.join('+')||'لا أحد'),link:'/buy'})),
   ...prs.filter(p=>p.closeReq).map(p=>({text:'طلب إقفال PO '+p.code,link:'/buy'})),
   ...of('count').filter(c=>c.status==='review').map(c=>({text:(c.big?'تسوية كبيرة (002 و001) ':'تسوية جرد ')+c.code+' | وافق '+((c.approvals||[]).join('+')||'لا أحد'),link:'/count'})),
   ...lots.filter(l=>l.tag==='C'||l.tag==='d1').map(l=>({text:'إتلاف C | '+l.r.to_location.split('-')[0]+' | '+label(l.r.item)+' × '+l.r.qty+(l.tag==='d1'?' | ينتظر الموافقة الثانية':''),link:'/parts'})),
   ...of('nopo').filter(x=>x.status==='pending').map(x=>({text:'استلام بدون PO '+x.code+' | '+x.why,link:'/gate'})),
   ...of('conflict').filter(x=>x.status==='open').map(x=>({text:'تعارض مزامنة من '+x.from+' | '+x.error,link:'/gate'})),
   ...(cfg.pending?[{text:'تعديل سقف مقترح من '+cfg.pending.by,link:'/count'}]:[])];
  const openPo=Math.round(prs.filter(p=>p.status==='ordered'&&p.po).reduce((n,p)=>n+(p.qty-p.received-(p.credited||0))*p.po.price,0));
  waiting.push({text:'استثناءات الصلاحية والاستلام',link:'/gate'});
  return reply({role:id,sites,waiting,value:Math.round(value),openPo,unpriced,...fleetView},200,head);
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}
