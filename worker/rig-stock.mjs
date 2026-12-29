import {trace} from './rig-trace.mjs';
// Receiving, reservation and pick list, backorder, material card.
const ERP='https://erpnext-mig-qqc.jh.frappe.cloud';
const bad=m=>{const e=Error(m);e.user=true;throw e;};
const enc=encodeURIComponent;
const clean=(v,n=60)=>String(v??'').trim().slice(0,n);
const safe=v=>clean(v,40).replace(/[^A-Za-z0-9_-]/g,'_');
export async function stock(request,env,reply,id,head,trusted){
 try{
  const post=request.method==='POST';
  if(id!=='013'&&id!=='001'&&id!=='002')return reply({error:'not_allowed'},403);
  if(post&&id!=='013')return reply({error:'read_only_code'},403);
  const key=post?env.RIG_WH_WRITE_KEY:env.RIG_WH_KEY;if(!key)return reply({error:'erp_key_missing'},503);
  const call=async(method,path,body)=>{
   const r=await fetch((env.RIG_ERP_URL||ERP)+'/api/resource/'+path,{method,redirect:'manual',body:body&&JSON.stringify(body),headers:{Authorization:'token '+key,'Content-Type':'application/json',Accept:'application/json'}});
   if(!r.ok)throw Error('erp '+r.status);
   return (await r.json()).data;
  };
  const list=(type,fields,filters=[])=>call('GET',enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(filters)));
  const [items,moves,docs,heads]=await Promise.all([
   list('WH Item',['name','item_code','name_ar','name_en','oem','discipline','uom','bin','safety_stock','reorder_point','max_stock','criticality','has_serial','has_batch']),
   list('WH Stock Move',['name','item','qty','from_location','from_status','to_location','to_status','ref_doc','reverses']),
   list('WH Doc',['code','kind','site','status','data'],[['kind','in',['price','batch','serial','pob']]]),
   list('WH Transfer',['name'],[['state','in',['Approved','Picked','In Transit','Received','Disputed','Closed']]])]);
  const transfers=await Promise.all(heads.slice(-80).map(t=>call('GET','WH%20Transfer/'+enc(t.name))));
  const item=c=>items.find(i=>i.item_code===c)||bad('صنف غير معروف');
  const kindOf=c=>item(c).discipline==='PPE'?'CAMP':item(c).discipline;
  const bal=(c,loc,st)=>moves.reduce((n,m)=>m.item!==c?n:n+(m.to_location===loc&&m.to_status===st?m.qty:0)-(m.from_location===loc&&m.from_status===st?m.qty:0),0);
  const price=c=>{const d=docs.find(d=>d.code==='P-'+c);return d?JSON.parse(d.data).price:null;};
  // FEFO: what is left on the shelf is the latest-expiring stock
  const batches=c=>{const at='LAHIB-'+kindOf(c);let left=bal(c,at,'Unrestricted')+bal(c,at,'Reserved');
   return docs.filter(d=>d.kind==='batch'&&d.site===c).map(d=>JSON.parse(d.data)).sort((a,b)=>b.exp.localeCompare(a.exp)).map(b=>{const qty=Math.max(0,Math.min(b.qty,left));left-=qty;return {batch:b.batch,exp:b.exp,qty};}).filter(b=>b.qty>0).reverse();};
  const fefo=(c,need)=>batches(c).map(b=>{const q=Math.min(b.qty,need);need-=q;return q>0?{...b,take:q}:null;}).filter(Boolean);
  const serials=c=>docs.filter(d=>d.kind==='serial'&&d.site===c&&d.status==='in').map(d=>JSON.parse(d.data).serial);
  if(!post){
   const rows=transfers.filter(t=>t.lines.length===1).map(t=>{const l=t.lines[0],i=items.find(x=>x.item_code===l.item)||{};
    const pob=(i.discipline==='CAMP'||i.discipline==='PPE')?docs.filter(d=>d.kind==='pob'&&d.site===t.rig).sort((a,b)=>b.code.localeCompare(a.code))[0]:null;
    return {pob:pob?JSON.parse(pob.data).count:null,name:t.name,rig:t.rig,state:t.state,item:l.item,label:l.item+' - '+(i.name_ar||i.name_en||''),bin:i.bin||'-',asked:l.qty_requested,sent:l.qty_sent,rest:l.qty_requested-l.qty_sent,remainder:l.remainder,note:l.note,
     pick:t.state==='Picked'?fefo(l.item,l.qty_sent):[],serials:t.state==='Picked'&&i.has_serial?serials(l.item):null};});
   const cards=items.map(i=>{const at='LAHIB-'+(i.discipline==='PPE'?'CAMP':i.discipline);
    const rigs=[];for(let n=1;n<13;n++){const r='R'+String(n).padStart(2,'0'),q=bal(i.item_code,r+'-'+at.slice(6),'Unrestricted');if(q>0)rigs.push({rig:r,qty:q});}
    return {...i,price:price(i.item_code),free:bal(i.item_code,at,'Unrestricted'),reserved:bal(i.item_code,at,'Reserved'),rigs,batches:batches(i.item_code),serials:serials(i.item_code)};});
   return reply({role:id,rows,cards},200,head);
  }
  const b=await request.json(),done=ok=>reply({ok},200,head),qty=Number(b.qty);
  const move=m=>call('POST','WH%20Stock%20Move',{actor:'013',...m});
  if(b.action==='receive'&&!trusted){
   if(!clean(b.why))bad('الاستلام بدون PO يحتاج سبباً وموافقة 002 أو 001. استلام أوامر الشراء من /buy');
   item(clean(b.item));if(!(qty>0)||!(Number(b.price)>0)||!clean(b.ref))bad('الصنف والكمية والسعر والمستند إلزامية');
   const code='NOPO-'+Date.now();
   await call('POST','WH%20Doc',{code,kind:'nopo',status:'pending',data:JSON.stringify({body:b,why:clean(b.why,100),at:new Date().toISOString().slice(0,16)+'Z'})});
   return done(code+' ينتظر موافقة 002 أو 001');
  }
  if(b.action==='receive'){
   const i=item(clean(b.item)),c=i.item_code,cost=Number(b.price),batch=clean(b.batch,40),exp=clean(b.exp,10);
   if(!(qty>0&&qty<=1e6)||!clean(b.ref)||!(cost>0))bad('الكمية والمستند وسعر الوحدة إلزامية');
   if(['PPE','FLEET'].includes(i.discipline))b.qi=true;
   if(i.has_batch&&(!batch||!/^\d{4}-\d\d-\d\d$/.test(exp)))bad('رقم الدفعة وتاريخ الصلاحية إلزاميان');
   const sn=String(b.serials||'').split(/[,\n]/).map(s=>s.trim()).filter(Boolean);
   if(i.has_serial&&(sn.length!==qty||new Set(sn.map(safe)).size!==qty||sn.some(s=>docs.some(d=>d.code==='S-'+c+'-'+safe(s)))))bad('أدخل '+qty+' أرقام تسلسلية جديدة ومختلفة');
   const onHand=Math.max(0,moves.reduce((n,m)=>m.item!==c?n:n+(m.to_location?m.qty:0)-(m.from_location?m.qty:0),0)),old=price(c);
   const avg=old===null?cost:Math.round((old*onHand+cost*qty)/(onHand+qty)*1000)/1000;
   const got=await move({reason:i.has_batch?'RB|'+batch:'',item:c,qty,to_location:'LAHIB-'+kindOf(c),to_status:b.qi?'Quality Inspection':'Unrestricted',ref_doc:clean(b.ref),bin:clean(b.bin,40)||i.bin||''});
   const data=JSON.stringify({price:avg});
   if(old===null)await call('POST','WH%20Doc',{code:'P-'+c,kind:'price',site:c,data});else await call('PUT','WH%20Doc/'+enc('P-'+c),{data});
   if(i.has_batch){const code='B-'+c+'-'+safe(batch),have=docs.find(d=>d.code===code),total=qty+(have?JSON.parse(have.data).qty:0),bd=JSON.stringify({batch,exp:have?JSON.parse(have.data).exp:exp,qty:total});
    if(have)await call('PUT','WH%20Doc/'+enc(code),{data:bd});else await call('POST','WH%20Doc',{code,kind:'batch',site:c,data:bd});}
   if(i.has_serial)for(const s of sn)await call('POST','WH%20Doc',{code:'S-'+c+'-'+safe(s),kind:'serial',site:c,status:b.qi?'qi':'in',data:JSON.stringify({serial:s,loc:'LAHIB',...(b.qi?{qi:got.name}:{})})});
   return done('تم الاستلام | متوسط السعر '+avg);
  }
  if(b.action==='card'){
   const i=item(clean(b.item)),num=v=>Math.max(0,Number(v)||0);
   await call('PUT','WH%20Item/'+enc(i.name),{bin:clean(b.bin,40),safety_stock:num(b.safety_stock),reorder_point:num(b.reorder_point),max_stock:num(b.max_stock),criticality:['Critical','Normal','Consumable'].includes(b.criticality)?b.criticality:'Normal',has_serial:b.has_serial?1:0,has_batch:b.has_batch?1:0});
   return done('حفظت بطاقة الصنف');
  }
  const t=transfers.find(t=>t.name===b.transfer&&t.lines.length===1);if(!t)bad('الطلب غير موجود');
  const l=t.lines[0],c=l.item,path='WH%20Transfer/'+enc(t.name),at='LAHIB-'+kindOf(c);
  const put=(state,line)=>call('PUT',path,{...(state?{state}:{}),sent_by:'013',modified:t.modified,lines:[{...l,...line}]});
  if(b.action==='reserve'&&t.state==='Approved'){
   const free=bal(c,at,'Unrestricted');
   if(!(qty>0&&qty<=l.qty_requested&&qty<=free))bad('المطلوب '+l.qty_requested+' والمتاح '+free);
   await put('Picked',{qty_sent:qty,remainder:qty<l.qty_requested?'Backorder':''});
   await move({item:c,qty,from_location:at,from_status:'Unrestricted',to_location:at,to_status:'Reserved',ref_doc:t.name,bin:item(c).bin||''});
   return done('حجزت ودخلت قائمة التجميع');
  }
  if(b.action==='unreserve'&&t.state==='Picked'){
   const m=moves.find(m=>m.ref_doc===t.name&&m.to_status==='Reserved'&&!moves.some(r=>r.reverses===m.name));if(!m)bad('لا يوجد حجز');
   await put('Approved',{qty_sent:0,remainder:''});
   await move({item:c,qty:m.qty,from_location:at,from_status:'Reserved',to_location:at,to_status:'Unrestricted',reverses:m.name,ref_doc:t.name});
   return done('ألغي الحجز');
  }
  if(b.action==='ship'&&t.state==='Picked'){
   if(bal(c,at,'Reserved')<l.qty_sent)bad('الرصيد المحجوز لا يطابق');
   const tr=await trace(call,{code:c,site:'LAHIB',kind:kindOf(c),qty:l.qty_sent,b});
   const lot=tr.tag;
   await put('In Transit',{note:lot.slice(0,140)});
   await move({item:c,qty:l.qty_sent,from_location:at,from_status:'Reserved',to_location:t.rig+'-'+kindOf(c),to_status:'In Transit',ref_doc:t.name,reason:lot.slice(0,140)});
   await tr.apply(t.rig);
   return done('خرج للنقل');
  }
  if(b.action==='backorder'&&['Backorder','From Rig','Purchase'].includes(l.remainder)&&!['Approved','Picked'].includes(t.state)){
   const rest=l.qty_requested-l.qty_sent,why=clean(b.reason,100),pick={rig:'From Rig',pr:'Purchase',close:'Closed'}[b.choice];
   if(b.choice==='cover'){
    await put(null,{remainder:'Closed',note:'غطي بطلب جديد'});
    await call('POST','WH%20Transfer',{rig:t.rig,state:'Approved',requested_by:t.requested_by,approved_by:t.approved_by,reason:('باقي '+t.name).slice(0,140),lines:[{item:c,qty_requested:rest}]});
    return done('فتح طلب معتمد بالباقي '+rest);
   }
   if(!pick||(b.choice==='close'&&!why))bad('اختر القرار، والإغلاق يحتاج سبب');
   await put(null,{remainder:pick,note:why||l.note||''});return done('سجل القرار');
  }
  bad('الإجراء غير متاح');
 }catch(e){return e.user?reply({error:e.message},409):reply({error:'write_failed_check_log'},503);}
}
