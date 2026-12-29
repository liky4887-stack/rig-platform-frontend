// Mechanic mech-b. Never writes stock moves; records are add-only.
import {stamps} from './rig-time.mjs';
import {opFailed} from './rig-ops.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent,clean=(v,n=100)=>String(v??'').replace(/\|/g,' ').trim().slice(0,n);
export async function mechb(request,env,reply,id,head){
 const post=request.method==='POST';
 try{
  const rig=id[0]==='s'?'R'+id.slice(1):id[0]==='b'?'R'+id.slice(1,3):null;
  const role=id[0]==='s'?'STORE':id[0]==='b'?{m:'MECH',e:'ELEC'}[id[3]]:{'005':'SUP','014':'FLEET','001':'VIEW','002':'VIEW'}[id];
  if(!role)return reply({error:'not_allowed'},403);
  if(new URL(request.url).searchParams.get('mechb')==='probe')return reply({ok:true},200,head);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const list=(type,fields,f=[])=>call('GET',enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(f)));
  const [raw,items,moves]=await Promise.all([
   list('WH Doc',['code','kind','site','status','data'],[['kind','in',['mech-oil','mech-req','mech-ho','mech-wo']],...(rig?[['site','=',rig]]:[])]),
   list('WH Item',['item_code','name_ar','name_en','discipline']),
   list('WH Stock Move',['name','item','qty','from_location','from_status','to_location','to_status','ref_doc','reason','reverses'])]);
  const docs=raw.filter(d=>d.site!=='BASE').map(d=>({...JSON.parse(d.data),code:d.code,kind:d.kind,rig:d.site,status:d.status})).sort((a,b)=>b.at.localeCompare(a.at));
  const of=k=>docs.filter(d=>d.kind===k),now=new Date().toISOString(),at=rig+'-MECH';
  const label=c=>{const i=items.find(x=>x.item_code===c)||{};return c+' - '+(i.name_ar||i.name_en||'')};
  const mechItems=items.filter(i=>i.discipline==='MECH');
  const back=n=>moves.reduce((s,m)=>s+(m.reverses===n?m.qty:0),0);
  const issued=c=>moves.reduce((s,m)=>s+(m.ref_doc==='ISSUE'&&m.item===c&&m.from_location===at?m.qty:0),0);
  const loans=moves.filter(m=>m.ref_doc==='CUSTODY'&&m.from_location===at&&!back(m.name));
  const lent=c=>moves.filter(m=>m.ref_doc==='CUSTODY'&&m.from_location===at&&m.item===c).length;
  const stock=c=>moves.reduce((n,m)=>m.item!==c?n:n+(m.to_location===at&&m.to_status==='Unrestricted'?m.qty:0)-(m.from_location===at&&m.from_status==='Unrestricted'?m.qty:0),0);
  const state=x=>x.events.at(-1).s,wos=of('mech-wo').filter(w=>!['closed','cancelled'].includes(state(w)));
  const summary=()=>{const t=w=>w.eq+': '+w.text;return {open:wos.map(t),waiting:wos.filter(w=>state(w)==='waiting').map(t),ptw:wos.filter(w=>w.hazard&&!w.ptw&&state(w)!=='working').map(t),
   critical:[...wos.filter(w=>w.critical).map(t),...of('mech-oil').filter(o=>state(o)==='critical').map(o=>o.eq+': عينة '+o.no+' حرجة')]}};
  if(!post){
   const oil=role==='STORE'||role==='ELEC'?[]:of('mech-oil').map(o=>({...o,state:state(o)}));
   const mine=role==='MECH';
   const bom={};if(mine)for(const r of of('mech-req'))if(r.item&&r.eq)(bom[r.eq]??=new Set()).add(r.item);
   if(mine){const seen=new Set(),ok={};
    for(const r of (await list('WH Doc',['data'],[['kind','=','mech-bom']])).map(x=>JSON.parse(x.data)).sort((a,b)=>b.at.localeCompare(a.at))){const k=r.eq+'|'+r.item;if(seen.has(k))continue;seen.add(k);if(r.active)(ok[r.eq]??=new Set()).add(r.item);}
    Object.assign(bom,ok);} // approved BOM replaces history-based suggestions
   return reply({role,who:rig?rig+'-'+role:id,rig,rigdowns:role==='STORE'||role==='SUP'?wos.filter(w=>w.rigdown).map(w=>w.rig+' | '+w.eq+': '+w.text):[],oil:oil.slice(0,60),
    reqs:mine||role==='STORE'?of('mech-req').slice(0,40).map(r=>({...r,text:label(r.item)+' × '+r.qty})):[],
    handovers:['MECH','SUP','VIEW'].includes(role)?of('mech-ho').slice(0,20):[],
    wos:role==='STORE'||role==='FLEET'?[]:wos.filter(w=>role!=='ELEC'||w.elec).map(w=>({code:w.code,rig:w.rig,eq:w.eq,text:w.text,critical:!!w.critical,elec:w.elec||null})),
    items:mine?mechItems.map(i=>[i.item_code,label(i.item_code)]):[],
    bom:Object.fromEntries(Object.entries(bom).map(([k,v])=>[k,[...v]])),
    loans:mine?loans.map(m=>[m.name,label(m.item)+' × '+m.qty]):[],
    issues:mine?moves.filter(m=>m.ref_doc==='ISSUE'&&m.from_location===at&&m.qty>back(m.name)).map(m=>[m.name,label(m.item)+' | '+m.reason]):[]},200,head);
  }
  const b=await request.json(),done=ok=>reply({ok},200,head),by=rig?rig+'-'+role:id,note=clean(b.note),eq=clean(b.equipment,40).toUpperCase(),qty=Number(b.qty);
  const ts=stamps(request),stamp={by,at:ts.recorded_at,...ts,...(b.taken?{taken:clean(b.taken,30)}:{})};
  const add=(kind,pre,data,site=rig)=>call('POST','WH%20Doc',{code:pre+'-'+site+'-'+Date.now(),kind,site,status:'open',data:JSON.stringify({...stamp,...data})});
  const change=async(x,fn,status='open')=>{const d=await call('GET','WH%20Doc/'+enc(x.code)),v=JSON.parse(d.data);fn(v);await call('PUT','WH%20Doc/'+enc(x.code),{status,data:JSON.stringify(v),modified:d.modified});};
  const find=k=>of(k).find(x=>x.code===b.code)||bad('السجل غير متاح لك');
  const a=b.action;
  if(a==='mech-oil'&&role==='MECH'){
   const no=clean(b.no,30),oil=clean(b.oil,40),hours=Number(b.hours);
   if(!eq||!no||!oil||!(hours>=0)||clean(b.hours)==='')bad('المعدة ونوع الزيت والساعات ورقم العينة إلزامية');
   if(of('mech-oil').some(o=>o.no===no))bad('رقم العينة مستعمل');
   await add('mech-oil','OIL',{eq,oil,hours,no,events:[{s:'taken',by,at:now,note}]});return done('سجلت العينة');
  }
  if(a==='oil-step'){
   const o=find('mech-oil'),s=state(o),next=b.next;
   const allowed=(role==='FLEET'&&((s==='taken'&&next==='sent')||(s==='sent'&&next==='lab')))||(role==='SUP'&&s==='lab'&&['normal','warning','critical'].includes(next));
   if(!allowed)bad('الخطوة غير متاحة لك');
   if(role==='SUP'&&!note)bad('اكتب مرجع المختبر والتوصية');
   await change(o,v=>v.events.push({s:next,by,at:now,note}),['normal','warning','critical'].includes(next)?'closed':'open');return done('حفظ');
  }
  if(a==='oil-wo'&&(role==='MECH'||role==='SUP')){
   const o=find('mech-oil');if(!['warning','critical'].includes(state(o))||o.wo)bad('لا يلزم أمر جديد');
   await change(o,v=>v.wo=true,'closed');
   await add('mech-wo','WO',{eq:o.eq,type:'CM',text:'نتيجة عينة '+o.no,critical:state(o)==='critical',hazard:true,loto:'',ptw:null,events:[{s:'open',at:now,by}]},o.rig);return done('فتح أمر الصيانة');
  }
  if(a==='wo-critical'&&role==='MECH'){
   const w=find('mech-wo');if(!note||w.critical)bad('اكتب السبب');
   await change(w,v=>{v.critical=true;v.events.push({s:state(v),by,at:now,note:'حرج: '+note})});return done('علم كعطل حرج');
  }
  if(a==='wo-elec'&&role==='MECH'){
   const w=find('mech-wo');if(!note||w.elec||!wos.includes(w))bad('السبب إلزامي والأمر غير محال من قبل');
   await change(w,v=>{v.elec={by,at:now,note};v.events.push({s:state(v),by,at:now,note:'إحالة كهرباء: '+note})});return done('أحيل إلى '+rig+'-ELEC');
  }
  if(a==='elec-ack'&&role==='ELEC'){
   const w=find('mech-wo');if(!w.elec||w.elec.ack)bad('لا يوجد استلام مطلوب');
   await change(w,v=>{v.elec.ack={by,at:now,note};v.events.push({s:state(v),by,at:now,note:'استلمته الكهرباء'})});return done('سجل الاستلام');
  }
  if(a==='mech-part'&&role==='MECH'){
   if(!mechItems.some(i=>i.item_code===b.item)||!(qty>0&&qty<=1e6)||!eq||!note)bad('المعدة والصنف والكمية والسبب إلزامية');
   if(stock(b.item)>=qty){await add('mech-req','REQ',{type:'issue',item:b.item,qty,eq,note,base:issued(b.item)});return done('مسار أ: الطلب عند أمين مخزن الحفارة');}
   await call('POST','WH%20Transfer',{rig,state:'Requested',requested_by:at,equipment_id:eq,reason:(b.item+' x '+qty+' | '+eq+' | '+note).slice(0,140),lines:[{item:b.item,qty_requested:qty}]});
   await add('mech-req','REQ',{type:'transfer',item:b.item,qty,eq,note});return done('مسار ب: رفع إلى 005 ثم 013');
  }
  if(a==='mech-ask'&&role==='MECH'){
   let data;
   if(b.type==='tool'&&mechItems.some(i=>i.item_code===b.item)&&qty>0)data={item:b.item,qty,base:lent(b.item)};
   if(b.type==='toolback'){const l=loans.find(m=>m.name===b.move);if(l)data={item:l.item,qty:l.qty,move:l.name,base:0};}
   if(b.type==='return'){const m=moves.find(m=>m.name===b.move&&m.ref_doc==='ISSUE'&&m.from_location===at),w=of('mech-wo').find(w=>w.code===b.wo);
    if(m&&w&&qty>0&&qty<=m.qty-back(m.name))data={item:m.item,qty,move:m.name,base:back(m.name),wo:w.code,eq:w.eq};}
   if(!data||!note)bad('أكمل الحقول والسبب');
   await add('mech-req','REQ',{type:b.type,note,...data});return done('أرسل لأمين المخزن');
  }
  if((a==='req-done'||a==='req-reject')&&role==='STORE'){
   const r=find('mech-req');if(r.status!=='open'||r.type==='transfer')bad('الطلب غير معلق');
   if(a==='req-reject'&&!note)bad('سبب الرفض إلزامي');
   if(a==='req-done'){
    const ok=r.type==='issue'?issued(r.item)>=r.base+r.qty:r.type==='tool'?lent(r.item)>r.base:r.type==='return'?back(r.move)>=r.base+r.qty:back(r.move)>0;
    if(!ok)bad('لا توجد حركة في المخزن. سجلها أولاً في '+(r.type==='issue'?'/store':'/parts'));
   }
   await change(r,v=>v.result={ok:a==='req-done',by,at:now,note},'closed');return done('حفظ');
  }
  if(a==='ho-new'&&role==='MECH'){
   const name=clean(b.name,40);if(!name)bad('اسم المسلم إلزامي');
   if(of('mech-ho').some(h=>h.status==='open'))bad('يوجد تسليم لم يؤكد بعد');
   const hrs=(await list('WH Doc',['data'],[['kind','=','mech-hrs'],['site','=',rig]])).map(x=>JSON.parse(x.data)).sort((a,b)=>b.at.localeCompare(a.at)),seen=new Set();
   const block=(title,l)=>title+': '+(l.join('، ')||'لا يوجد');
   const auto=[block('ساعات التشغيل',hrs.filter(h=>!seen.has(h.eq)&&seen.add(h.eq)).map(h=>h.eq+' '+h.value)),
    block('عينات معلقة',of('mech-oil').filter(o=>['taken','sent','lab'].includes(state(o))).map(o=>o.eq+' '+o.no)),
    block('عهد مستعارة',loans.map(m=>label(m.item)+' × '+m.qty)),
    block('PTW/LOTO سارية',wos.filter(w=>w.ptw||w.loto).map(w=>w.eq+' '+(w.ptw?'PTW '+w.ptw.no:'بانتظار PTW')+' عزل '+w.loto))].join('\n');
   await add('mech-ho','HO',{from:name,note:[note,auto].filter(Boolean).join('\n'),...summary()});return done('سجل التسليم');
  }
  if(a==='ho-ack'&&role==='MECH'){
   const h=find('mech-ho'),name=clean(b.name,40);
   if(h.status!=='open')bad('مؤكد من قبل ولا يعدل');
   if(!name||name===h.from)bad('اسم المستلم إلزامي ويختلف عن المسلم');
   await change(h,v=>v.ack={name,at:now,note},'closed');return done('تم الاستلام');
  }
  bad('الإجراء غير متاح');
 }catch(e){if(post&&!e.user)await opFailed(env,request,id);return e.user?reply({error:e.message},409):reply({error:post?'write_failed_check_log':'erp_unavailable'},503);}
}
