// POB and PPE (?site), alerts (?alerts), printable forms (?print).
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=80)=>String(v??'').replace(/\|/g,' ').trim().slice(0,n);
const day=(add=0)=>new Date(Date.now()+72e5+add*864e5).toISOString().slice(0,10);
export async function site(request,env,reply,id,head){
 try{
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
    const code='POB-'+rig+'-'+day(),data=JSON.stringify({count:n,by:rig+'-HES',log:[...(today?.log||[]),new Date().toISOString().slice(11,16)+'Z = '+n]});
    if(today)await call('PUT','WH%20Doc/'+enc(code),{data});else await call('POST','WH%20Doc',{code,kind:'pob',site:rig,data});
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
