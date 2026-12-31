import {overduePOs} from './rig-buy.mjs';
// Central boards: fleet (014), camp (016), admin (001, 002).
import {stamps} from './rig-time.mjs';
import {opFailed} from './rig-ops.mjs';
import {flow} from './rig-hr.mjs';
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
// Executive control tower (001 / 002). Three reads in total, so it stays far under the subrequest limit.
const RIGS=[...SITES.slice(1),'BASE'],NOTE_TO=[...RIGS,'003','005','006','013','014','016'],PRIORITY={normal:'عادية',high:'مهمة',urgent:'عاجلة'};
const NOTE_ROLES=['003','005','006','013','014','016'];
const EXEC_KINDS=['exec-note','exec-ack','pob','camp-day','camp-void','crew','drl-ddr','drl-act','drl-move','drl-stage','vtrip','elec-event','elec-wo','elec-ev','elec-act','mech-wo','hse-inc','hse-close','hse-ptw','hse-ptwe','hse-jmp'];
function elecState(wo,evs){
 let s='open';
 for(const e of evs){
  if(e.e==='start'||e.e==='resume')s='working';else if(e.e==='wait')s='waiting';else if(e.e==='stop')s='stopped';
  else if(e.e==='close')s=e.part?.kind==='exception'||wo.rig==='BASE'?'pending006':'closed';else if(e.e==='waive')s='closed';
 }
 return s;
}
export async function execView(list){
 const [items,raw,moves]=await Promise.all([
  list('WH Item',['item_code','name_ar','name_en','discipline','reorder_point']),
  list('WH Doc',['code','kind','site','status','data'],[['kind','in',EXEC_KINDS]]),
  list('WH Stock Move',['item','qty','from_location','from_status','to_location','to_status'])]);
 const docs=raw.map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site,status:d.status}));
 const kinds={};for(const d of docs)(kinds[d.kind]??=[]).push(d);
 const of=k=>kinds[k]||[],byRef=k=>of(k).reduce((m,d)=>((m[d.ref]??=[]).push(d),m),{});
 const now=Date.now(),day=new Date(now+72e5).toISOString().slice(0,10),done=new Set(docs.filter(d=>d.kind==='hse-close').map(d=>d.code));
 const open=x=>!done.has('HSX-'+x.code),seq=(a,b)=>a.seq-b.seq,newest=(a,b)=>String(b.at||b.recorded_at||'').localeCompare(String(a.at||a.recorded_at||''));
 const stock={};
 for(const m of moves)for(const [loc,st,q] of [[m.to_location,m.to_status,m.qty],[m.from_location,m.from_status,-m.qty]]){
  if(!loc||st!=='Unrestricted')continue;
  const [site,kind]=loc.split('-');if(kind==='SCRAP'||kind==='SCRAP_TEMP')continue;
  const k=m.item+'|'+site;stock[k]=(stock[k]||0)+q;
 }
 const events=byRef('elec-ev'),acts=byRef('elec-act'),ptwe=byRef('hse-ptwe'),ddrActs=byRef('drl-act'),stages=byRef('drl-stage'),voidDays=new Set(of('camp-void').map(v=>v.ref));
 const ewos=of('elec-wo').map(w=>({...w,state:elecState(w,(events[w.code]||[]).sort(seq)),dead:(acts[w.code]||[]).some(a=>a.act==='void'||a.act==='reject')}));
 const mwos=of('mech-wo').map(w=>({...w,state:w.events?.at(-1)?.s||'open'}));
 const mstate=m=>{const ev=(stages[m.code]||[]).sort(seq);return ev.some(e=>e.stage==='cancel')?'cancelled':['rigdown','move','rigup'].every(s=>ev.filter(e=>e.stage===s).at(-1)?.status==='done')?'completed':'active';};
 const rigs=RIGS.map(rig=>{
  const here=k=>of(k).filter(d=>d.rig===rig),red=[],yellow=[];
  const down=here('elec-event').filter(e=>{const w=ewos.find(o=>o.event===e.code);return !w||w.state!=='closed';})
   .map(e=>(e.type==='blackout'?'Blackout':'Rig-Down')+' | '+(e.eq||'-')+' | '+(e.text||''));
  const mine=mwos.filter(w=>w.rig===rig),mopen=mine.filter(w=>!['closed','cancelled'].includes(w.state));
  for(const w of mopen)if(w.rigdown)down.push('Rig-Down ميكانيكي | '+w.eq+' | '+w.text);
  red.push(...down);
  const inc=here('hse-inc').filter(open),grave=inc.filter(x=>['lti','medical'].includes(x.cls)||['high','critical'].includes(x.sev));
  if(grave.length)red.push('حوادث خطرة مفتوحة: '+grave.length);
  const pob=here('pob').sort((a,b)=>b.code.slice(-10).localeCompare(a.code.slice(-10)))[0],pobToday=!!pob&&pob.code.slice(-10)===day;
  if(rig!=='BASE'&&!pobToday)red.push('POB اليوم غير مسجل');
  const ptw=here('hse-ptw').map(p=>({...p,state:({submit:'submitted',approve:'approved',activate:'active',close:'closed',cancel:'cancelled'})[(ptwe[p.code]||[]).sort(seq).at(-1)?.e]||'draft'}))
   .filter(p=>!['closed','cancelled'].includes(p.state)).map(p=>({...p,late:p.state!=='draft'&&Date.parse(p.end)<now}));
  const jmp=here('hse-jmp').filter(open).map(x=>({...x,late:Date.parse(x.eta)<now}));
  if(ptw.some(p=>p.late))yellow.push('PTW منتهي غير مغلق: '+ptw.filter(p=>p.late).length);
  if(jmp.some(x=>x.late))yellow.push('JMP متأخر: '+jmp.filter(x=>x.late).length);
  const camp=here('crew').filter(r=>r.by==='CAMP'&&r.status==='open');
  if(camp.some(r=>r.severity==='urgent'))yellow.push('بلاغ مخيم عاجل: '+camp.filter(r=>r.severity==='urgent').length);
  const low=rig==='BASE'?[]:items.filter(i=>{const n=stock[i.item_code+'|'+rig];return i.reorder_point>0&&n!==undefined&&n<=i.reorder_point;})
   .map(i=>({camp:i.discipline==='CAMP',text:(i.name_ar||i.name_en||i.item_code)+' = '+stock[i.item_code+'|'+rig]+' (الحد '+i.reorder_point+')'}));
  if(low.length)yellow.push('أصناف تحت حد الطلب: '+low.length);
  // repeated: two or more faults on the same equipment inside 90 days
  const eopen=ewos.filter(w=>w.rig===rig&&!w.dead),faults={};
  for(const w of [...mine.filter(w=>w.type==='CM'&&w.state!=='cancelled'),...eopen.filter(w=>w.type!=='PM')])
   if(w.eq&&now-Date.parse(w.at)<=90*864e5)faults[w.eq]=(faults[w.eq]||0)+1;
  const again=Object.entries(faults).filter(([,n])=>n>1).map(([eq,n])=>eq+' × '+n);
  if(again.length)yellow.push('أعطال متكررة: '+again.join('، '));
  const ddr=here('drl-ddr').filter(d=>(ddrActs[d.code]||[]).sort(seq).at(-1)?.act==='approve').sort((a,b)=>(b.date+(b.shift==='night'?2:1)).localeCompare(a.date+(a.shift==='night'?2:1)))[0];
  const meals=here('camp-day').find(d=>d.date===day&&!voidDays.has(d.code));
  const rigMoves=here('drl-move').filter(m=>mstate(m)==='active');
  const trips=of('vtrip').filter(t=>['scheduled','enroute'].includes(t.state)&&(rigMoves.some(m=>m.code===t.move)||String(t.from).includes(rig)||String(t.to).includes(rig)));
  return {rig,level:red.length?'red':yellow.length?'yellow':'green',reasons:[...red,...yellow],sections:[
   ['آخر DDR معتمد',ddr?[ddr.date+' '+(ddr.shift==='night'?'ليل':'نهار')+' | '+ddr.well+' | العمق '+ddr.to+' '+ddr.unit+' | NPT '+(ddr.hours?.npt??0)+' س']:[]],
   ['POB والوجبات',rig==='BASE'?[]:[(pobToday?'POB اليوم '+pob.count:'POB اليوم غير مسجل'+(pob?' (آخر '+pob.count+' في '+pob.code.slice(-10)+')':'')),
    meals?'فطور '+meals.breakfast+' | غداء '+meals.lunch+' | عشاء '+meals.dinner+' | ليل '+meals.night+' | مقيمين '+meals.residents:'لا يوجد سجل وجبات اليوم']],
   ['أوامر MECH / ELEC المفتوحة',[...mopen.sort(newest).map(w=>(w.disc||'MECH')+' | '+w.eq+' | '+w.type+' | '+w.state+' | '+w.text),...eopen.filter(w=>w.state!=='closed').sort(newest).map(w=>'ELEC | '+(w.eq||'-')+' | '+w.type+' | '+w.state+' | '+w.text)]],
   ['السلامة',[...inc.map(x=>'حادث '+x.cls+' / '+x.sev+' | '+x.desc),...ptw.map(p=>'PTW '+p.type+' | '+p.state+(p.late?' ⚠ منتهي':'')+' | '+p.place),...jmp.map(x=>'JMP | '+x.route+(x.late?' ⚠ متأخر':''))]],
   ['النقل',[...rigMoves.map(m=>'Rig Move | '+m.from+' ← '+m.to+' | الهدف '+m.target+(m.target<day?' ⚠ متأخر':'')),...trips.map(t=>'رحلة '+t.plate+' | '+t.from+' ← '+t.to+' | '+(t.state==='enroute'?'في الطريق':'مجدولة'))]],
   ['المخيم والنواقص',[...camp.map(r=>(r.severity==='urgent'?'':'بلاغ | ')+r.equipment+' | '+r.text),...low.map(x=>(x.camp?'مخيم | ':'')+x.text)]]]};
 });
 const acked=new Map(of('exec-ack').map(a=>[a.ref,a]));
 const notes=of('exec-note').sort(newest).slice(0,200).map(n=>{const a=acked.get(n.code);return {to:n.to,priority:n.priority,due:n.due,text:n.text,by:n.by,at:n.recorded_at,late:n.due<day,
  needsAck:NOTE_ROLES.includes(n.to),ack:a?{by:a.by,at:a.recorded_at,reply:a.reply}:null};});
 return {today:day,rigs,notes,targets:NOTE_TO,priorities:PRIORITY};
}
async function execNote(request,id,call){
 const op=String(request.headers.get('X-Op-Id')||'');if(!/^[\w-]{8,60}$/.test(op))bad('معرف العملية ناقص');
 const b=await request.json(),text=clean(b.text,500),due=clean(b.due,10),at=stamps(request);
 if(b.action!=='exec-note')bad('الإجراء غير متاح');
 if(!NOTE_TO.includes(b.to)||!Object.hasOwn(PRIORITY,b.priority))bad('اختر الجهة والأولوية');
 if(!text||!iso(due)||due<new Date(Date.now()+72e5).toISOString().slice(0,10))bad('النص إلزامي، وموعد الاستحقاق اليوم أو بعده');
 try{await call('POST','WH%20Doc',{code:'EXN-'+id+'-'+op,kind:'exec-note',site:RIGS.includes(b.to)?b.to:'LAHIB',data:JSON.stringify({to:b.to,priority:b.priority,due,text,by:id,op,...at})});}
 catch(e){if(e.message!=='erp 409')throw e;bad('مسجلة من قبل');}
 return 'سجلت الملاحظة';
}
// A role reads and acknowledges only notes addressed to its own code. One ack per note: the code is derived from the note.
async function roleNotes(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  if(!NOTE_ROLES.includes(id))return reply({error:'not_allowed'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  if(!post){
   const docs=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["code","kind","data"]')+'&filters='+enc(JSON.stringify([['kind','in',['exec-note','exec-ack']]]))))
    .map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind}));
   const acked=new Map(docs.filter(d=>d.kind==='exec-ack').map(a=>[a.ref,a])),day=new Date(Date.now()+72e5).toISOString().slice(0,10);
   const mine=docs.filter(d=>d.kind==='exec-note'&&d.to===id).sort((a,b)=>String(b.recorded_at).localeCompare(String(a.recorded_at))).map(n=>{const a=acked.get(n.code);
    return {code:n.code,priority:n.priority,due:n.due,text:n.text,by:n.by,at:n.recorded_at,late:!a&&n.due<day,ack:a?{at:a.recorded_at,reply:a.reply}:null};});
   const waiting=mine.filter(n=>!n.ack);
   return reply({role:id,priorities:PRIORITY,unacked:waiting.length,notes:[...waiting,...mine.filter(n=>n.ack).slice(0,50)]},200,head);
  }
  const op=String(request.headers.get('X-Op-Id')||'');if(!/^[\w-]{8,60}$/.test(op))bad('معرف العملية ناقص');
  const b=await request.json(),ref=String(b.ref||'');
  if(b.action!=='exec-ack')bad('الإجراء غير متاح');
  if(!/^EXN-[\w-]{1,80}$/.test(ref))bad('الملاحظة غير متاحة');
  let d=null;try{d=await call('GET','WH%20Doc/'+enc(ref));}catch(e){if(e.message!=='erp 404')throw e;}
  // same message for missing and for another role's note
  if(!d||d.kind!=='exec-note'||JSON.parse(d.data).to!==id)bad('الملاحظة غير متاحة');
  try{await call('POST','WH%20Doc',{code:'EXA-'+ref,kind:'exec-ack',site:'LAHIB',data:JSON.stringify({ref,by:id,reply:clean(b.reply,300),op,...stamps(request)})});}
  catch(e){if(e.message!=='erp 409')throw e;bad('مؤكدة من قبل');}
  return reply({ok:'سجل تأكيد الاطلاع'},200,head);
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}
// Camp supplies: one effective reading per rig, category and date (the newest wins), so a correction is a new record.
const SUPPLY={water:['ماء','لتر'],fuel:['وقود المخيم','لتر'],food:['مواد غذائية','كغ'],clean:['منظفات','وحدة'],gas:['غاز طبخ','أسطوانة']};
const LOSS={expired:'منتهي الصلاحية',cooling:'تلف تبريد',lost:'فقد',contam:'تلوث'};
export function coverage(readings,pobOf){
 const last=new Map();
 for(const r of [...readings].sort((a,b)=>a.recorded_at.localeCompare(b.recorded_at)))last.set(r.rig+'|'+r.cat+'|'+r.date,r);
 const groups={};
 for(const r of last.values())(groups[r.rig+'|'+r.cat]??=[]).push(r);
 const mean=a=>a.reduce((n,v)=>n+v,0)/a.length,round=v=>Math.round(v*100)/100;
 const percap=r=>{const p=pobOf(r.rig,r.date);return p>0?r.qty/p:null;};
 return Object.values(groups).map(g=>{
  g.sort((a,b)=>a.date.localeCompare(b.date));
  const x=g.at(-1),each=percap(x),before=g.slice(0,-1).slice(-30).map(percap).filter(v=>v!==null);
  const avg=before.length>=3?mean(before):null,daily=mean(g.slice(-30).map(r=>r.qty)),days=x.balance===0?0:daily>0?x.balance/daily:null;
  return {rig:x.rig,cat:x.cat,date:x.date,qty:x.qty,balance:x.balance,pob:pobOf(x.rig,x.date),percap:each===null?null:round(each),avg:avg===null?null:round(avg),readings:g.length,
   days:days===null?null:Math.floor(days*10)/10,spike:each!==null&&avg>0&&each>1.3*avg,low:days!==null&&days<7};
 }).sort((a,b)=>a.rig.localeCompare(b.rig)||a.cat.localeCompare(b.cat));
}
async function supply(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  const rig=/^b\d\dc$/.test(id)?'R'+id.slice(1,3):null,viewer=['001','002','016'].includes(id);
  if((!rig&&!viewer)||(post&&!rig))return reply({error:'not_allowed'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const today=new Date(Date.now()+72e5).toISOString().slice(0,10);
  if(post){
   const op=String(request.headers.get('X-Op-Id')||'');if(!/^[\w-]{8,60}$/.test(op))bad('معرف العملية ناقص');
   const b=await request.json(),date=clean(b.date,10),note=clean(b.note,200),qty=Number(b.qty),at=stamps(request);
   const num=(v,n)=>v!==''&&v!==undefined&&n>=0&&n<=1e6;
   if(!iso(date)||date>today||Date.parse(today)-Date.parse(date)>30*864e5)bad('التاريخ: اليوم أو خلال 30 يوماً مضت');
   if(!Object.hasOwn(SUPPLY,b.cat))bad('اختر الصنف');
   let code,kind,data;
   if(b.action==='camp-supply'){
    const balance=Number(b.balance);
    if(!num(b.qty,qty)||!num(b.balance,balance))bad('الكمية المصروفة والرصيد المتبقي إلزاميان');
    code='CSU-'+rig+'-'+op;kind='camp-supply';data={date,cat:b.cat,qty,balance,note};
   }else if(b.action==='camp-loss'){
    const name=clean(b.name,80);
    if(!name||!(qty>0&&qty<=1e6)||!Object.hasOwn(LOSS,b.reason))bad('الصنف والكمية والسبب إلزامية');
    code='CSL-'+rig+'-'+op;kind='camp-loss';data={date,cat:b.cat,name,qty,reason:b.reason,note};
   }else bad('الإجراء غير متاح');
   try{await call('POST','WH%20Doc',{code,kind,site:rig,data:JSON.stringify({...data,by:rig+'-CAMP',op,...at})});}
   catch(e){if(e.message!=='erp 409')throw e;bad('مسجلة من قبل');}
   return reply({ok:kind==='camp-loss'?'سجل التالف / الفقد':'سجلت القراءة'},200,head);
  }
  const docs=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["code","kind","site","data"]')+'&filters='+enc(JSON.stringify([['kind','in',['camp-supply','camp-loss','camp-hyg','camp-beds','pob']],...(rig?[['site','=',rig]]:[])]))))
   .map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site}));
  const of=k=>docs.filter(d=>d.kind===k),pobs=new Map(of('pob').map(p=>[p.code,p.count])),pobOf=(r,date)=>pobs.get('POB-'+r+'-'+date)??null;
  const cover=coverage(of('camp-supply'),pobOf);
  // camp-b records: the latest hygiene check and bed register of each rig
  const latest=(rows,order)=>[...new Map([...rows].sort(order).map(x=>[x.rig,x])).values()].sort((a,b)=>a.rig.localeCompare(b.rig));
  const hyg=latest(of('camp-hyg'),(a,b)=>a.date.localeCompare(b.date)||a.recorded_at.localeCompare(b.recorded_at));
  const beds=latest(of('camp-beds'),(a,b)=>a.recorded_at.localeCompare(b.recorded_at));
  const alerts=[
   ...hyg.filter(x=>x.result==='fail').map(x=>x.rig+' | نظافة المطبخ مرفوضة ('+x.date+')'+(x.note?' | '+x.note:'')),
   ...beds.flatMap(x=>{const p=pobOf(x.rig,today);return p!==null&&p>x.beds?[x.rig+' | عجز أسرّة '+(p-x.beds)+' (POB اليوم '+p+'، المتاح '+x.beds+')']:[];}),
   ...cover.filter(c=>c.spike).map(c=>c.rig+' | استهلاك '+SUPPLY[c.cat][0]+' للفرد '+c.percap+' أعلى من 130% من المتوسط '+c.avg+' ('+c.date+')'),
   ...cover.filter(c=>c.low).map(c=>c.rig+' | '+SUPPLY[c.cat][0]+' يكفي '+c.days+' يوم فقط (قراءة '+c.date+')')];
  const losses=of('camp-loss').sort((a,b)=>b.date.localeCompare(a.date)||b.recorded_at.localeCompare(a.recorded_at)).slice(0,rig?60:200)
   .map(x=>({rig:x.rig,date:x.date,cat:x.cat,name:x.name,qty:x.qty,reason:x.reason,note:x.note,by:x.by}));
  return reply({role:id,rig,today,cats:SUPPLY,reasons:LOSS,alerts,cover,losses},200,head);
 }catch(e){if(post&&!e.user)await opFailed(env,request,id);return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}
