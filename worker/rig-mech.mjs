// Mechanic depth (mech-a, mech-c1). Own rig or own BASE discipline only, add-only.
import {stamps} from './rig-time.mjs';
import {opFailed} from './rig-ops.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=100)=>String(v??'').trim().slice(0,n);
const CHECKS={oil:'مستوى الزيت',leak:'التسريبات',heat:'الحرارة والصوت'};
const day=t=>new Date(Date.parse(t)+72e5).toISOString().slice(0,10); // Libya UTC+2
// mech-c5: periodic lists
const PERIODIC={
 daily:['المحركات ووحدات القدرة','مضخات الطين: Charge Pressure','مضخات الطين: Liners & Pistons','مضخات الطين: PRV','Drawworks: الفرامل','Drawworks: السلاسل','Drawworks: Drilling Line','الهيدروليك','النيوماتيك'],
 weekly:['Top Drive / Rotary Table','حرارة المحامل','الضواغط','مجففات الهواء','Shale Shakers','Desander','Desilter','الحد الأدنى لقطع الغيار الحرجة'],
 monthly:['هيكل Derrick / Mast','نقاط التثبيت','معدات المناولة']};
const off=s=>['rejected','lifted'].includes(s);
export function times(events,now){
 let work=0,wait=0,stop=0;
 events.forEach((e,i)=>{const d=Date.parse(events[i+1]?.at||now)-Date.parse(e.at);if(e.s==='working')work+=d;if(e.s==='waiting')wait+=d;if(e.s==='stopped')stop+=d;});
 return {mttr:Math.round(work/6e4),waiting:Math.round(wait/6e4),stopped:Math.round(stop/6e4)};
}
// PM due list per equipment. A lower reading (meter change) starts a new segment.
export function pmDue(hrs,done,cfg){
 const groups={},out=[];
 for(const h of [...hrs].sort((a,b)=>a.at.localeCompare(b.at)))(groups[h.rig+'|'+h.eq]??=[]).push(h);
 for(const list of Object.values(groups)){
  let start=0;list.forEach((h,i)=>{if(i&&h.value<list[i-1].value)start=i;});
  const seg=list.slice(start),first=seg[0],last=seg.at(-1);
  for(const n of cfg.intervals){
   const marks=done.filter(p=>p.rig===last.rig&&p.eq===last.eq&&p.interval>=n&&p.at>=first.at&&p.value<=last.value).map(p=>p.value);
   const left=(marks.length?Math.max(...marks):Math.floor(first.value/n)*n)+n-last.value;
   if(left<=cfg.warn)out.push(last.rig+' | '+last.eq+' | PM '+n+'h | '+(left<0?'متجاوز بـ '+(-left):left===0?'مستحق الآن':'باقي '+left)+' ساعة');
  }
 }
 return out;
}
// Latest entry per equipment+item wins; older entries stay as the audit trail.
export function bomNow(rows){
 const seen=new Set();
 return [...rows].sort((a,b)=>b.at.localeCompare(a.at)).filter(r=>{const k=r.eq+'|'+r.item;return !seen.has(k)&&seen.add(k);});
}
// MTBF = meter hours run / failures (CM) after the first reading. MTTR = working time only; waiting is separate.
export function assetStats(hrs,wos,now){
 const h=[...hrs].sort((a,b)=>a.at.localeCompare(b.at));
 const run=h.reduce((n,x,i)=>i&&x.value>h[i-1].value?n+x.value-h[i-1].value:n,0);
 const cm=wos.filter(w=>w.type==='CM'&&w.events.at(-1).s!=='cancelled');
 const fails=h.length?cm.filter(w=>w.at>=h[0].at).length:0,closed=cm.filter(w=>w.events.at(-1).s==='closed').map(w=>times(w.events,now));
 const avg=k=>closed.length?Math.round(closed.reduce((n,t)=>n+t[k],0)/closed.length):null;
 return {failures:cm.length,mtbf:run&&fails?Math.round(run/fails):null,mttr:avg('mttr'),waiting:avg('waiting')};
}
const needsRca=(x,rig,code,all)=>!!x.rigdown||(x.type==='CM'&&all.some(o=>o.code!==code&&o.rig===rig&&o.eq===x.eq&&o.type==='CM'&&o.events.at(-1).s!=='cancelled'&&o.at<x.at&&Date.parse(x.at)-Date.parse(o.at)<=90*864e5));
export async function mech(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  const base=id[0]==='x',mine=id[0]==='b'&&'mh'.includes(id[3]),lead=id[0]==='b'&&'tn'.includes(id[3]);
  const q=new URL(request.url).searchParams,elecRef=!post&&id[0]==='b'&&id[3]==='e'&&q.has('photo')&&[...q.keys()].every(k=>k==='mech'||k==='photo');
  const role=elecRef?'REF':base?(id[1]==='m'?'MECH':'ELEC'):mine?(id[3]==='m'?'MECH':'HES'):lead?'LEAD':['001','002','005','006'].includes(id)?'VIEW':null;
  const worker=role==='MECH'||role==='ELEC';
  if(!role)return reply({error:'not_allowed'},403);
  if(new URL(request.url).searchParams.get('mech')==='probe')return reply({ok:true},200,head);
  const rig=base?'BASE':mine||lead||elecRef?'R'+id.slice(1,3):null,key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;
  if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const filters=[['kind','in',['mech-hrs','mech-chk','mech-wo','mech-req','mech-dmg','mech-pmd','mech-pmu','mech-ack','mech-test','mech-job','mech-ho','mech-hoa','mech-dl','mech-pp','mech-gr','mech-rev']],...(rig?[['site','=',rig]]:[])];
  const docs=(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc(JSON.stringify(['code','kind','site','status','data']))+'&filters='+enc(JSON.stringify(filters))))
   .map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site,status:d.status})).filter(d=>{const s=d.disc||'MECH';
    if(base)return d.rig==='BASE'&&s===role;
    return true;}).sort((a,b)=>b.at.localeCompare(a.at));
  const items=worker||id==='005'?(await call('GET','WH%20Item?limit_page_length=0&fields='+enc(JSON.stringify(['item_code','name_ar','name_en']))+'&filters='+enc(JSON.stringify([['discipline','=',worker?role:'MECH']])))):[];
  const of=k=>docs.filter(d=>d.kind===k),state=w=>w.events.at(-1).s,now=new Date().toISOString();
  const jobs=of('mech-job').map(j=>({code:j.code,rig:j.rig,eq:j.eq,type:j.type,text:j.text,state:state(j),priority:j.priority||''}));
  const change=async(code,fn)=>{const d=await call('GET','WH%20Doc/'+enc(code)),x=JSON.parse(d.data);fn(x);await call('PUT','WH%20Doc/'+enc(code),{status:off(state(x))?'closed':'open',data:JSON.stringify(x),modified:d.modified});};
  if(lead){
   if(!post)return reply({role,rig,jobs},200,head);
   const b=await request.json(),j=jobs.find(j=>j.code===b.code);
   if(b.action!=='mech-job-pri'||!j||j.state!=='open'||!['عالية','متوسطة','منخفضة'].includes(b.priority))return reply({error:'اختر الأولوية لطلب مفتوح'},409);
   await change(j.code,x=>{x.priority=b.priority;x.events.push({s:'prioritized',at:now,by:id,priority:b.priority});});return reply({ok:'حددت الأولوية'},200,head);
  }
  const pmCfg=async()=>{const r=await call('GET','WH%20Doc?limit_page_length=0&fields='+enc(JSON.stringify(['data']))+'&filters='+enc(JSON.stringify([['kind','=','mech-pmc']])));
   return r.map(x=>JSON.parse(x.data)).sort((a,b)=>b.at.localeCompare(a.at))[0]||{intervals:[250,500,1000],warn:25};};
  const pmDone=()=>{const undone=new Set(of('mech-pmu').map(u=>u.ref));return of('mech-pmd').filter(p=>!undone.has(p.code));};
  const boss=['001','002','005'].includes(id);
  const rows=async(type,fields,f=[])=>call('GET',enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(f)));
  const bomRows=async()=>(await rows('WH Doc',['data'],[['kind','=','mech-bom']])).map(d=>JSON.parse(d.data));
  if(!post){
   const asset=clean(new URL(request.url).searchParams.get('asset'),40).toUpperCase();
   if(asset){
    if(role==='HES')return reply({error:'not_allowed'},403);
    const wos=of('mech-wo').filter(w=>w.eq===asset),hrs=of('mech-hrs').filter(h=>h.eq===asset);
    const oil=(await rows('WH Doc',['site','data'],[['kind','=','mech-oil'],...(rig?[['site','=',rig]]:[])])).map(d=>({...JSON.parse(d.data),rig:d.site})).filter(o=>o.eq===asset&&o.rig!=='BASE');
    const moves=await rows('WH Stock Move',['name','item','qty','from_location','to_location','ref_doc','reason','reverses','creation']);
    const names=await rows('WH Item',['item_code','name_ar','name_en']);
    const label=c=>{const i=names.find(n=>n.item_code===c)||{};return c+' - '+(i.name_ar||i.name_en||'')};
    const at=m=>String(String(m.from_location).startsWith('LAHIB-')?m.to_location:m.from_location).split('-')[0];
    const parts=moves.filter(m=>(m.ref_doc==='ISSUE'||/^(طوارئ \||issueB\|)/.test(m.reason))&&!m.reverses&&String(m.reason).match(/EQ ([^|]+)/)?.[1].trim().toUpperCase()===asset&&(!rig||at(m)===rig))
     .map(m=>({rig:at(m),text:label(m.item),qty:m.qty-moves.reduce((n,r)=>n+(r.reverses===m.name?r.qty:0),0),at:String(m.creation).slice(0,10)})).filter(p=>p.qty>0);
    return reply({asset,stats:assetStats(hrs,wos,now),
     hours:hrs.slice(0,10).map(h=>h.rig+' | '+h.at.slice(0,10)+' | '+h.value),
     open:wos.filter(w=>!['closed','cancelled'].includes(state(w))).map(w=>w.rig+' | '+w.at.slice(0,10)+' | '+w.type+' | '+w.text),
     closed:wos.filter(w=>state(w)==='closed').slice(0,20).map(w=>{const t=times(w.events,now);return w.rig+' | '+w.at.slice(0,10)+' | '+w.type+' | '+w.text+' | إصلاح '+t.mttr+' د | انتظار '+t.waiting+' د'+(boss&&w.rca?' | RCA: '+w.rca.cause+' ← '+w.rca.fix:'')}),
     oil:oil.map(o=>o.rig+' | '+o.no+' | '+o.hours+' ساعة | '+({taken:'مأخوذة',sent:'مرسلة',lab:'في المختبر',normal:'طبيعية',warning:'تحذير',critical:'حرجة'}[o.events.at(-1).s]||'')),
     parts:parts.slice(-30).map(p=>p.rig+' | '+p.at+' | '+p.text+' × '+p.qty),
     bom:bomNow(await bomRows()).filter(r=>r.eq===asset).map(r=>label(r.item)+' × '+r.qty+(r.active?'':' | معطل'))},200,head);
   }
   const photo=new URL(request.url).searchParams.get('photo');
   if(photo){
    if(role==='HES'||!of('mech-wo').some(w=>w.elec?.photo===photo))return reply({error:'not_allowed'},403);
    return reply({img:JSON.parse((await call('GET','WH%20Doc/'+enc(photo))).data).img},200,head);
   }
   const cfg=role==='HES'?null:await pmCfg(),acked=new Set(of('mech-ack').map(a=>a.ref));
   const alerts={
    checks:id==='005'?of('mech-chk').filter(c=>Object.values(c.result).includes('bad')&&!acked.has(c.code)).map(c=>({code:c.code,text:c.rig+' | '+c.eq+' | '+Object.entries(c.result).filter(([,v])=>v==='bad').map(([k])=>CHECKS[k]||k).join('، ')+' | '+c.note})):[],
    pm:cfg&&(worker||id==='005')?pmDue(of('mech-hrs'),pmDone(),cfg):[],
    pmDone:id==='005'?pmDone().slice(0,10).map(p=>({code:p.code,text:p.rig+' | '+p.eq+' | PM '+p.interval+'h | '+p.value})):[]};
   let wos=of('mech-wo').map(w=>({...w,state:state(w),...times(w.events,now),
    permit:role==='VIEW'&&w.rig==='BASE'&&id===((w.disc||'MECH')==='ELEC'?'006':'005')&&!!w.hazard&&!!w.loto&&!w.ptw,
    needRca:needsRca(w,w.rig,w.code,of('mech-wo')),rca:boss?w.rca:undefined,
    waiveAsk:role==='VIEW'&&id===((w.disc||'MECH')==='ELEC'?'006':'005')&&!!w.waive&&!w.waive.ok}));
   if(role==='HES')wos=wos.filter(w=>w.hazard&&!['closed','cancelled'].includes(w.state));
   // mech-c8: dated archive, text fields only
   const qs=new URL(request.url).searchParams;
   if(qs.has('from')||qs.has('to')){
    const from=qs.get('from')||'',to=qs.get('to')||'',iso=v=>/^\d{4}-\d\d-\d\d$/.test(v),within=t=>day(t)>=from&&day(t)<=to;
    if(role==='HES')return reply({error:'not_allowed'},403);
    if(!iso(from)||!iso(to)||from>to)return reply({error:'اختر من تاريخ وإلى تاريخ بشكل صحيح'},409);
    return reply({wos:wos.filter(w=>w.events.some(e=>within(e.at))),checks:of('mech-chk').filter(c=>within(c.at))},200,head);
   }
   const seen=new Set(),hours=role==='HES'?[]:of('mech-hrs').filter(h=>!seen.has(h.rig+h.eq)&&seen.add(h.rig+h.eq));
   const today=day(now),latest=new Set(),tests=of('mech-test').filter(t=>{const k=t.rig+t.type+t.eq;return !latest.has(k)&&latest.add(k);});
   if(role!=='HES'){
    alerts.tests=worker||id==='005'?tests.filter(t=>t.result==='fail'||Date.parse(t.next)-Date.parse(today)<=14*864e5).map(t=>t.rig+' | '+t.type+' '+t.eq+' | '+(t.result==='fail'?'راسب':'الاستحقاق '+t.next)):[];
    alerts.due=role==='MECH'&&!base?Object.entries({daily:1,weekly:7,monthly:30}).filter(([p,n])=>!of('mech-chk').some(c=>c.period===p&&Date.parse(today)-Date.parse(day(c.at))<n*864e5)).map(([p])=>p):[];
   }
   const fl={dl:[],pumps:[],grease:[],log:[]};
   if(worker||role==='VIEW'){
    const rev=new Set(of('mech-rev').map(r=>r.ref)),live=k=>of(k).filter(d=>!rev.has(d.code));
    const first=(list,key)=>{const s=new Set();return list.filter(d=>!s.has(key(d))&&s.add(key(d)));};
    for(const r of new Set(live('mech-dl').map(d=>d.rig))){
     const l=live('mech-dl').filter(d=>d.rig===r),cut=l.find(d=>d.t==='cut'),limit=l.find(d=>d.t==='limit')?.value??null;
     const total=Math.round(l.filter(d=>d.t==='tm'&&(!cut||d.at>cut.at)).reduce((n,d)=>n+d.value,0));
     fl.dl.push({rig:r,total,limit,warn:!!limit&&total>=limit*0.8,cut:cut?day(cut.at):null});
    }
    fl.pumps=first(live('mech-pp'),d=>[d.rig,d.eq,d.part,d.pos].join('|')).map(p=>{const cur=of('mech-hrs').find(h=>h.rig===p.rig&&h.eq===p.eq)?.value,life=cur>=p.hours?cur-p.hours:null;return {rig:p.rig,eq:p.eq,part:p.part,pos:p.pos,life,limit:p.limit,prev:p.prevLife,warn:!!p.limit&&life!==null&&life>=p.limit*0.9};});
    const key=d=>[d.rig,d.eq,d.point].join('|'),gr=live('mech-gr');
    fl.grease=first(gr.filter(d=>d.t==='point'),key).map(p=>{const last=gr.find(d=>d.t==='done'&&key(d)===key(p)),due=day(new Date(Date.parse(last?.at||p.at)+(last?p.every*864e5:0)).toISOString());return {code:p.code,rig:p.rig,eq:p.eq,point:p.point,every:p.every,lube:p.lube,last:last?day(last.at):null,due,warn:due<=day(now)};});
    fl.log=[...live('mech-dl'),...live('mech-pp'),...gr].sort((a,c)=>c.at.localeCompare(a.at)).slice(0,20).map(d=>({code:d.code,text:d.rig+' | '+day(d.at)+' | '+(d.kind==='mech-dl'?'سلك الحفر '+({tm:'Ton-Miles ',cut:'Slip-and-Cut ',limit:'الحد '}[d.t])+d.value:d.kind==='mech-pp'?d.eq+' '+d.part+' '+d.pos+' عند '+d.hours+' ساعة':d.eq+' '+d.point+(d.t==='done'?' تم التشحيم':' نقطة كل '+d.every+' يوم'))}));
   }
   return reply({fl,sheets:role==='HES'?[]:of('mech-chk').filter(c=>c.period).slice(0,12),
    handovers:['MECH','VIEW'].includes(role)?of('mech-ho').filter(h=>h.ack).slice(0,10).map(h=>({...h,addenda:of('mech-hoa').filter(a=>a.ref===h.code).reverse()})):[],jobs:role==='HES'?[]:jobs,tests:role==='HES'?[]:tests.slice(0,30),periodic:PERIODIC,role,rig,id,cfg,alerts,who:rig?rig+'-'+role:id,items:items.map(i=>[i.item_code,i.item_code+' - '+(i.name_ar||i.name_en||'')]),checks:CHECKS,hours,today:role==='HES'?[]:of('mech-chk').filter(c=>day(c.at)===day(now)),wos:wos.slice(0,60)},200,head);
  }
  const b=await request.json();
  if(role==='VIEW'&&!((b.action==='dmg-approve'&&(id==='005'||id==='006'))||(b.action==='mech-permit'&&(id==='005'||id==='006'))||(id==='005'&&['mech-pm-config','mech-pm-undo','mech-chk-ack','mech-bom','mech-cancel-ok','mech-job-ok','mech-job-lift','mech-dl-limit'].includes(b.action))))return reply({error:'read_only_code'},403);
  const ts=stamps(request),done=ok=>reply({ok},200,head),by=rig?rig+'-'+role:id,eq=clean(b.equipment,40).toUpperCase(),note=clean(b.note);
  const add=(kind,pre,data)=>call('POST','WH%20Doc',{code:pre+'-'+rig+'-'+Date.now(),kind,site:rig,status:'open',data:JSON.stringify({by,at:ts.recorded_at,...ts,...(base?{disc:role}:{}),...data})});
  const post1=(kind,pre,site,data)=>call('POST','WH%20Doc',{code:pre+'-'+site+'-'+Date.now(),kind,site,status:'open',data:JSON.stringify({by,at:now,...data})});
  if(id==='005'&&b.action==='mech-bom'){
   const qty=Number(b.qty),active=b.active!==false,old=bomNow(await bomRows()).find(r=>r.eq===eq&&r.item===b.item);
   if(!eq||!items.some(i=>i.item_code===b.item))bad('رقم الأصل وصنف ميكانيكي إلزامي');
   if(active&&!(qty>0&&qty<=1e6))bad('الكمية القياسية إلزامية');
   if(!active&&!old?.active)bad('الصنف غير موجود في BOM هذا الأصل');
   if(old&&!note)bad('سبب التعديل إلزامي');
   await post1('mech-bom','BOM','ALL',{eq,item:b.item,qty:active?qty:old.qty,active,note});return done(active?'حفظ في BOM':'عطل الصنف في BOM');
  }
  if(id==='005'&&b.action==='mech-pm-config'){
   const intervals=[...new Set(String(b.intervals??'').split(/[,،\s]+/).filter(Boolean).map(Number))].sort((a,c)=>a-c),warn=Number(b.warn);
   if(!intervals.length||intervals.length>6||!intervals.every(n=>Number.isInteger(n)&&n>0&&n<=1e5)||clean(b.warn)===''||!(warn>=0&&warn<intervals[0]))bad('الفترات أرقام صحيحة، والتنبيه المسبق أقل من أصغر فترة');
   await post1('mech-pmc','PMC','ALL',{intervals,warn});return done('حفظت فترات PM');
  }
  if(id==='005'&&b.action==='mech-pm-undo'){
   const p=pmDone().find(p=>p.code===b.code);if(!p||!note)bad('اختر القيد واكتب السبب');
   await post1('mech-pmu','PMU',p.rig,{ref:p.code,note,...(p.disc?{disc:p.disc}:{})});return done('سجل القيد العكسي');
  }
  if(id==='005'&&b.action==='mech-chk-ack'){
   const c=of('mech-chk').find(c=>c.code===b.code);
   if(!c||of('mech-ack').some(a=>a.ref===c.code))bad('التنبيه غير موجود أو مؤكد');
   await post1('mech-ack','ACK',c.rig,{ref:c.code});return done('تم الاطلاع');
  }
  if(id==='005'&&b.action==='mech-dl-limit'){
   const r=clean(b.rig,3).toUpperCase(),value=Number(b.value);
   if(!/^R(0[1-9]|1[0-2])$/.test(r)||!(value>0&&value<=1e6))bad('الحفارة والحد إلزامي');
   await post1('mech-dl','DL',r,{t:'limit',value});return done('حفظ الحد');
  }
  if(role==='MECH'&&!base&&['mech-dl-tm','mech-dl-cut'].includes(b.action)){
   const value=Number(b.value),t=b.action==='mech-dl-tm'?'tm':'cut';
   if(!(value>0&&value<=1e5)||(t==='cut'&&!note))bad(t==='tm'?'قيمة Ton-Miles إلزامية':'طول القص والملاحظة إلزاميان');
   await add('mech-dl','DL',{t,value,note});return done('سجل');
  }
  if(role==='MECH'&&!base&&b.action==='mech-pp'){
   const pos=Number(b.pos),hours=Number(b.hours),limit=clean(b.limit)===''?null:Number(b.limit);
   if(!eq||!['Liner','Piston','Valve','Seat'].includes(b.part)||!(Number.isInteger(pos)&&pos>=1&&pos<=12)||clean(b.hours)===''||!(hours>=0)||(limit!==null&&!(limit>0)))bad('المضخة والقطعة والموضع (1-12) وساعات التركيب إلزامية');
   const old=of('mech-pp').find(p=>p.eq===eq&&p.part===b.part&&p.pos===pos&&!of('mech-rev').some(r=>r.ref===p.code));
   if(old&&hours<old.hours&&!note)bad('الساعات أقل من التركيب السابق. اكتب السبب');
   await add('mech-pp','PP',{eq,part:b.part,pos,hours,limit,prevLife:old&&hours>=old.hours?hours-old.hours:null,note});return done('سجل التركيب');
  }
  if(role==='MECH'&&!base&&b.action==='mech-gr-point'){
   const point=clean(b.point,60),every=Number(b.every),lube=clean(b.lube,60);
   if(!eq||!point||!lube||!(Number.isInteger(every)&&every>=1&&every<=365))bad('المعدة والنقطة ونوع الشحم والتكرار بالأيام إلزامية');
   await add('mech-gr','GR',{t:'point',eq,point,every,lube});return done('أضيفت النقطة');
  }
  if(role==='MECH'&&!base&&b.action==='mech-gr-done'){
   const p=of('mech-gr').find(d=>d.code===b.code&&d.t==='point');if(!p)bad('النقطة غير موجودة');
   await add('mech-gr','GR',{t:'done',eq:p.eq,point:p.point,note});return done('سجل التشحيم');
  }
  if(role==='MECH'&&!base&&b.action==='mech-rev'){
   const r=['mech-dl','mech-pp','mech-gr'].flatMap(of).find(d=>d.code===b.code);
   if(!r||r.t==='limit'||!note||of('mech-rev').some(x=>x.ref===r.code))bad('اختر القيد واكتب السبب');
   await add('mech-rev','REV',{ref:r.code,note});return done('سجل القيد العكسي');
  }
  if(role==='MECH'&&!base&&b.action==='mech-ho-add'){
   const h=of('mech-ho').find(h=>h.code===b.code);if(!h||!h.ack||!note)bad('الملحق بعد تأكيد المستلم فقط، مع نص');
   await add('mech-hoa','HOA',{ref:h.code,note});return done('أضيف الملحق');
  }
  if(role==='MECH'&&!base&&b.action==='mech-pcheck'){
   const list=Object.hasOwn(PERIODIC,b.period)?PERIODIC[b.period]:bad('اختر الدورة'),result={};
   for(const k of list){const v=b.result?.[k];if(!['ok','bad','na'].includes(v))bad('أكمل كل البنود');if(v!=='na')result[k]=v;}
   if(!eq||!Object.keys(result).length)bad('المعدة وبند واحد على الأقل إلزامي');
   if(Object.values(result).includes('bad')&&!note)bad('اكتب ملاحظة للبند غير السليم');
   await add('mech-chk','CHK',{eq,period:b.period,result,note});return done('سجل الفحص الدوري');
  }
  if(role==='MECH'&&!base&&b.action==='mech-test'){
   const iso=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().startsWith(v),pressure=Number(b.pressure);
   if(!['PRV','BOP'].includes(b.type)||!eq||!iso(b.date)||!iso(b.next)||b.date>day(now)||b.next<=b.date||!(pressure>0)||!['pass','fail'].includes(b.result))bad('أكمل الحقول. التاريخ بصيغة 2026-12-30 والقادم بعده');
   const old=of('mech-test').find(t=>t.type===b.type&&t.eq===eq);
   if(old&&(b.result==='fail'||old.result==='fail'||b.date<old.date)&&!note)bad('اكتب ملاحظة (رسوب أو تصحيح)');
   await add('mech-test','TST',{type:b.type,eq,date:b.date,pressure,result:b.result,next:b.next,note,...(old?{supersedes:old.code}:{})});return done('سجل الاختبار');
  }
  if(role==='MECH'&&!base&&b.action==='mech-job'){
   if(!['stop','paper'].includes(b.type)||!eq||!note)bad('النوع والمعدة والسبب إلزامية');
   await add('mech-job','JOB',{type:b.type,eq,text:note,events:[{s:'open',at:now,by}]});
   if(b.type==='stop')for(const w of of('mech-wo').filter(w=>w.eq===eq&&!['closed','cancelled'].includes(state(w))))await change(w.code,x=>{x.ptw=null;x.loto='';x.events.push({s:state(x)==='working'?'stopped':state(x),at:now,by,note:'Stop Job: '+note});});
   return done(b.type==='stop'?'سجل Stop Job. أوقف العمل الآن':'سجل Paper Job');
  }
  if(id==='005'&&['mech-job-ok','mech-job-lift'].includes(b.action)){
   const j=jobs.find(j=>j.code===b.code),lift=b.action==='mech-job-lift';
   if(!j||j.state!==(lift?'approved':'prioritized'))bad(lift?'غير معتمد':'ينتظر أولوية TP/NTP');
   const next=lift?'lifted':b.pass?'approved':'rejected';
   if(next!=='approved'&&!note)bad('السبب إلزامي');
   await change(j.code,x=>x.events.push({s:next,at:now,by:id,note}));return done('حفظ');
  }
  if(worker&&b.action==='mech-pm-done'){
   const last=of('mech-hrs').find(h=>h.eq===eq),n=Number(b.interval),value=clean(b.value)===''?last?.value:Number(b.value);
   if(!last)bad('سجل قراءة العداد أولاً');
   if(!(await pmCfg()).intervals.includes(n)||!(value>=0&&value<=last.value))bad('اختر الفترة. القراءة لا تتجاوز آخر عداد');
   await add('mech-pmd','PMD',{eq,interval:n,value,note});return done('سجلت الصيانة الوقائية');
  }
  if(worker&&b.action==='mech-hours'){
   const value=Number(b.value);
   if(!eq||clean(b.value)===''||!(value>=0&&value<=1e7))bad('المعدة وقراءة العداد إلزامية');
   const last=of('mech-hrs').find(h=>h.eq===eq);
   if(last&&value<last.value&&!note)bad('القراءة أقل من السابقة ('+last.value+'). اكتب السبب، مثل تغيير العداد');
   await add('mech-hrs','HRS',{eq,value,prev:last?last.value:null,note});return done('سجلت القراءة');
  }
  if(worker&&b.action==='mech-check'){
   const result={};
   for(const k in CHECKS){if(!['ok','bad'].includes(b[k]))bad('أكمل كل بنود الفحص');result[k]=b[k];}
   if(!eq)bad('المعدة إلزامية');
   if(Object.values(result).includes('bad')&&!note)bad('اكتب ملاحظة للبند غير السليم');
   await add('mech-chk','CHK',{eq,result,note});return done('سجل الفحص');
  }
  if(role==='MECH'&&!base&&b.action==='mech-rigdown'){
   if(!eq||!note)bad('المعدة ووصف التوقف إلزاميان');
   if(of('mech-wo').some(w=>w.rigdown&&w.eq===eq&&!['closed','cancelled'].includes(state(w))))bad('يوجد بلاغ Rig-Down مفتوح لهذه المعدة');
   await add('mech-wo','WO',{eq,type:'CM',text:'Rig-Down: '+note,critical:true,rigdown:true,hazard:true,loto:'',ptw:null,events:[{s:'open',at:now,by}]});
   return done('سجل بلاغ Rig-Down. أبلغ أمين المخزن للصرف الطارئ');
  }
  if(worker&&b.action==='mech-wo'){
   if(!eq)bad('رقم المعدة (Equipment ID) إلزامي');
   if(!note||!['CM','PM'].includes(b.type))bad('النوع والوصف إلزاميان');
   await add('mech-wo','WO',{eq,type:b.type,text:note,hazard:b.hazard!==false,loto:'',ptw:null,events:[{s:'open',at:now,by}]});return done('فتح أمر الشغل');
  }
  const w=of('mech-wo').find(w=>w.code===b.code);if(!w)bad('أمر الشغل غير متاح لك');
  const d=await call('GET','WH%20Doc/'+enc(w.code)),x=JSON.parse(d.data),s=state(x);
  if(['closed','cancelled'].includes(s))bad('أمر الشغل منتهي');
  const event=(next,extra={})=>x.events.push({s:next,at:now,by,note,...extra});
  if(role==='VIEW'&&b.action==='dmg-approve'){
   if(id!==((x.disc||'MECH')==='ELEC'?'006':'005'))bad('ليس من تخصصك');
   if(!x.waive||x.waive.ok)bad('لا يوجد استثناء معلق');
   if(b.pass){x.waive.ok={by:id,at:now};event(s,{waive:'approved'});}
   else{if(!note)bad('سبب الرفض إلزامي');delete x.waive;event(s,{waive:'rejected'});}
  }else if(role==='VIEW'&&b.action==='mech-cancel-ok'){
   if(id!=='005'||!x.cancelAsk||x.events.some(e=>e.s==='working'))bad('لا يوجد طلب إلغاء معلق');
   if(b.pass)event('cancelled',{cancel:'approved'});else{if(!note)bad('سبب الرفض إلزامي');delete x.cancelAsk;event(s,{cancel:'rejected'});}
  }else if(role==='HES'||role==='VIEW'){
   if(role==='VIEW'&&!(x.disc&&w.rig==='BASE'&&id===(x.disc==='ELEC'?'006':'005')))bad('ليس من صلاحيتك');
   const ptwNo=clean(b.ptw,40);
   if(b.action!=='mech-permit'||!x.hazard||!x.loto||x.ptw)bad('لا يوجد طلب تصريح معلق');
   if(!ptwNo)bad('رقم التصريح PTW إلزامي');
   x.ptw={no:ptwNo,by,at:now};event(s,{ptw:ptwNo,loto:x.loto});
  }else if(b.action==='mech-loto'){
   if(!x.hazard||x.ptw||s==='working')bad('لا يلزم طلب تصريح الآن');
   if(!note)bad('اكتب نقاط العزل LOTO');
   x.loto=note;event(s,{loto:note});
  }else if(b.action==='mech-start'){
   if(s==='working')bad('العمل جار');
   if(x.hazard&&!x.ptw)bad('ممنوع البدء قبل تأكيد HES للتصريح والعزل');
   if(of('mech-job').some(j=>j.rig===w.rig&&j.eq===x.eq&&j.type==='stop'&&!off(state(j))))bad('يوجد Stop Job على هذه المعدة. ينتظر 005');
   delete x.cancelAsk;event('working');
  }else if(b.action==='mech-wait'){
   if(s!=='working'||!note)bad('الإيقاف أثناء العمل فقط، مع ذكر القطعة');
   event('waiting');x.ptw=null;x.loto=''; // new permit before resuming
  }else if(b.action==='mech-close'){
   if(s!=='working'||!note)bad('الإغلاق أثناء العمل فقط، مع وصف ما تم');
   if(needsRca(x,w.rig,w.code,of('mech-wo'))){
    const cause=clean(b.cause,300),fix=clean(b.fix,300);
    if(!cause||!fix)bad('RCA إلزامي: السبب الجذري والإجراء التصحيحي (Rig-Down أو عطل متكرر خلال 90 يوم)');
    x.rca={cause,fix,by,at:now};
   }
   const replaced=x.events.some(e=>e.s==='waiting')||of('mech-req').some(r=>r.rig===w.rig&&r.eq===x.eq&&['issue','transfer'].includes(r.type)&&r.at>=x.at&&r.result?.ok!==false);
   if(!of('mech-dmg').some(d=>d.wo===w.code)&&!x.waive?.ok){
    if(b.replaced==='yes'){
     const qty=Number(b.qty);
     if(!items.some(i=>i.item_code===b.item)||!(qty>0&&qty<=1e6))bad('اختر القطعة التالفة وكميتها');
     await add('mech-dmg','DMG',{wo:w.code,eq:x.eq,item:b.item,qty,note});
    }else if(replaced||b.replaced!=='no')bad('سجل تسليم القطعة التالفة إلى اللهيب 013، أو اطلب استثناء يعتمده مشرف التخصص (005 ميكانيكا، 006 كهرباء)');
   }
   event('closed');
  }else if(b.action==='mech-refer'){
   const img=String(b.img||'');
   if(role!=='MECH'||base||x.elec||!note)bad('السبب إلزامي والأمر غير محال من قبل');
   if(img&&(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img)||img.length>220000))bad('الصورة غير صالحة أو كبيرة');
   const photo=img?'MPH-'+rig+'-'+Date.now():'';
   if(photo)await call('POST','WH%20Doc',{code:photo,kind:'mech-photo',site:rig,status:'open',data:JSON.stringify({by,at:now,wo:w.code,img})});
   x.elec={by,at:now,note,...(photo?{photo}:{})};event(s,{note:'إحالة كهرباء: '+note});
  }else if(b.action==='dmg-waive'){
   if(!['working','waiting'].includes(s)||!note)bad('اكتب سبب الاستثناء أثناء تنفيذ الأمر');
   if(x.waive)bad('يوجد استثناء مسجل');
   x.waive={reason:note,by,at:now};event(s,{waive:'requested'});
  }else if(b.action==='mech-cancel'){
   if(x.events.some(e=>e.s==='working')||!note)bad('الإلغاء قبل بدء العمل فقط، مع السبب');
   if(!x.rigdown)event('cancelled');
   else{
    if(note.length<10)bad('اكتب سبباً واضحاً لإلغاء Rig-Down');
    const cause=clean(b.cause,300),fix=clean(b.fix,300);
    if(cause&&fix){x.rca={cause,fix,by,at:now};event('cancelled');}
    else{if(x.cancelAsk)bad('طلب الإلغاء ينتظر 005');x.cancelAsk={reason:note,by,at:now};event(s,{cancel:'requested'});}
   }
  }else bad('الإجراء غير متاح');
  await call('PUT','WH%20Doc/'+enc(w.code),{status:['closed','cancelled'].includes(state(x))?'closed':'open',data:JSON.stringify(x),modified:d.modified});
  return done('حفظ');
 }catch(e){if(post&&!e.user)await opFailed(env,request,id);return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}
