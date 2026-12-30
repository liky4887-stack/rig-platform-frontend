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
  if(e.e==='hes')x.hes=e; if(e.e==='lead')x.lead=e;
  if(e.e==='start'||e.e==='resume')x.state='working';
  if(e.e==='wait')x.state='waiting';
  if(e.e==='stop'){x.state='stopped';x.hes=x.lead=null;}
  if(e.e==='energize'){x.energized=true;x.loto=x.hes=x.lead=null;}
  if(e.e==='close'){x.state=e.part?.kind==='exception'?'pending006':'closed';x.part=e.part;x.rca=e.rca||'';}
  if(e.e==='waive')x.state='closed';
 }
 x.paper=paper&&evs.some(e=>e.e==='paper-ok')?paper.ptw:null;
 x.work=Math.round(x.work/36e4)/10;x.wait=Math.round(x.wait/36e4)/10;
 return x;
}
const fresh=a=>!!a&&Date.now()-Date.parse(a.at)<LIVE;
export async function elec(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  const role=id[0]==='b'?{e:'ELEC',h:'HES',t:'TP',n:'NTP'}[id[3]]:null,rig=role?'R'+id.slice(1,3):null;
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
  const [docs,cfgs]=await Promise.all([list(['elec-rec','elec-wo','elec-act','elec-ev','elec-event','elec-paper','elec-bom'],rig),list(['elec-cfg'])]);
  const cfg=cfgs.sort((a,b)=>b.at.localeCompare(a.at))[0]||{limits:{},hours:{}};
  const lists=Object.fromEntries(Object.entries(LISTS).map(([l,v])=>[l,{name:v.name,hours:cfg.hours[l]||v.hours,items:v.items.map(i=>({...i,...cfg.limits[l+'.'+i.k]}))}]));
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
  if(!post&&params.get('elec')==='paper'){const p=paperOf(params.get('wo'));return p?reply({img:p.photo},200,head):reply({error:'not_found'},404);}
  if(!post&&!worker&&!boss&&!view){
   return reply({id,rig,role,events:events.slice(0,30),orders:mgmt?[]:orders.filter(o=>o.hazard&&o.state!=='closed'&&!o.voided),lists:{},records:[],overdue:[],mech:[],refs:[],assets:[],items:[]},200,head);
  }
  if(!post){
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
   for(const s of sites)for(const [l,v] of Object.entries(lists)){
    const mine=recs.filter(r=>r.rig===s&&r.list===l&&!voided(r.code));
    if(!mine[0]||Date.now()-Date.parse(mine[0].recorded_at)>v.hours*36e5)overdue.push(s+' '+v.name);
    if(rig)for(const i of v.items){const r=mine.find(r=>r.values[i.k]!==undefined);if(r)previous[l+'.'+i.k]=r.values[i.k]+' ('+r.recorded_at.slice(0,10)+')';}
   }
   const mech=boss?(await list(['mech-wo','mech-hrs','mech-chk'])).sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,60).map(m=>[m.rig,m.kind,m.eq||'',m.type||'',m.text||m.note||m.value||'',String(m.at||'').slice(0,16)].join(' | ')):[];
   return reply({id,rig,role,boss,lists,previous,overdue,mech,records:recs.slice(0,60).map(shape),orders:orders.slice(0,60).map(o=>({...o,needRca:!!o.event||repeat(o)})),events:events.slice(0,30),refs,assets,items},200,head);
  }
  if(view)return reply({error:'read_only_code'},403);
  const b=await request.json(),now=new Date().toISOString(),done=m=>reply({ok:m},200,head),op=clean(b.op,40);
  if(!/^[A-Za-z0-9-]{8,40}$/.test(op))bad('معرف العملية ناقص');
  if(b.action==='elec-check'&&worker){
   if(b.rig!==rig)bad('هذه القائمة لحفارة أخرى');
   const v=lists[b.list];if(!v)bad('قائمة غير معروفة');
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
   const next={limits:{...cfg.limits},hours:{...cfg.hours},by:id,at:now};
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
   if(!eq||!note||!['CM','PM'].includes(b.type))bad('المعدة والنوع والوصف إلزامية');
   await add('ELW-'+rig+'-'+op,'elec-wo',rig,{type:b.type,eq,text:note,hazard:!!b.hazard,at:now});return done('فتح أمر الشغل');
  }
  if(b.action==='elec-bom'&&boss){
   const r=clean(b.rig,3),item=clean(b.item,60),qty=Number(b.qty);
   if(!RIGS.includes(r)||!eq||!item||b.qty===''||!(qty>=0))bad('الحفارة والمعدة والصنف والكمية إلزامية');
   await add('ELB-'+r+'-'+op,'elec-bom',r,{eq,item,qty,by:id,at:now});return done('حفظ BOM');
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
  }else if(e==='paper-ok'&&role==='HES'){
   if(!x.hasPaper||x.paper)bad('لا يوجد تصريح ورقي معلق');
  }else if(e==='start'&&worker){
   if(x.state!=='open')bad('بدأ من قبل');if(!gate)bad('ممنوع البدء: LOTO ثم تأكيد HES و TP/NTP خلال 12 ساعة');
  }else if(e==='resume'&&worker){
   if(!['waiting','stopped'].includes(x.state))bad('لا يوجد إيقاف');
   if(!gate)bad(x.state==='stopped'?'الاستئناف بعد Stop Job يحتاج موافقة HES و TP/NTP':'التصريح منتهي: أعد LOTO والتأكيدات');
  }else if(e==='wait'&&worker){
   if(x.state!=='working'||!note)bad('أثناء العمل فقط، مع القطعة المنتظرة');
  }else if(e==='stop'&&(worker||lead||role==='HES')){
   if(!['working','waiting'].includes(x.state)||!note)bad('اكتب سبب الإيقاف');
  }else if(e==='energize'&&worker){
   if(!x.loto||x.state!=='working')bad('إعادة الطاقة أثناء العمل وبعد العزل فقط');
  }else if(e==='close'&&worker){
   if(x.state!=='working'||!note)bad('الإغلاق أثناء العمل، مع وصف ما تم');
   if(x.hazard&&!x.energized&&!x.paper)bad('سجل وقت إعادة الطاقة Re-energize أولاً');
   const rca=clean(b.rca,300);if((x.event||repeat(x))&&!rca)bad('RCA إلزامي (Blackout / Rig-Down / عطل متكرر)');
   const kind=b.part;if(!['none','replaced','exception'].includes(kind))bad('حدد حالة القطعة المستبدلة');
   const part={kind};
   if(kind==='replaced'){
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
