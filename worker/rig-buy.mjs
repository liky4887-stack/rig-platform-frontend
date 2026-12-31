// Purchasing: PR (013) > approvals (001+002) > PO (015) > GRN (013) > QI (005/006/016).
import {stock} from './rig-stock.mjs';
import {stamps} from './rig-time.mjs';
import {opFailed} from './rig-ops.mjs';
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const TECH={'005':'MECH','006':'ELEC','016':'CAMP','014':'FLEET'};
const INSPECT={'005':['MECH','FLEET'],'006':['ELEC'],'016':['CAMP'],'014':['FLEET'],'001':['PPE'],'002':['PPE']};
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=80)=>String(v??'').trim().slice(0,n);
// an issued order that is still open after its delivery date (Libya time)
export const overduePOs=(prs,label)=>{const today=new Date(Date.now()+72e5).toISOString().slice(0,10);
 return prs.filter(p=>p.po?.date&&p.po.date<today&&(p.status==='ordered'||p.pendingAmend)).map(p=>({code:p.code,no:p.po.no||p.code,supplier:p.po.supplier,date:p.po.date,days:Math.round((Date.parse(today)-Date.parse(p.po.date))/864e5),item:label(p.item),rest:p.qty-p.received-(p.credited||0)}));};
const TERMS=['cash','net30','net60','transfer'];
const libDay=v=>new Date(Date.parse(v)+72e5).toISOString().slice(0,10); // Libya date
const grnLines=p=>(p.log||[]).map(l=>l.match(/^(\S+) \S+ GRN سليم (\d+(?:\.\d+)?) معيب (\d+(?:\.\d+)?)$/)).filter(Boolean).map(m=>({day:libDay(m[1]),good:Number(m[2]),defect:Number(m[3])}));
// On-time: completed orders delivered by the first promised date; open orders already past it count as late.
// QI pass: by quantity, net of reversed receipts and of lots still waiting for inspection.
export function supplierRatings(prs,moves,today){
 const out={};
 for(const p of prs.filter(p=>p.po)){
  const s=out[p.po.sid||p.po.supplier]??={done:0,onTime:0,late:0,delivered:0,rejected:0},lines=grnLines(p),due=p.versions?.[0]?.date||p.po.date;
  if(p.status==='closed'&&!p.forced&&lines.length){s.done++;if(lines.at(-1).day<=due)s.onTime++;}
  else if(p.status!=='cancelled'&&due<today&&(p.status==='ordered'||p.forced))s.late++;
  const mine=moves.filter(m=>m.ref_doc===p.code),undone=mine.filter(m=>m.reverses&&!m.to_location).reduce((n,m)=>n+m.qty,0);
  const pending=mine.filter(m=>!m.from_location&&m.to_status==='Quality Inspection'&&!moves.some(x=>x.ref_doc==='QI:'+m.name||x.reverses===m.name)).reduce((n,m)=>n+m.qty,0);
  s.delivered+=Math.max(0,lines.reduce((n,l)=>n+l.good+l.defect,0)-undone-pending);
  s.rejected+=mine.filter(m=>m.to_location==='LAHIB-SCRAP'&&m.to_status==='Warranty RTV'&&String(m.reason).startsWith('GRN|')).reduce((n,m)=>n+m.qty,0);
 }
 const pct=(a,b)=>b?Math.round(a/b*100):null;
 return Object.fromEntries(Object.entries(out).map(([k,s])=>[k,{done:s.done,onTime:pct(s.onTime,s.done+s.late),qi:pct(Math.max(0,s.delivered-s.rejected),s.delivered)}]));
}
// Committed = orders issued, by PO month. Received = net received value, split over the months of its GRNs.
export function spendRows(prs,catOf){
 const rows={},add=(month,supplier,cat,k,v)=>{const r=rows[month+'|'+supplier+'|'+cat]??={month,supplier,cat,committed:0,received:0};r[k]+=v;};
 for(const p of prs){
  if(!p.po||!(p.status==='ordered'||p.status==='closed'||p.pendingAmend))continue;
  const prev=p.pendingAmend?p.versions?.at(-1):null,price=prev?prev.price:p.po.price,qty=prev?prev.qty:p.qty;
  const stamp=p.po.recorded_at||(p.log||[]).find(l=>/^\S+ \S+ PO /.test(l))?.split(' ')[0];if(!stamp)continue;
  const sup=p.po.supplier,cat=catOf(p.item),month=libDay(stamp).slice(0,7),got=p.received||0;
  add(month,sup,cat,'committed',price*(p.forced?got:qty));
  const lines=grnLines(p),good=lines.reduce((n,l)=>n+l.good,0);
  if(good)for(const l of lines)add(l.day.slice(0,7),sup,cat,'received',price*got*l.good/good);
  else if(got)add(month,sup,cat,'received',price*got);
 }
 return Object.values(rows).map(r=>({...r,committed:Math.round(r.committed*100)/100,received:Math.round(r.received*100)/100})).sort((a,b)=>b.month.localeCompare(a.month)||b.committed-a.committed);
}
export async function buy(request,env,reply,id,head){
 let releasable=false;
 try{
  const post=request.method==='POST',wh=id==='013',pur=id==='015',boss=id==='001'||id==='002',tech=TECH[id];
  if(!wh&&!pur&&!boss&&!tech)return reply({error:'not_allowed'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const list=(type,fields,filters=[])=>call('GET',enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(filters)));
  const [items,moves,docs]=await Promise.all([
   list('WH Item',['item_code','name_ar','name_en','discipline','has_serial','has_batch','bin','reorder_point','max_stock']),
   list('WH Stock Move',['name','item','qty','from_location','from_status','to_location','to_status','ref_doc','reverses','reason']),
   list('WH Doc',['code','kind','status','data'],[['kind','in',['pr','price','cfg','supplier','po-no']]])]);
  const item=c=>items.find(i=>i.item_code===c)||bad('صنف غير معروف');
  const label=c=>{const i=items.find(x=>x.item_code===c)||{};return c+' - '+(i.name_ar||i.name_en||'')};
  const kindOf=c=>item(c).discipline==='PPE'?'CAMP':item(c).discipline;
  const doc=code=>docs.find(d=>d.code===code),json=d=>d?JSON.parse(d.data):{};
  const price=c=>json(doc('P-'+c)).price||0,ceiling=json(doc('CFG')).pr||10000;
  // no ceiling or no price means both approvals
  const over=v=>!ceiling||!v||v>ceiling;
  const prs=docs.filter(d=>d.kind==='pr').map(d=>({code:d.code,status:d.status,...json(d)}));
  const qi=moves.filter(m=>!m.from_location&&m.to_status==='Quality Inspection'&&!moves.some(x=>x.ref_doc==='QI:'+m.name||x.reverses===m.name)&&(wh||(INSPECT[id]||[]).includes(item(m.item).discipline)));
  const surplus=c=>{const k=kindOf(c);return ['LAHIB',...Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0'))].map(s=>({site:s,qty:moves.reduce((n,m)=>m.item!==c?n:n+(m.to_location===s+'-'+k&&m.to_status==='Unrestricted'?m.qty:0)-(m.from_location===s+'-'+k&&m.from_status==='Unrestricted'?m.qty:0),0)})).filter(x=>x.qty>0);};
  const waiting=wh?(await Promise.all((await list('WH Transfer',['name'],[['state','in',['In Transit','Received','Disputed','Closed']]])).slice(-80).map(t=>call('GET','WH%20Transfer/'+enc(t.name))))).filter(t=>t.lines.length===1&&t.lines[0].remainder==='Purchase'):[];
  // buy-b: supplier register and quotes. Contacts are for 015 / 001 / 002 only.
  const CATS={mech:'قطع ميكانيكية',elec:'قطع كهربائية',safety:'سلامة',camp:'مخيم',general:'عام'};
  const sups=docs.filter(d=>d.kind==='supplier').map(d=>({code:d.code,...json(d)})).sort((a,b)=>a.name.localeCompare(b.name));
  const liveQ=p=>(p.quotes||[]).filter(q=>!q.voided);
  // items at or below the reorder point at the central store, with no PR / PO still open
  const balance=(c,status)=>{const loc='LAHIB-'+kindOf(c);return moves.reduce((n,m)=>m.item!==c?n:n+(m.to_location===loc&&m.to_status===status?m.qty:0)-(m.from_location===loc&&m.from_status===status?m.qty:0),0);};
  const suggest=()=>items.filter(i=>i.reorder_point>0&&!prs.some(p=>p.item===i.item_code&&!['closed','cancelled'].includes(p.status)))
   .map(i=>({code:i.item_code,label:label(i.item_code),qty:balance(i.item_code,'Unrestricted'),point:i.reorder_point,qiQty:balance(i.item_code,'Quality Inspection'),max:i.max_stock||0}))
   .filter(x=>x.qty<=x.point).map(x=>({...x,need:Math.max(1,(x.max>x.point?x.max:x.point)-x.qty-x.qiQty)}));
  if(!post&&new URL(request.url).searchParams.get('report')==='spend'){
   if(!pur&&!boss)return reply({error:'not_allowed'},403);
   const CAT={MECH:'ميكانيكا',ELEC:'كهرباء',CAMP:'مخيم',PPE:'سلامة PPE',FLEET:'نقل'};
   return reply({rows:spendRows(prs,c=>{const d=items.find(i=>i.item_code===c)?.discipline;return CAT[d]||d||'غير محدد';})},200,head);
  }

  if(!post){
   const ratings=pur||boss?supplierRatings(prs,moves,libDay(new Date().toISOString())):{};
   const rows=(tech?[]:prs).map(p=>({...p,label:label(p.item),over:over(p.value)})).reverse();
   return reply({role:id,rows,overdue:tech?[]:overduePOs(prs,label),cats:CATS,suppliers:pur||boss?sups.map(({log,...s})=>({...s,rating:ratings[s.code]||ratings[s.name]||null})):[],
    suggest:wh||pur?suggest():[],
    items:wh?items.map(i=>({code:i.item_code,label:label(i.item_code),serial:!!i.has_serial,batch:!!i.has_batch})):[],
    waiting:waiting.map(t=>({name:t.name,rig:t.rig,item:t.lines[0].item,label:label(t.lines[0].item),qty:t.lines[0].qty_requested-t.lines[0].qty_sent})),
    qi:wh||INSPECT[id]?qi.map(m=>({name:m.name,label:label(m.item),qty:m.qty,ref:m.ref_doc})):[],
    undo:wh?moves.filter(m=>!m.from_location&&!m.reverses&&String(m.ref_doc).startsWith('PR-')&&!String(m.reason).startsWith('GRN|')&&!item(m.item).has_serial&&!moves.some(x=>x.reverses===m.name||x.ref_doc==='QI:'+m.name)).map(m=>({name:m.name,label:label(m.item)+' × '+m.qty+' | '+m.ref_doc})):[]},200,head);
  }
  // buy-a: splitting = the 7 day total of one item (PR ids carry their time) passes the ceiling
  const week=(c,value,skip)=>{const rows=prs.filter(p=>p.item===c&&p.code!==skip&&p.status!=='cancelled'&&p.status!=='draft'&&Date.now()-(p.submittedAt||Number(p.code.slice(3)))<7*864e5),total=rows.reduce((n,p)=>n+(p.value||0),value);return rows.length&&total>ceiling?Math.round(total):0;};
  // ledger totals already received against a PR, used to resume a half finished GRN
  const got=code=>moves.reduce((s,m)=>{if(!m.from_location&&m.ref_doc===code)s[String(m.reason).startsWith('GRN|')?1:0]+=m.qty;return s;},[0,0]);
  const idle=p=>{if(p.pendingAmend)bad('تعديل أمر الشراء ينتظر 001 و002');if(p.grn)bad('يوجد استلام GRN غير مكتمل: سليم '+p.grn.good+' معيب '+p.grn.defect+'. أكمله أولاً');};
  const poNumber=async pr=>{const had=docs.find(d=>d.kind==='po-no'&&json(d).pr===pr);if(had)return had.code;
   const year=new Date(Date.now()+72e5).getUTCFullYear();let n=docs.filter(d=>d.kind==='po-no'&&d.code.startsWith('PO-'+year+'-')).length;
   for(let i=0;i<20;i++){const code='PO-'+year+'-'+String(++n).padStart(4,'0');try{await call('POST','WH%20Doc',{code,kind:'po-no',data:JSON.stringify({pr})});return code;}catch(e){if(e.message!=='erp 409')throw e;}}
   throw Error('po number');};
  const b=await request.json(),done=ok=>reply({ok},200,head),qty=Number(b.qty),note=clean(b.note),now=new Date().toISOString().slice(0,19)+'Z';
  const move=m=>call('POST','WH%20Stock%20Move',{actor:id,...m});
  const load=async code=>{const d=await call('GET','WH%20Doc/'+enc(clean(code)));if(d.kind!=='pr')bad('الطلب غير موجود');return {d,p:JSON.parse(d.data)};};
  const save=(x,status,what)=>{x.p.log=[...(x.p.log||[]),now+' '+id+' '+what];return call('PUT','WH%20Doc/'+enc(x.d.code),{status,data:JSON.stringify(x.p),modified:x.d.modified});};
  if(b.action==='pr-new'&&wh){
   const t=b.transfer?waiting.find(t=>t.name===b.transfer):null;if(b.transfer&&!t)bad('الطلب لم يعد بانتظار الشراء');
   const prior=t&&prs.find(p=>p.transfer===t.name&&p.status!=='cancelled');
   if(prior){await call('PUT','WH%20Transfer/'+enc(t.name),{modified:t.modified,lines:[{...t.lines[0],remainder:'Closed',note:prior.code}]});return done('الطلب مفتوح من قبل: '+prior.code);}
   const c=item(t?t.lines[0].item:clean(b.item)).item_code,n=t?t.lines[0].qty_requested-t.lines[0].qty_sent:qty;
   if(!(n>0&&n<=1e6)||!note)bad('الكمية والسبب إلزاميان');
   const found=surplus(c);if(found.length&&!b.ack)bad('SURPLUS: يوجد فائض: '+found.map(x=>x.site+' = '+x.qty).join('، '));
   const value=price(c)*n,split=week(c,value),need=!!b.exceptional||over(value)||!!split,code='PR-'+Date.now();
   await call('POST','WH%20Doc',{code,kind:'pr',status:need?'approval':'open',data:JSON.stringify({item:c,qty:n,note:note+(split?' | ⚠ تجزئة محتملة: مجموع 7 أيام '+split:''),...(t?{transfer:t.name}:{}),...(split?{split}:{}),by:id,exceptional:!!b.exceptional,value,approvals:[],received:0,defective:0,log:[now+' '+id+' فتح PR'+(found.length?' رغم الفائض':'')]})});
   if(t)await call('PUT','WH%20Transfer/'+enc(t.name),{modified:t.modified,lines:[{...t.lines[0],remainder:'Closed',note:code}]});
   return done(code+(need?' ينتظر 002 و001':' أرسل إلى 015'));
  }
  if(b.action==='pr-draft'&&(wh||pur)){
   const s=suggest().find(x=>x.code===b.item);if(!s)bad('الصنف لم يعد ضمن الاقتراحات أو عليه طلب مفتوح');
   const n=clean(b.qty)===''?s.need:qty;if(!(n>0&&n<=1e6))bad('الكمية غير صحيحة');
   const code='PR-'+Date.now();
   await call('POST','WH%20Doc',{code,kind:'pr',status:'draft',data:JSON.stringify({item:s.code,qty:n,note:'اقتراح حد الطلب: الرصيد '+s.qty+' / الحد '+s.point,by:id,value:price(s.code)*n,approvals:[],received:0,defective:0,...stamps(request),log:[now+' '+id+' مسودة PR من حد الطلب']})});
   return done(code+' مسودة، تنتظر مراجعة 013');
  }
  if(b.action==='pr-submit'&&wh){
   const x=await load(b.code);if(x.d.status!=='draft')bad('ليست مسودة');
   const n=clean(b.qty)===''?x.p.qty:qty;if(!(n>0&&n<=1e6))bad('الكمية غير صحيحة');
   const found=surplus(x.p.item);if(found.length&&!b.ack)bad('SURPLUS: يوجد فائض: '+found.map(y=>y.site+' = '+y.qty).join('، '));
   const value=price(x.p.item)*n,split=week(x.p.item,value,x.d.code),need=over(value)||!!split;
   x.p.qty=n;x.p.value=value;x.p.submittedAt=Date.now();if(split){x.p.split=split;x.p.note+=' | ⚠ تجزئة محتملة: مجموع 7 أيام '+split;}
   await save(x,need?'approval':'open','إرسال المسودة'+(found.length?' رغم الفائض':''));
   return done(need?'ينتظر 002 و001':'أرسل إلى 015');
  }
  const at=()=>({by:id,...stamps(request)}),op=String(request.headers.get('X-Op-Id')||'');
  if(b.action==='sup-save'&&pur){
   const name=clean(b.name),data={name,cat:b.cat,phone:clean(b.phone,30),email:clean(b.email,80),status:b.status==='stopped'?'stopped':'active',note:clean(b.note,200)};
   if(!name||!Object.hasOwn(CATS,b.cat))bad('اسم المورد والتصنيف إلزاميان');
   if(data.email&&!/^\S+@\S+\.\S+$/.test(data.email))bad('البريد غير صحيح');
   if(sups.some(s=>s.code!==b.code&&s.name.toLowerCase()===name.toLowerCase()))bad('المورد مسجل من قبل');
   if(!b.code){if(!/^[\w-]{8,60}$/.test(op))bad('معرف العملية ناقص');await call('POST','WH%20Doc',{code:'SUP-'+op,kind:'supplier',data:JSON.stringify({...data,...at(),log:[]})});return done('أضيف المورد');}
   const reason=clean(b.reason);if(!reason)bad('سبب التعديل إلزامي');
   const d=await call('GET','WH%20Doc/'+enc(clean(b.code)));if(d.kind!=='supplier')bad('المورد غير موجود');
   const {log,...was}=JSON.parse(d.data);
   await call('PUT','WH%20Doc/'+enc(d.code),{data:JSON.stringify({...data,...at(),log:[...(log||[]),{was,reason}]}),modified:d.modified});return done('حفظ المورد');
  }
  const quoting=async()=>{const x=await load(b.code);if(!['approval','open'].includes(x.d.status)||x.p.pendingAmend)bad('العروض قبل أمر الشراء فقط');return x;};
  if(b.action==='rfq-quote'&&pur){
   const x=await quoting(),s=sups.find(s=>s.code===b.sid&&s.status==='active'),unit=Number(b.price),days=Number(b.days);
   if(!s||!(unit>0)||!(Number.isInteger(days)&&days>=0&&days<=730)||clean(b.days)==='')bad('المورد (نشط) والسعر ومدة التوريد إلزامية');
   if(liveQ(x.p).length>=3)bad('الحد 3 عروض');if(liveQ(x.p).some(q=>q.sid===s.code))bad('لهذا المورد عرض مسجل');
   x.p.quotes=[...(x.p.quotes||[]),{n:(x.p.quotes||[]).length+1,sid:s.code,supplier:s.name,price:unit,days,note:clean(b.note,200),...at()}];
   await save(x,x.d.status,'عرض '+s.name+' @ '+unit);return done('سجل العرض');
  }
  if((b.action==='rfq-void'||b.action==='rfq-award')&&pur){
   const x=await quoting(),q=liveQ(x.p).find(q=>q.n===Number(b.n));if(!q)bad('العرض غير موجود');if(!note)bad('السبب إلزامي');
   if(b.action==='rfq-void'){q.voided={reason:note,...at()};if(x.p.award?.n===q.n)delete x.p.award;}else x.p.award={n:q.n,reason:note,...at()};
   await save(x,x.d.status,(b.action==='rfq-void'?'إلغاء عرض ':'اختيار ')+q.supplier+': '+note);return done(b.action==='rfq-void'?'ألغي العرض':'سجل الاختيار');
  }
  if(b.action==='rfq-waive'&&pur){
   const x=await quoting(),reason=clean(b.note,200);if(!reason)bad('سبب الاستثناء إلزامي');if(x.p.waiver?.ok)bad('الاستثناء معتمد من قبل');
   x.p.waiver={reason,emergency:!!b.emergency,approvals:[],ok:false,...at()};
   await save(x,x.d.status,'طلب استثناء RFQ: '+reason);return done('ينتظر 001 و002');
  }
  if(b.action==='rfq-waive-ok'&&boss){
   const x=await quoting(),w=x.p.waiver;if(!w||w.ok)bad('لا يوجد استثناء معلق');
   if(!b.pass){x.p.waiverLog=[...(x.p.waiverLog||[]),{...w,rejected:at()}];delete x.p.waiver;await save(x,x.d.status,'رفض استثناء RFQ');return done('رفض الاستثناء');}
   if(w.approvals.some(a=>a.by===id))bad('اعتمدت من قبل');w.approvals.push(at());w.ok=w.approvals.length>1;
   await save(x,x.d.status,'اعتماد استثناء RFQ');return done(w.ok?'اعتمد الاستثناء':'يلزم الكود الآخر');
  }
  if(b.action==='pr-approve'&&boss){
   const x=await load(b.code);if(x.d.status!=='approval'&&!x.p.pendingAmend)bad('لا ينتظر اعتماداً');
   if(x.p.approvals.includes(id))bad('اعتمدت من قبل');
   x.p.approvals.push(id);const all=x.p.approvals.length>1;if(all){x.p.approved=x.p.value;delete x.p.pendingAmend;}
   await save(x,all?(x.p.po?'ordered':'open'):'approval','اعتماد');return done(all?'اكتمل الاعتماد':'يلزم الكود الآخر');
  }
  if(b.action==='pr-cancel'&&(wh||boss)){
   const x=await load(b.code);if(!['draft','approval','open'].includes(x.d.status))bad('لا يلغى بعد أمر الشراء');
   if(x.p.pendingAmend)bad('ارفض تعديل أمر الشراء أولاً');
   if(!note)bad('السبب إلزامي');
   // give the backorder back before closing the PR, so a failure never loses it
   const names=x.p.transfer?[{name:x.p.transfer}]:(await list('WH Transfer',['name'],[['state','in',['In Transit','Received','Disputed','Closed']]]));
   let back=false;
   for(const h of names.slice(-200)){const t=await call('GET','WH%20Transfer/'+enc(h.name)),l=t.lines?.[0];if(l?.note!==x.d.code)continue;
    if(l.remainder!=='Purchase')await call('PUT','WH%20Transfer/'+enc(h.name),{modified:t.modified,lines:[{...l,remainder:'Purchase'}]});back=true;break;}
   await save(x,'cancelled','إلغاء: '+note+(back?' | رجع الباقي إلى Backorder':''));return done(back?'ألغي ورجع الباقي إلى Backorder':'ألغي');
  }
  if(b.action==='pr-po'&&pur){
   const x=await load(b.code);if(x.d.status!=='open')bad('الطلب غير جاهز');
   const unit=Number(b.price),sup=sups.find(s=>s.code===b.sid&&s.status==='active'),supplier=sup?.name,date=clean(b.date,10);
   if(!supplier||!(unit>0)||!/^\d{4}-\d\d-\d\d$/.test(date))bad('المورد والسعر وتاريخ التسليم إلزامية');
   const value=unit*x.p.qty,signed=x.p.approvals.length>1,limit=x.p.approved??x.p.value??0;
   // three quotes and a winner above the ceiling (or in a split week), unless 001 and 002 waived it
   if((over(value)||week(x.p.item,value,x.d.code))&&!x.p.waiver?.ok){
    const win=liveQ(x.p).find(q=>q.n===x.p.award?.n);
    if(liveQ(x.p).length<3||!win)bad('فوق السقف: سجل 3 عروض واختر الفائز، أو اطلب استثناء من 001/002');
    if(win.sid!==sup.code||unit>win.price+0.001)bad('أمر الشراء يطابق العرض الفائز: '+win.supplier+' @ '+win.price);
   }
   const higher=signed&&value>limit+0.001,split=!signed&&week(x.p.item,value,x.d.code),need=higher||(!signed&&(over(value)||!!split));
   const terms=clean(b.terms,10);if(terms&&!TERMS.includes(terms))bad('شروط الدفع غير صحيحة');
   x.p.po={supplier,sid:sup.code,price:unit,date,terms,no:await poNumber(x.d.code),v:1,...at()};x.p.value=value;
   if(higher){x.p.approvals=[];x.p.note+=' | ⚠ PO '+value+' أعلى من المعتمد '+limit;}else if(split){x.p.split=split;x.p.note+=' | ⚠ تجزئة محتملة: مجموع 7 أيام '+split;}
   await save(x,need?'approval':'ordered','PO '+supplier+' @ '+unit);return done(need?(higher?'السعر أعلى من المعتمد':split?'تجزئة محتملة':'تجاوز السقف')+': ينتظر 002 و001':'صدر أمر الشراء');
  }
  if(b.action==='po-amend'&&pur){
   const x=await load(b.code),po=x.p.po;if(x.d.status!=='ordered'||!po)bad('التعديل لأمر شراء مفتوح فقط');
   idle(x.p);if(x.p.closeReq)bad('يوجد طلب إقفال معلق');
   const unit=Number(b.price),date=clean(b.date,10),terms=clean(b.terms,10),taken=x.p.received+(x.p.credited||0)+x.p.defective;
   if(!(unit>0)||!/^\d{4}-\d\d-\d\d$/.test(date)||!TERMS.includes(terms)||!note)bad('السعر وتاريخ التسليم وشروط الدفع وسبب التعديل إلزامية');
   if(!(qty>0&&qty<=1e6&&qty>=taken))bad('الكمية لا تقل عن المستلم: '+taken);
   if(unit===po.price&&qty===x.p.qty&&date===po.date&&terms===(po.terms||''))bad('لا يوجد تغيير');
   const value=unit*qty,higher=unit>po.price+0.001||value>x.p.qty*po.price+0.001;
   x.p.versions=[...(x.p.versions||[]),{v:po.v||1,qty:x.p.qty,price:po.price,date:po.date,terms:po.terms||'',value:x.p.value,approvals:x.p.approvals,reason:note,...at()}];
   x.p.qty=qty;x.p.po={...po,no:po.no||await poNumber(x.d.code),price:unit,date,terms,v:(po.v||1)+1};x.p.value=value;
   if(higher){x.p.pendingAmend=true;x.p.approvals=[];}
   await save(x,higher?'approval':x.p.received+(x.p.credited||0)>=qty?'closed':'ordered','تعديل PO نسخة '+x.p.po.v+': '+note);
   return done(higher?'زيادة في السعر أو الإجمالي: ينتظر 001 و002':'حفظ التعديل');
  }
  if(b.action==='po-amend-reject'&&boss){
   const x=await load(b.code);if(!x.p.pendingAmend)bad('لا يوجد تعديل معلق');if(!note)bad('سبب الرفض إلزامي');
   const was=x.p.versions.at(-1),refused={v:x.p.po.v,qty:x.p.qty,price:x.p.po.price,date:x.p.po.date,terms:x.p.po.terms,value:x.p.value,reason:'مرفوض: '+note,...at()};
   x.p.qty=was.qty;x.p.value=was.value;x.p.approvals=was.approvals;x.p.po={...x.p.po,price:was.price,date:was.date,terms:was.terms,v:x.p.po.v+1};
   x.p.versions.push(refused);delete x.p.pendingAmend;
   await save(x,'ordered','رفض تعديل PO: '+note);return done('رجع أمر الشراء لنسخته السابقة');
  }
  if(b.action==='pr-close'&&pur){
   const x=await load(b.code);if(x.d.status!=='ordered'||x.p.closeReq)bad('لا يمكن طلب الإقفال');
   idle(x.p);if(!note)bad('السبب إلزامي');x.p.closeReq={by:id,reason:note};await save(x,'ordered','طلب إقفال: '+note);return done('ينتظر 002 أو 001');
  }
  if(b.action==='pr-close-ok'&&boss){
   const x=await load(b.code);if(x.d.status!=='ordered'||!x.p.closeReq)bad('لا يوجد طلب إقفال');
   idle(x.p);const why=x.p.closeReq.reason;delete x.p.closeReq;if(b.pass)x.p.forced=why;
   await save(x,b.pass?'closed':'ordered',(b.pass?'وافق على الإقفال: ':'رفض الإقفال: ')+why);return done(b.pass?'أقفل أمر الشراء':'رفض الإقفال');
  }
  if(b.action==='pr-grn'&&wh){
   const x=await load(b.code);if(x.d.status!=='ordered'||x.p.pendingAmend)bad('أمر الشراء غير مفتوح');
   const good=Number(b.good)||0,defect=Number(b.defect)||0,rest=x.p.qty-x.p.received-(x.p.credited||0)-x.p.defective;
   if(!(good>=0&&defect>=0&&good+defect>0&&good+defect<=rest))bad('المتبقي للاستلام '+rest);
   if(defect&&!note)bad('صف العيب');
   const op=String(request.headers.get('X-Op-Id')||''),now_=got(x.d.code);
   let g=x.p.grn,have=g?[now_[0]-g.base[0],now_[1]-g.base[1]]:[0,0];
   if(g){
    if(!(op&&g.op===op)&&Date.now()-g.at<60000)bad('استلام آخر قيد التنفيذ. انتظر دقيقة ثم أعد المحاولة');
    if((have[0]||have[1])&&(g.good!==good||g.defect!==defect))bad('أكمل الاستلام السابق بنفس الكمية: سليم '+g.good+' معيب '+g.defect);
   }
   const intent={good,defect,op,at:Date.now(),base:g&&(have[0]||have[1])?g.base:now_};if(intent.base===now_)have=[0,0];
   x.p.grn=intent;await save(x,'ordered','بدء GRN سليم '+good+' معيب '+defect);releasable=true;
   if(good&&have[0]<good){
    const body={action:'receive',item:x.p.item,qty:good,price:x.p.po.price,ref:x.d.code,bin:b.bin,qi:!!b.qi,batch:b.batch,exp:b.exp,serials:b.serials};
    const r=await stock(new Request(request.url,{method:'POST',body:JSON.stringify(body)}),env,reply,'013',head,true);
    if(r.status!==undefined?r.status>=300:r.s>=300){
     if((r.status??r.s)===409){const y=await load(x.d.code);delete y.p.grn;await save(y,'ordered','ألغي بدء GRN: بيانات غير صالحة');}
     else await opFailed(env,request,id);
     return r;}
   }
   if(defect&&have[1]<defect)await move({item:x.p.item,qty:defect,to_location:'LAHIB-SCRAP',to_status:'Warranty RTV',bin:'W',ref_doc:x.d.code,reason:('GRN|'+note).slice(0,140)});
   const y=await load(x.d.code);x.d=y.d;x.p=y.p;delete x.p.grn;
   x.p.received+=good;x.p.defective+=defect;
   const full=x.p.received+(x.p.credited||0)>=x.p.qty;
   await save(x,full?'closed':'ordered','GRN سليم '+good+' معيب '+defect);
   return done(full?'اكتمل الاستلام':'استلم، وأمر الشراء مفتوح بالفرق');
  }
  const settle=async(m,pass)=>{
   for(const d of await list('WH Doc',['code','data'],[['kind','=','serial'],['site','=',m.item]])){const x=JSON.parse(d.data);if(x.qi===m.name)await call('PUT','WH%20Doc/'+enc(d.code),{status:pass?'in':'out',data:JSON.stringify({serial:x.serial,loc:pass?'LAHIB':'W'})});}
   if(!pass&&String(m.reason).startsWith('RB|')){const code='B-'+m.item+'-'+String(m.reason).slice(3).replace(/[^A-Za-z0-9_-]/g,'_'),d=await call('GET','WH%20Doc/'+enc(code)),x=JSON.parse(d.data);x.qty=Math.max(0,x.qty-m.qty);await call('PUT','WH%20Doc/'+enc(code),{data:JSON.stringify(x)});}
  };
  if(b.action==='pr-qi'&&INSPECT[id]){
   const m=qi.find(m=>m.name===b.move);if(!m)bad('تم الفحص من قبل');
   const at={item:m.item,qty:m.qty,from_location:m.to_location,from_status:'Quality Inspection'};
   if(b.pass){await move({...at,to_location:m.to_location,to_status:'Unrestricted',ref_doc:'QI:'+m.name,reason:('فحص مقبول'+(note?' | '+note:'')).slice(0,140)});await settle(m,true);return done('قبل ودخل المتاح');}
   if(!note)bad('سبب الرفض إلزامي');
   const isPr=String(m.ref_doc).startsWith('PR-'),x=isPr?await load(m.ref_doc):null;if(x)idle(x.p);
   await move({...at,to_location:'LAHIB-SCRAP',to_status:'Warranty RTV',bin:'W',ref_doc:isPr?m.ref_doc:'QI:'+m.name,reverses:m.name,reason:('GRN|'+note).slice(0,140)});
   if(isPr){
    x.p.received-=m.qty;x.p.defective+=m.qty;await save(x,x.p.forced?'closed':'ordered','رفض فحص: '+note);
   }
   await settle(m,false);
   return done('رفض وحول إلى W');
  }
  if(b.action==='pr-undo'&&wh){
   const m=moves.find(m=>m.name===b.move);
   if(!m||m.from_location||m.reverses||!String(m.ref_doc).startsWith('PR-')||String(m.reason).startsWith('GRN|')||item(m.item).has_serial||moves.some(x=>x.reverses===m.name||x.ref_doc==='QI:'+m.name))bad('لا يمكن عكس هذه الحركة');
   if(!note)bad('السبب إلزامي');
   const have=moves.reduce((n,x)=>x.item!==m.item?n:n+(x.to_location===m.to_location&&x.to_status===m.to_status?x.qty:0)-(x.from_location===m.to_location&&x.from_status===m.to_status?x.qty:0),0);
   if(have<m.qty)bad('الرصيد لا يكفي للعكس');
   const x=await load(m.ref_doc);idle(x.p);
   await move({item:m.item,qty:m.qty,from_location:m.to_location,from_status:m.to_status,reverses:m.name,ref_doc:m.ref_doc,reason:note});
   x.p.received-=m.qty;await save(x,x.p.forced?'closed':'ordered','عكس استلام: '+note);return done('تم القيد العكسي');
  }
  bad('الإجراء غير متاح');
 }catch(e){if(releasable&&!e.user)await opFailed(env,request,id);return e.user?reply({error:e.message},409):reply({error:'write_failed_check_log'},503);}
}
