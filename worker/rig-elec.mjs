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
export async function elec(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  const rig=id[0]==='b'&&id[3]==='e'?'R'+id.slice(1,3):null,boss=id==='006',view=id==='005';
  if(!rig&&!boss&&!view)return reply({error:'not_allowed'},403);
  if(new URL(request.url).searchParams.get('elec')==='probe')return reply({ok:true},200,head);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok){const e=Error('erp '+r.status);e.status=r.status;throw e;}
   return (await r.json()).data;
  };
  const list=async(kinds,site)=>(await call('GET','WH%20Doc?limit_page_length=0&fields='+enc('["code","kind","site","data"]')+'&filters='+enc(JSON.stringify([['kind','in',kinds],...(site?[['site','=',site]]:[])])))).map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site}));
  // a duplicate code means the same key was already written
  const add=async(code,kind,site,data)=>{try{await call('POST','WH%20Doc',{code,kind,site,data:JSON.stringify(data)});return true;}catch(e){if(e.status===409)return false;throw e;}};
  const [docs,cfgs]=await Promise.all([list(['elec-rec','elec-wo','elec-act'],rig),list(['elec-cfg'])]);
  const cfg=cfgs.sort((a,b)=>b.at.localeCompare(a.at))[0]||{limits:{},hours:{}};
  const lists=Object.fromEntries(Object.entries(LISTS).map(([l,v])=>[l,{name:v.name,hours:cfg.hours[l]||v.hours,items:v.items.map(i=>({...i,...cfg.limits[l+'.'+i.k]}))}]));
  const acts=ref=>docs.filter(d=>d.kind==='elec-act'&&d.ref===ref).sort((a,b)=>a.at.localeCompare(b.at));
  const voided=ref=>acts(ref).some(a=>a.act==='void');
  const recs=docs.filter(d=>d.kind==='elec-rec').sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at));
  const shape=d=>({...d,acts:acts(d.code),voided:voided(d.code),approved:acts(d.code).some(a=>a.act==='approve'),rejected:acts(d.code).some(a=>a.act==='reject')});
  if(!post){
   const sites=rig?[rig]:[...RIGS,'BASE'],previous={},overdue=[];
   for(const s of sites)for(const [l,v] of Object.entries(lists)){
    const mine=recs.filter(r=>r.rig===s&&r.list===l&&!voided(r.code));
    if(!mine[0]||Date.now()-Date.parse(mine[0].recorded_at)>v.hours*36e5)overdue.push(s+' '+v.name);
    if(rig)for(const i of v.items){const r=mine.find(r=>r.values[i.k]!==undefined);if(r)previous[l+'.'+i.k]=r.values[i.k]+' ('+r.recorded_at.slice(0,10)+')';}
   }
   const mech=boss?(await list(['mech-wo','mech-hrs','mech-chk'])).sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,60).map(m=>[m.rig,m.kind,m.eq||'',m.type||'',m.text||m.note||m.value||'',String(m.at||'').slice(0,16)].join(' | ')):[];
   return reply({id,rig,boss,lists,previous,overdue,mech,records:recs.slice(0,60).map(shape),orders:docs.filter(d=>d.kind==='elec-wo').sort((a,b)=>b.at.localeCompare(a.at)).slice(0,60).map(shape)},200,head);
  }
  if(view)return reply({error:'read_only_code'},403);
  const b=await request.json(),now=new Date().toISOString(),done=m=>reply({ok:m},200,head),op=clean(b.op,40);
  if(!/^[A-Za-z0-9-]{8,40}$/.test(op))bad('معرف العملية ناقص');
  if(b.action==='elec-check'&&rig){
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
  if(b.action==='elec-act'){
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
  bad('الإجراء غير متاح');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:post?'write_failed_retry':'erp_unavailable'},503);}
}
