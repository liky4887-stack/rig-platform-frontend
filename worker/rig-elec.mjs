// Electrical checklists. All records are add-only.
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=200)=>String(v??'').trim().slice(0,n);
const RIGS=Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0'));
const num=(k,label,min,max)=>({k,label,t:'num',min,max});
const ok=(k,label)=>({k,label,t:'ok'});
export const LISTS={
 D:{name:'يومي',hours:24,items:[num('load','فرق تقاسم الأحمال %',0,10),num('hz','التردد Hz',59,61),num('volt','الجهد V',570,630),num('wtemp','حرارة الملفات C',0,120),{k:'fault',label:'أكواد أعطال SCR/VFD (اكتب لا يوجد)',t:'fault'},num('rtemp','حرارة غرفة SCR/VFD C',10,27),ok('ac','تكييف الغرفة'),num('press','ضغط الغرفة Pa',25,500),ok('light','الإنارة العامة'),ok('emlight','إنارة الطوارئ'),ok('console','حساسات Driller Console')]},
 W:{name:'أسبوعي',hours:168,items:[ok('stby','المولد الاحتياطي تحت الحمل'),num('ats','زمن تحويل ATS ثانية',0,10),ok('cable','كابلات القدرة'),ok('gland','Explosion-Proof Glands'),ok('ups','UPS'),num('batt','صحة البطاريات %',80,100),ok('fans','مراوح وفلاتر تبريد المحركات'),ok('heater','سخانات منع الرطوبة'),ok('spares','القطع الكهربائية الحرجة فوق الحد الأدنى')]},
 M:{name:'شهري',hours:720,items:[num('hot','Thermography فرق Hot Spot C',0,15),num('megger','Megger IR ميغا أوم',100,1000000),num('earth','مقاومة التأريض أوم',0,4),ok('arrest','مانعات الصواعق'),ok('relay','معايرة Protection Relays'),num('rcd','زمن فصل RCD/GFCI ملي ثانية',1,200)]},
 BD:{name:'BASE يومي',base:true,hours:24,items:[num('trtemp','حرارة المحولات C',0,90),num('load','حمل المولدات الثابتة %',0,80),num('volt','الجهد V',380,420),num('hz','التردد Hz',49,51),ok('panels','لوحات الورش'),ok('light','الإنارة والطوارئ'),ok('hvac','التكييف الصناعي'),{k:'fault',label:'إنذارات اللوحات (اكتب لا يوجد)',t:'fault'}]},
 BW:{name:'BASE أسبوعي',base:true,hours:168,items:[ok('stby','المولد الاحتياطي تحت الحمل'),num('ats','زمن تحويل ATS ثانية',0,10),ok('ups','UPS والبطاريات'),ok('gland','الكابلات والـGlands'),ok('filters','فلاتر ومراوح التكييف')]},
 BM:{name:'BASE شهري',base:true,hours:720,items:[num('hot','Thermography فرق Hot Spot C',0,15),num('megger','Megger IR ميغا أوم',100,1000000),num('earth','مقاومة التأريض أوم',0,4),ok('arrest','مانعات الصواعق'),ok('relay','معايرة Protection Relays'),ok('troil','زيت المحولات')]},
 C:{name:'كهرباء وتكييف المخيم',hours:168,items:[ok('cpanel','لوحات المخيم'),ok('cearth','تأريض الكرفانات'),ok('crcd','قواطع RCD بالمخيم'),ok('cac','تكييف المخيم'),ok('clight','إنارة المخيم والطوارئ')]}
};
const LIVE=12*36e5;
// work order state is replayed from its add-only events
function fold(wo,evs,paper){
 const x={state:'open',loto:null,hes:null,lead:null,energized:false,work:0,wait:0,events:evs,part:null,rca:''};
 let from=0,mode=null;
 for(const e of evs){
  const t=Date.parse(e.at);
  if(['start','resume','wait','stop','close'].includes(e.e)){if(mode==='work')x.work+=t-from;if(mode==='wait')x.wait+=t-from;mode=e.e==='start'||e.e==='resume'?'work':e.e==='wait'?'wait':null;from=t;}
  if(e.e==='loto'){x.loto=e;x.hes=x.lead=null;x.energized=false;}
  if(e.e==='base-ok')x.hes=x.lead=e; if(e.e==='hes')x.hes=e; if(e.e==='lead')x.lead=e;
  if(e.e==='start'||e.e==='resume')x.state='working';
  if(e.e==='wait')x.state='waiting';
  if(e.e==='stop'){x.state='stopped';x.hes=x.lead=null;}
  if(e.e==='energize'){x.energized=true;x.loto=x.hes=x.lead=null;}
  if(e.e==='close'){x.state=e.part?.kind==='exception'||wo.rig==='BASE'?'pending006':'closed';x.part=e.part;x.rca=e.rca||'';}
  if(e.e==='waive')x.state='closed';
 }
 x.eq=wo.eq||evs.find(v=>v.e==='close'&&v.eq)?.eq||'';
 x.paper=paper&&evs.some(e=>e.e==='paper-ok')?paper.ptw:null;
 x.work=Math.round(x.work/36e4)/10;x.wait=Math.round(x.wait/36e4)/10;
 return x;
}
const fresh=a=>!!a&&Date.now()-Date.parse(a.at)<LIVE;
export async function elec(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  const base=id==='xe',role=base?'ELEC':id[0]==='b'?{e:'ELEC',h:'HES',t:'TP',n:'NTP'}[id[3]]:null,rig=base?'BASE':role?'R'+id.slice(1,3):null;
  const worker=role==='ELEC',boss=id==='006',view=id==='005',mgmt=id==='001'||id==='002',lead=role==='TP'||role==='NTP';
  if(!role&&!boss&&!view&&!mgmt)return reply({error:'not_allowed'},403);
  const me=rig?rig+'-'+role:id,params=new URL(request.url).searchParams;
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok){const e=Error('erp '+r.status);e.status=r.status;throw e;}
   return (await r.json()).data;
  };
  const list=async(kinds,site)=>(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["code","kind","site","data"]')+'&filters='+enc(JSON.stringify([['kind','in',kinds],...(site?[['site','=',site]]:[])])))).map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site}));
  // a duplicate code means the same key was already written
  const add=async(code,kind,site,data)=>{try{await call('POST','WH%20Doc',{code,kind,site,data:JSON.stringify(data)});return true;}catch(e){if(e.status===409)return false;throw e;}};
  const [docs,cfgs]=await Promise.all([list(['elec-rec','elec-wo','elec-act','elec-ev','elec-event','elec-paper','elec-bom','elec-ho','elec-hoa'],rig),list(['elec-cfg'])]);
  const cfg=cfgs.sort((a,b)=>b.at.localeCompare(a.at))[0]||{limits:{},hours:{}};
  const lists=Object.fromEntries(Object.entries(LISTS).map(([l,v])=>[l,{name:v.name,base:!!v.base,hours:cfg.hours[l]||v.hours,items:v.items.map(i=>({...i,...cfg.limits[l+'.'+i.k]}))}]));
  const acts=ref=>docs.filter(d=>d.kind==='elec-act'&&d.ref===ref).sort((a,b)=>a.at.localeCompare(b.at));
  const voided=ref=>acts(ref).some(a=>a.act==='void');
  const recs=docs.filter(d=>d.kind==='elec-rec').sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at));
  const shape=d=>({...d,acts:acts(d.code),voided:voided(d.code),approved:acts(d.code).some(a=>a.act==='approve'),rejected:acts(d.code).some(a=>a.act==='reject')});
  const evsOf=w=>docs.filter(d=>d.kind==='elec-ev'&&d.ref===w).sort((a,b)=>a.seq-b.seq);
  const paperOf=w=>docs.filter(d=>d.kind==='elec-paper'&&d.wo===w).sort((a,b)=>b.at.localeCompare(a.at))[0];
  const orders=docs.filter(d=>d.kind==='elec-wo').sort((a,b)=>b.at.localeCompare(a.at)).map(w=>{
   const s=shape(w),p=paperOf(w.code),draft=!!w.ref&&!w.event;
   return {...s,...fold(w,evsOf(w.code),p),draft,hazard:w.hazard!==false,hasPaper:!!p,paperText:p?p.ptw+' | '+p.signers+' | إعادة الطاقة '+p.reenergized:''};
  });
  const repeat=w=>!!w.eq&&orders.some(o=>o.code!==w.code&&!o.voided&&o.rig===w.rig&&o.eq===w.eq&&o.type!=='PM'&&o.at<w.at&&Date.parse(w.at)-Date.parse(o.at)<=90*864e5);
  const events=docs.filter(d=>d.kind==='elec-event').sort((a,b)=>b.at.localeCompare(a.at)).map(e=>{const w=orders.find(o=>o.event===e.code);return {...e,closed:!!w&&w.state==='closed',rca:w?w.rca:''};});
  const open=events.filter(e=>!e.closed).length;
  if(params.get('elec')==='probe')return reply({ok:true,alerts:worker?0:open},200,head);
  if(!post&&params.get('elec')==='alerts')return boss||mgmt?reply({events:events.filter(e=>!e.closed)},200,head):reply({error:'not_allowed'},403);
  if(!post&&params.get('elec')==='paper'){const p=paperOf(params.get('wo'));return p?reply({img:p.photo},200,head):reply({error:'not_found'},404);}
  if(!post&&!worker&&!boss&&!view){
   return reply({id,rig,role,events:[...events.filter(e=>!e.closed),...events.filter(e=>e.closed).slice(0,30)],orders:mgmt?[]:orders.filter(o=>o.hazard&&o.state!=='closed'&&!o.voided),lists:{},records:[],overdue:[],mech:[],refs:[],assets:[],items:[]},200,head);
  }
  const onSite=(s,v)=>!!v.base===(s==='BASE');
  const lastRec=(site,l)=>recs.find(r=>r.rig===site&&r.list===l&&!voided(r.code));
  const lateLists=site=>Object.entries(lists).filter(([l,v])=>onSite(site,v)).filter(([l,v])=>{const r=lastRec(site,l);return !r||Date.now()-Date.parse(r.recorded_at)>v.hours*36e5;});
  const latest=(site,k)=>{for(const r of recs)if(r.rig===site&&!voided(r.code)&&r.values[k]!==undefined)return {v:r.values[k],r};return null;};
  // shift handover is computed here, the user only adds a note
  const summary=site=>{const wos=orders.filter(o=>o.rig===site&&!o.voided&&o.state!=='closed'&&!o.rejected),t=o=>(o.eq||'')+' '+o.text;
   return {open:wos.map(t),loto:wos.filter(o=>o.loto).map(o=>t(o)+' | قفل '+o.loto.lock+': '+o.loto.points),waiting:wos.filter(o=>o.state==='waiting').map(t),overdue:lateLists(site).map(([,v])=>v.name),
    loads:['load','volt','hz'].map(k=>[k,latest(site,k)]).filter(x=>x[1]).map(([k,x])=>k+' = '+x.v+' ('+x.r.recorded_at.slice(0,16)+')'),
    alarms:[latest(site,'fault')].filter(x=>x&&x.v!=='لا يوجد').map(x=>x.v+' ('+x.r.recorded_at.slice(0,16)+')')};};
  const handovers=()=>docs.filter(d=>d.kind==='elec-ho').sort((a,b)=>b.at.localeCompare(a.at)).slice(0,10).map(h=>({...h,ack:docs.find(d=>d.code==='ELHK-'+h.code)||null,addenda:docs.filter(d=>d.kind==='elec-hoa'&&d.ref===h.code&&d.code!=='ELHK-'+h.code).sort((a,b)=>a.at.localeCompare(b.at))}));
  // 006 only: per site comparison, safety priorities, approvals oldest first
  const board=async()=>{
   const [moves,parts]=await Promise.all([call('GET','WH%20Stock%20Move?limit_page_length=0&fields='+enc('["item","qty","from_location","from_status","to_location","to_status"]')),call('GET','WH%20Item?limit_page_length=0&fields='+enc('["item_code","discipline"]'))]);
   const elecItems=new Set(parts.filter(i=>i.discipline==='ELEC').map(i=>i.item_code)),alerts=[];
   const onHand=(item,at)=>moves.reduce((n,m)=>m.item!==item?n:n+(m.to_location===at&&m.to_status==='Unrestricted'?m.qty:0)-(m.from_location===at&&m.from_status==='Unrestricted'?m.qty:0),0);
   const sites=[...RIGS,'BASE'].map(site=>{
    const late=lateLists(site),wos=orders.filter(o=>o.rig===site&&!o.voided),done=wos.filter(o=>o.state==='closed'),avg=k=>done.length?Math.round(done.reduce((n,o)=>n+o[k],0)/done.length*10)/10:null;
    for(const [k,label] of [['hot','Hot Spot'],['megger','فشل Megger'],['earth','فشل التأريض'],['relay','Relay'],['ats','ATS'],['ups','UPS']]){
     const x=latest(site,k);if(!x)continue;const list=lists[x.r.list],i=list.items.find(i=>i.k===k);
     if(i.t==='num'?x.v<i.min||x.v>i.max:x.v==='bad')alerts.push(site+' | '+label+' = '+x.v);
     if(['relay','ats','ups'].includes(k)&&late.some(([l])=>l===x.r.list))alerts.push(site+' | تأخر فحص '+label);
    }
    for(const [item,min] of Object.entries({...cfg.mins,...cfg.siteMins?.[site]})){const have=onHand(item,(site==='BASE'?'LAHIB':site)+'-ELEC');if(elecItems.has(item)&&have<min)alerts.push(site+' | نقص قطعة حرجة '+item+': '+have+' من '+min);}
    const seen=docs.filter(d=>d.rig===site).map(d=>d.synced_at||d.at).sort().at(-1);
    return {site,blackouts:events.filter(e=>e.rig===site&&e.type==='blackout').length,rigdowns:events.filter(e=>e.rig===site&&e.type==='rigdown').length,overdue:late.length,mttr:avg('work'),waiting:avg('wait'),sync:seen||null};
   });
   // repeat faults: same equipment, 2 or more non-PM orders within 90 days of the latest, latest within 90 days
   const faults={},D90=90*864e5;
   for(const o of orders)if(o.eq&&!o.voided&&!o.rejected&&o.type!=='PM')(faults[o.rig+'|'+o.eq]??=[]).push(o);
   const repeats=Object.values(faults).map(all=>{const last=all[0],r=all.filter(o=>Date.parse(last.at)-Date.parse(o.at)<=D90);
    return {rig:last.rig,eq:last.eq,count:r.length,last:last.at,rca:r.filter(o=>o.rca).map(o=>o.rca),noRca:r.filter(o=>!o.rca).length};}).filter(x=>x.count>1&&Date.now()-Date.parse(x.last)<=D90).sort((a,b)=>b.count-a.count||b.last.localeCompare(a.last));
   const live=orders.filter(o=>!o.voided&&o.state!=='closed'&&!o.rejected);
   const priority=[...['blackout','rigdown'].flatMap(t=>events.filter(e=>!e.closed&&e.type===t).map(e=>e.rig+' | '+(t==='blackout'?'Blackout':'Rig-Down')+' | '+(e.eq||'')+' '+e.text+' | '+e.at.slice(0,16))),
    ...live.filter(o=>o.loto).map(o=>o.rig+' | LOTO '+o.loto.lock+' | '+(o.eq||'')+' '+o.text)];
   const approvals=[
    ...live.filter(o=>o.draft&&!o.approved).map(o=>({ref:o.code,kind:'act',at:o.at,text:o.rig+' | مسودة أمر | '+o.text})),
    ...recs.filter(r=>!acts(r.code).length).map(r=>({ref:r.code,kind:'act',at:r.recorded_at,text:r.rig+' | '+lists[r.list].name+(r.flags.length?' | '+r.flags.join('، '):'')})),
    ...live.filter(o=>o.state==='pending006').map(o=>({ref:o.code,kind:'waive',at:o.events.at(-1).at,text:o.rig+' | إغلاق ينتظرك | '+o.text+(o.part?.why?' | '+o.part.why:'')})),
    ...live.filter(o=>o.rig==='BASE'&&o.loto&&!o.hes).map(o=>({ref:o.code,kind:'base',at:o.loto.at,text:'BASE | تصريح عمل وعزل | قفل '+o.loto.lock+' | '+o.text}))
   ].sort((a,b)=>a.at.localeCompare(b.at));
   return {sites,alerts,priority,repeats,approvals:approvals.slice(0,80),mins:cfg.mins||{},siteMins:cfg.siteMins||{}};
  };
  if(!post){
   // elec-g: dated archive for ELEC (own site), 006 and 005. No stock or price data.
   if(params.has('from')||params.has('to')){
    const from=params.get('from')||'',to=params.get('to')||'',iso=v=>/^\d{4}-\d\d-\d\d$/.test(v),within=t=>{const d=new Date(Date.parse(t)+72e5).toISOString().slice(0,10);return d>=from&&d<=to;};
    if(!iso(from)||!iso(to)||from>to)bad('اختر من تاريخ وإلى تاريخ بشكل صحيح');
    const hit=o=>within(o.at)||o.events.some(v=>within(v.at)),wos=orders.filter(hit);
    return reply({orders:wos,records:recs.filter(r=>within(r.recorded_at)).map(shape),events:events.filter(e=>within(e.at)||wos.some(o=>o.event===e.code))},200,head);
   }
   const items=(await call('GET','WH%20Item?limit_page_length=0&fields='+enc('["item_code","name_ar","discipline"]'))).filter(i=>i.discipline==='ELEC').map(i=>[i.item_code,i.item_code+' - '+(i.name_ar||'')]);
   // referrals from the mechanic of the same rig
   const refs=worker?(await list(['mech-wo'],rig)).filter(m=>m.elec).map(m=>({eq:m.eq,text:m.text,note:m.elec.note,photo:m.elec.photo||''})):[];
   const bom={};for(const x of docs.filter(d=>d.kind==='elec-bom').sort((a,b)=>a.at.localeCompare(b.at)))bom[x.rig+'|'+x.eq+'|'+x.item]=x;
   const keys=[...new Set([...orders.filter(o=>o.eq&&!o.voided).map(o=>o.rig+'|'+o.eq),...Object.keys(bom).map(k=>k.split('|').slice(0,2).join('|'))])];
   const avg=a=>a.length?Math.round(a.reduce((n,v)=>n+v,0)/a.length*10)/10:null;
   const assets=keys.map(k=>{const [r,eq]=k.split('|'),all=orders.filter(o=>o.rig===r&&o.eq===eq&&!o.voided),done=all.filter(o=>o.state==='closed'),fails=all.filter(o=>o.type!=='PM').map(o=>Date.parse(o.at)).sort((a,b)=>a-b);
    return {rig:r,eq,orders:all.length,mttr:avg(done.map(o=>o.work)),waiting:avg(done.map(o=>o.wait)),mtbf:avg(fails.slice(1).map((t,i)=>(t-fails[i])/36e5)),
     bom:Object.values(bom).filter(x=>x.rig===r&&x.eq===eq&&x.qty>0).map(x=>x.item+' × '+x.qty),history:all.slice(0,8).map(o=>o.at.slice(0,10)+' '+o.text+(o.rca?' | RCA: '+o.rca:''))};});
   const sites=rig?[rig]:[...RIGS,'BASE'],previous={},overdue=[];
   for(const s of sites)for(const [l,v] of Object.entries(lists).filter(([,v])=>onSite(s,v))){
    const mine=recs.filter(r=>r.rig===s&&r.list===l&&!voided(r.code));
    if(!mine[0]||Date.now()-Date.parse(mine[0].recorded_at)>v.hours*36e5)overdue.push(s+' '+v.name);
    if(rig)for(const i of v.items){const r=mine.find(r=>r.values[i.k]!==undefined);if(r)previous[l+'.'+i.k]=r.values[i.k]+' ('+r.recorded_at.slice(0,10)+')';}
   }
   const mech=boss?(await list(['mech-wo','mech-hrs','mech-chk'])).sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,60).map(m=>[m.rig,m.kind,m.eq||'',m.type||'',m.text||m.note||m.value||'',String(m.at||'').slice(0,16)].join(' | ')):[];
   return reply({id,rig,role,boss,draft:worker?summary(rig):null,handovers:handovers(),board:boss?await board():null,lists:Object.fromEntries(Object.entries(lists).filter(([,v])=>!rig||onSite(rig,v))),previous,overdue,mech,records:recs.slice(0,60).map(shape),orders:orders.slice(0,60).map(o=>({...o,needRca:!!o.event||repeat(o)})),events:[...events.filter(e=>!e.closed),...events.filter(e=>e.closed).slice(0,30)],refs,assets,items},200,head);
  }
  if(view)return reply({error:'read_only_code'},403);
  const b=await request.json(),now=new Date().toISOString(),done=m=>reply({ok:m},200,head),op=clean(b.op,40);
  if(!/^[A-Za-z0-9-]{8,40}$/.test(op))bad('معرف العملية ناقص');
  if(b.action==='elec-check'&&worker){
   if(b.rig!==rig)bad('هذه القائمة لحفارة أخرى');
   const v=lists[b.list];if(!v||!onSite(rig,v))bad('قائمة غير معروفة');
   const values={},flags=[],note=clean(b.note);
   for(const i of v.items){
    const x=clean(b.values?.[i.k],80);if(!x)bad('أكمل: '+i.label);
    if(i.t==='num'){const n=Number(x);if(!Number.isFinite(n))bad('رقم غير صحيح: '+i.label);values[i.k]=n;if(n<i.min||n>i.max)flags.push(i.label+' = '+n+' (الحد '+i.min+' - '+i.max+')');}
    else if(i.t==='ok'){if(x!=='ok'&&x!=='bad')bad('اختر: '+i.label);values[i.k]=x;if(x==='bad')flags.push(i.label+' غير سليم');}
    else{values[i.k]=x;if(x!=='لا يوجد')flags.push(i.label+': '+x);}
   }
   // device time is kept, sync time is set here
   const t=Date.parse(b.recorded_at);
   if(!(t<=Date.now()+3e5&&t>Date.now()-30*864e5))bad('وقت التسجيل غير مقبول، راجع ساعة الجهاز');
   const code='EL-'+rig+'-'+op;
   const fresh=await add(code,'elec-rec',rig,{list:b.list,values,flags,note,by:rig+'-ELEC',recorded_at:new Date(t).toISOString(),synced_at:now,at:now});
   // written even on a repeat, so a draft lost to a dropped connection is restored
   if(flags.length)await add('ELW-'+rig+'-'+op,'elec-wo',rig,{ref:code,text:flags.join('، '),at:now});
   return done(!fresh?'مسجلة من قبل':flags.length?'سجلت، وفتحت مسودة أمر شغل: '+flags.length+' خارج الحد':'سجلت القائمة');
  }
  if(b.action==='elec-act'&&(worker||boss)){
   const d=docs.find(d=>d.code===b.ref&&d.kind!=='elec-act'),note=clean(b.note),act=b.act;
   if(!d||voided(d.code))bad('السجل غير متاح');
   if(!['approve','reject','void'].includes(act))bad('إجراء غير معروف');
   const decided=acts(d.code).some(a=>a.act!=='void');
   if(act!=='void'&&(!boss||decided))bad('الاعتماد لـ 006 مرة واحدة');
   if(act==='void'&&!boss&&(d.kind!=='elec-rec'||decided))bad('بعد الاعتماد العكس لـ 006 فقط');
   if(act!=='approve'&&!note)bad('السبب إلزامي');
   await add('ELX-'+(act==='void'?'V-':'D-')+d.code,'elec-act',d.rig,{ref:d.code,act,note,by:rig?rig+'-ELEC':id,at:now});
   return done(act==='approve'?'اعتمد':act==='reject'?'رفض':'سجل القيد العكسي');
  }
  if(b.action==='elec-limit'&&boss){
   const [l,k]=clean(b.item).split('.'),i=lists[l]?.items.find(i=>i.k===k),hours=Number(b.hours);
   const next={limits:{...cfg.limits},hours:{...cfg.hours},mins:cfg.mins,siteMins:cfg.siteMins,by:id,at:now};
   if(b.hours){if(!lists[l]||!(hours>=1&&hours<=2160))bad('فترة غير صحيحة');next.hours[l]=hours;}
   else{const min=Number(b.min),max=Number(b.max);if(i?.t!=='num'||b.min===''||b.max===''||!(min<=max))bad('حد غير صحيح');next.limits[l+'.'+k]={min,max};}
   await add('ELCFG-'+op,'elec-cfg','ALL',next);return done('حفظ الإعداد');
  }
  const eq=clean(b.equipment,40).toUpperCase(),note=clean(b.note);
  const when=v=>{const t=Date.parse(v);if(!(t<=Date.now()+3e5&&t>Date.now()-30*864e5))bad('وقت التسجيل غير مقبول');return new Date(t).toISOString();};
  if(b.action==='elec-event'&&worker){
   if(b.rig!==rig||!['blackout','rigdown'].includes(b.type))bad('بلاغ غير صحيح');
   const code='ELE-'+rig+'-'+op,label=b.type==='blackout'?'Blackout':'Rig-Down',at=when(b.recorded_at);
   await add(code,'elec-event',rig,{type:b.type,eq,text:note,by:me,at,recorded_at:at,synced_at:now});
   await add('ELW-'+rig+'-'+op,'elec-wo',rig,{event:code,type:b.type.toUpperCase(),eq,text:label+(note?': '+note:''),hazard:true,at});
   return done('أرسل بلاغ '+label+'. اتصل بالراديو/الهاتف أيضاً');
  }
  if(b.action==='elec-open'&&worker){
   if(!eq)bad('رقم المعدة (Equipment ID) إلزامي');if(!note||!['CM','PM'].includes(b.type))bad('النوع والوصف إلزاميان');
   await add('ELW-'+rig+'-'+op,'elec-wo',rig,{type:b.type,eq,text:note,hazard:!!b.hazard,at:now});return done('فتح أمر الشغل');
  }
  if(b.action==='elec-bom'&&boss){
   const r=clean(b.rig,3),item=clean(b.item,60),qty=Number(b.qty);
   if(![...RIGS,'BASE'].includes(r)||!eq||!item||b.qty===''||!(qty>=0))bad('الحفارة والمعدة والصنف والكمية إلزامية');
   await add('ELB-'+r+'-'+op,'elec-bom',r,{eq,item,qty,by:id,at:now});return done('حفظ BOM');
  }
  if(b.action==='elec-min'&&boss){
   const site=clean(b.site,4),item=clean(b.item,60),min=Number(b.min);if(![...RIGS,'BASE'].includes(site)||!item||b.min===''||!(min>=0))bad('الموقع والصنف والحد إلزامية');
   await add('ELCFG-'+op,'elec-cfg','ALL',{limits:cfg.limits,hours:cfg.hours,mins:cfg.mins,siteMins:{...cfg.siteMins,[site]:{...cfg.siteMins?.[site],[item]:min}},by:id,at:now});return done('حفظ حد القطعة');
  }
  if(b.action==='elec-ho'&&worker){
   const from=clean(b.name,40);if(!from)bad('اسم المسلم إلزامي');
   if(docs.some(d=>d.kind==='elec-ho'&&!docs.some(k=>k.code==='ELHK-'+d.code)))bad('يوجد تسليم لم يؤكد');
   await add('ELH-'+rig+'-'+op,'elec-ho',rig,{from,note,by:me,at:now,...summary(rig)});return done('سجل التسليم');
  }
  if((b.action==='elec-ho-ack'||b.action==='elec-ho-add')&&worker){
   const h=docs.find(d=>d.kind==='elec-ho'&&d.code===b.ref);if(!h)bad('التسليم غير موجود');
   const ack=b.action==='elec-ho-ack',name=clean(b.name,40);
   if(!name||(ack&&name===h.from))bad('اسم المستلم إلزامي ويختلف عن المسلم');
   if(!ack&&!note)bad('اكتب الإضافة');
   if(!await add(ack?'ELHK-'+h.code:'ELHA-'+rig+'-'+op,'elec-hoa',rig,{ref:h.code,name,note,by:me,at:now}))bad('مؤكد من قبل');
   return done(ack?'تم الاستلام':'أضيف الملحق');
  }
  const w=orders.find(o=>o.code===b.ref);if(!w||w.voided)bad('أمر الشغل غير متاح');
  if(b.action==='elec-paper'&&worker){
   const img=String(b.photo||''),ptw=clean(b.ptw,40),signers=clean(b.signers,100);
   if(!w.event||!w.event.startsWith('ELE-')||docs.find(d=>d.code===w.event)?.type!=='blackout')bad('التصريح الورقي لأوامر Blackout فقط');
   if(!ptw||!signers||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img)||img.length>220000)bad('رقم التصريح والموقعين وصورة صغيرة إلزامية');
   await add('ELP-'+w.rig+'-'+op,'elec-paper',w.rig,{wo:w.code,ptw,signers,reenergized:when(b.reenergized),photo:img,by:me,at:now});
   return done('رفع التصريح الورقي، ينتظر تأكيد HES');
  }
  if(b.action!=='elec-wo'||w.state==='closed')bad('الإجراء غير متاح');
  const e=b.step,x=w,extra={};
  const gate=!x.hazard||x.paper||(x.loto&&fresh(x.hes)&&fresh(x.lead));
  if(x.draft&&!x.approved)bad('المسودة تنتظر اعتماد 006');
  if(e==='loto'&&worker){
   const lock=clean(b.lock,30),points=clean(b.points,200);
   if(!x.hazard||x.state==='working'||x.state==='pending006')bad('لا يلزم عزل الآن');
   if(!lock||!points||b.tbt!==true)bad('رقم القفل ونقاط العزل واختبار Test-Before-Touch إلزامية');
   Object.assign(extra,{lock,points,tbt:true});
  }else if((e==='hes'&&role==='HES')||(e==='lead'&&lead)){
   if(!x.loto)bad('لا يوجد سجل LOTO للتأكيد');
  }else if(e==='base-ok'&&boss){
   if(x.rig!=='BASE'||!x.loto||x.hes)bad('لا يوجد تصريح BASE معلق');
  }else if(e==='paper-ok'&&role==='HES'){
   if(!x.hasPaper||x.paper)bad('لا يوجد تصريح ورقي معلق');
  }else if(e==='start'&&worker){
   if(x.state!=='open')bad('بدأ من قبل');if(!gate)bad(x.rig==='BASE'?'ممنوع البدء: LOTO ثم تصريح 006':'ممنوع البدء: LOTO ثم تأكيد HES و TP/NTP خلال 12 ساعة');
  }else if(e==='resume'&&worker){
   if(!['waiting','stopped'].includes(x.state))bad('لا يوجد إيقاف');
   if(!gate)bad(x.rig==='BASE'?'يلزم تصريح 006 ساري':x.state==='stopped'?'الاستئناف بعد Stop Job يحتاج موافقة HES و TP/NTP':'التصريح منتهي: أعد LOTO والتأكيدات');
  }else if(e==='wait'&&worker){
   if(x.state!=='working'||!note)bad('أثناء العمل فقط، مع القطعة المنتظرة');
  }else if(e==='stop'&&(worker||lead||role==='HES')){
   if(!['working','waiting'].includes(x.state)||!note)bad('اكتب سبب الإيقاف');
  }else if(e==='energize'&&worker){
   if(!x.loto||x.state!=='working')bad('إعادة الطاقة أثناء العمل وبعد العزل فقط');
  }else if(e==='close'&&worker){
   if(x.state!=='working'||!note)bad('الإغلاق أثناء العمل، مع وصف ما تم');
   if(x.hazard&&!x.energized&&!x.paper)bad('سجل وقت إعادة الطاقة Re-energize أولاً');
   if(!x.eq){if(!eq)bad('رقم المعدة (Equipment ID) إلزامي للإغلاق');x.eq=eq;extra.eq=eq;}
   const rca=clean(b.rca,300);if((x.event||repeat(x))&&!rca)bad('RCA إلزامي (Blackout / Rig-Down / عطل متكرر)');
   const kind=b.part;if(!['none','replaced','exception'].includes(kind))bad('حدد حالة القطعة المستبدلة');
   const part={kind};
   if(kind==='replaced'&&x.rig==='BASE'){
    const item=clean(b.item,60),qty=Number(b.qty);if(!item||!(qty>0))bad('الصنف أو الكمية غير صحيحة');
    Object.assign(part,{item,qty,to:'013 (بدون قيد مخزني)'});
   }else if(kind==='replaced'){
    const item=clean(b.item,60),qty=Number(b.qty);
    const i=await call('GET','WH%20Item/'+enc(item));if(i.discipline!=='ELEC'||!(qty>0&&qty<=1e4))bad('الصنف أو الكمية غير صحيحة');
    Object.assign(part,{item,qty});
    const had=await call('GET','WH%20Stock%20Move?limit_page_length=1&filters='+enc(JSON.stringify([['ref_doc','=',x.code]])));
    if(!had.length)await call('POST','WH%20Stock%20Move',{item,qty,to_location:x.rig+'-SCRAP_TEMP',to_status:'Blocked',ref_doc:x.code,actor:me,reason:(me+' | '+(x.eq||'')+' | تالفة للشحن إلى 013').slice(0,140)});
   }
   if(kind==='exception'){part.why=clean(b.why);if(!part.why)bad('سبب الاستثناء إلزامي');}
   Object.assign(extra,{part,rca});
  }else if(e==='waive'&&boss){
   if(x.state!=='pending006')bad('لا يوجد استثناء معلق');
  }else bad('الخطوة ليست من صلاحيتك');
  const seq=x.events.length+1;
  if(!await add('ELV-'+x.code+'-'+seq,'elec-ev',x.rig,{ref:x.code,seq,e,note,by:me,at:now,...extra}))bad('تغير الأمر للتو، حدث الصفحة');
  return done('سجلت الخطوة');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_retry':'erp_unavailable'},503);}
}