export async function dash(request,env,reply,id,head){
 const mode=new URL(request.url).searchParams.get('dash');
 if(mode==='notes')return roleNotes(request,env,reply,id,head);
 if(mode==='supply')return supply(request,env,reply,id,head);
 if(mode==='po'){
  if(!['013','015','001','002'].includes(id))return reply({error:'not_allowed'},403);
  if(!env.RIG_WH_KEY)return reply({error:'erp_key_missing'},503);
  try{
   const get=async path=>{const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{redirect:'manual',headers:{Authorization:'token '+env.RIG_WH_KEY,Accept:'application/json'}});if(!r.ok)throw Error('erp '+r.status);return (await r.json()).data;};
   const [docs,items]=await Promise.all([get('WH%20Doc?limit_page_length=0&fields='+enc('["code","status","data"]')+'&filters='+enc('[["kind","=","pr"]]')),get('WH%20Item?limit_page_length=0&fields='+enc('["item_code","name_ar"]'))]);
   const label=c=>c+' - '+(items.find(i=>i.item_code===c)?.name_ar||'');
   return reply({overdue:overduePOs(docs.map(d=>({code:d.code,status:d.status,...JSON.parse(d.data)})),label)},200,head);
  }catch{return reply({error:'erp_unavailable'},503);}
 }
 // lets the desk show the board link to the roles that only have notes there (006 already has its own link)
 if(mode==='probe'&&(['003','005','013','015'].includes(id)||/^b\d\dc$/.test(id)))return reply({role:id},200,head);
 try{
  const post=request.method==='POST',fleet=id==='014',camp=id==='016',admin=id==='001'||id==='002';
  if((!fleet&&!camp&&!admin)||(post&&!fleet&&!camp&&!admin))return reply({error:'not_allowed'},403);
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
  const exec=new URL(request.url).searchParams.get('dash')==='exec';
  if(exec&&!admin)return reply({error:'not_allowed'},403);
  if(admin&&post)return reply({ok:await execNote(request,id,call)},200,head); // the only write open to 001 / 002
  if(exec)return reply(await execView(list),200,head);
  const items=await list('WH Item',['item_code','name_ar','name_en','discipline','uom','reorder_point']);
  const item=c=>items.find(i=>i.item_code===c)||{};
  const label=c=>c+' - '+(item(c).name_ar||item(c).name_en||'');
  const docs=await list('WH Doc',['code','kind','site','status','data'],[['kind','in',['nopo','conflict','crew','trip','r2r','pob','pr','price','count','cfg','veh','vlog','vtrip','drl-move','drl-stage','drv',...(camp?['camp-day','camp-void']:[]),...(admin?['hr-offboard']:[])]]]);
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
  const waiting=[...[...new Set(of('hr-offboard').map(x=>x.no))].filter(no=>{const {off}=flow([],of('hr-offboard'),no);return off.length&&!off.some(s=>s.step==='cancel'||s.step==='code');}).map(no=>({text:'🚨 عاجل: عطّل رمز دخول المنصة للموظف '+no,link:'/hr'})),
   ...prs.filter(p=>p.status==='approval').map(p=>({text:'PR '+p.code+' | '+label(p.item)+' × '+p.qty+' | '+Math.round(p.value||0)+' LYD | وافق '+(p.approvals.join('+')||'لا أحد'),link:'/buy'})),
   ...prs.filter(p=>p.closeReq).map(p=>({text:'طلب إقفال PO '+p.code,link:'/buy'})),
   ...of('count').filter(c=>c.status==='review').map(c=>({text:(c.big?'تسوية كبيرة (002 و001) ':'تسوية جرد ')+c.code+' | وافق '+((c.approvals||[]).join('+')||'لا أحد'),link:'/count'})),
   ...lots.filter(l=>l.tag==='C'||l.tag==='d1').map(l=>({text:'إتلاف C | '+l.r.to_location.split('-')[0]+' | '+label(l.r.item)+' × '+l.r.qty+(l.tag==='d1'?' | ينتظر الموافقة الثانية':''),link:'/parts'})),
   ...of('nopo').filter(x=>x.status==='pending').map(x=>({text:'استلام بدون PO '+x.code+' | '+x.why,link:'/gate'})),
   ...of('conflict').filter(x=>x.status==='open').map(x=>({text:'تعارض مزامنة من '+x.from+' | '+x.error,link:'/gate'})),
   ...(cfg.pending?[{text:'تعديل سقف مقترح من '+cfg.pending.by,link:'/count'}]:[])];
  const openPo=Math.round(prs.filter(p=>p.status==='ordered'&&p.po).reduce((n,p)=>n+(p.qty-p.received-(p.credited||0))*p.po.price,0));
  waiting.push({text:'استثناءات الصلاحية والاستلام',link:'/gate'});
  return reply({role:id,sites,waiting,value:Math.round(value),openPo,unpriced,...fleetView},200,head);
 }catch(e){if(request.method==='POST'&&!e.user&&id==='016')await opFailed(env,request,id);return e.user?reply({error:e.message},409):reply({error:request.method==='POST'?'write_failed_check_log':'erp_unavailable'},503);}
}
