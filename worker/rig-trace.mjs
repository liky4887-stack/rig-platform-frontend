// FEFO batches and serial numbers at a site. Returns a tag for the ledger and an apply() for serials.
const enc=encodeURIComponent;
const bad=m=>{const e=Error(m);e.user=true;throw e;};
export async function trace(call,{code,site,kind,qty,b,emergency,used}){
 const list=(type,fields,filters)=>call('GET',enc(type)+'?limit_page_length=0&fields='+enc(JSON.stringify(fields))+'&filters='+enc(JSON.stringify(filters)));
 const item=await call('GET','WH%20Item/'+enc(code));
 if(!item.has_batch&&!item.has_serial)return {tag:'',apply:async()=>{}};
 const docs=await list('WH Doc',['code','kind','status','data'],[['kind','in',['batch','serial','exp-ok']],['site','=',code]]);
 const of=k=>docs.filter(d=>d.kind===k).map(d=>({code:d.code,status:d.status,...JSON.parse(d.data)}));
 const today=new Date(Date.now()+72e5).toISOString().slice(0,10);
 // CAMP counts as food: no exception. Others need a live exception from 001/002.
 const usable=x=>x.exp>=today||(item.discipline!=='CAMP'&&of('exp-ok').some(o=>o.batch===x.batch&&o.until>=today));
 const need={qty,batch:null,serials:null},msg=[];
 let parts=[],sn=[],tags='';
 // goods still on the way to a rig are not available there
 const coming=site==='LAHIB'?[]:(await list('WH Transfer',['name'],[['rig','=',site],['state','=','In Transit']])).map(t=>t.name);
 const trail=await list('WH Stock Move',['name','qty','from_location','from_status','to_location','to_status','reason','ref_doc'],[['item','=',code]]);
 const inTransit=m=>m.to_status==='In Transit'&&String(m.to_location).startsWith(site+'-')&&(coming.includes(m.ref_doc)||coming.some(n=>String(m.reason).includes(n)));
 const away=new Set(trail.filter(inTransit).flatMap(m=>[...String(m.reason||'').matchAll(/SN ([^|]+)/g)].flatMap(x=>x[1].trim().split(','))));
 if(item.has_batch&&!used){
  const moves=trail.filter(m=>!inTransit(m));
  const at=site+'-'+kind,good=s=>s==='Unrestricted'||s==='Reserved';
  const onHand=moves.reduce((n,m)=>n+(m.to_location===at&&good(m.to_status)?m.qty:0)-(m.from_location===at&&good(m.from_status)?m.qty:0),0);
  const got={},gone={},exp={};
  for(const x of of('batch')){exp[x.batch]=x.exp;if(site==='LAHIB')got[x.batch]=x.qty;}
  for(const m of moves)for(const [,name,n] of String(m.reason||'').matchAll(/دفعة ([^×،|]+?) ?× ?([0-9.]+)/g)){
   if(String(m.from_location).startsWith(site+'-'))gone[name]=(gone[name]||0)+Number(n);
   else if(site!=='LAHIB'&&String(m.to_location).startsWith(site+'-'))got[name]=(got[name]||0)+Number(n);
  }
  const left=Object.keys(got).map(k=>({batch:k,exp:exp[k]||'9999-12-31',qty:Math.max(0,got[k]-(gone[k]||0))})).sort((x,y)=>x.exp.localeCompare(y.exp));
  // untracked outflows are taken from the oldest usable stock first
  let extra=left.reduce((n,x)=>n+x.qty,0)-Math.max(0,onHand);
  for(const x of [...left.filter(usable),...left.filter(x=>!usable(x))]){const cut=Math.min(x.qty,Math.max(0,extra));x.qty-=cut;extra-=cut;}
  let rest=qty;
  for(const x of left.filter(x=>x.qty>0&&usable(x))){const n=Math.min(x.qty,rest);if(n>0)parts.push({batch:x.batch,exp:x.exp,n});rest-=n;}
  const expired=left.filter(x=>x.qty>0&&!usable(x));
  if(rest>0){
   if(expired.length)bad('دفعة منتهية: '+expired.map(x=>x.batch+' '+x.exp).join('، ')+(item.discipline==='CAMP'?' (ممنوع صرفها)':' (تحتاج استثناء 002 أو 001 من /gate)'));
   if(!(emergency||!Object.keys(got).length)||(!emergency&&site==='LAHIB'))bad('لا توجد دفعة مسجلة تكفي الكمية');
   tags+='دفعة غير مسجلة | ';
  }
  if(parts.length){
   need.batch=parts;
   if(String(b.batch||'').trim()!==parts[0].batch)msg.push('أكد رقم دفعة FEFO');
   tags+=parts.map(p=>'دفعة '+p.batch+' × '+p.n).join('، ')+' | ';
  }
 }
 if(item.has_batch&&used){
  const x=of('batch').find(x=>x.batch===String(b.batch||'').trim());
  if(!x){need.batch=of('batch').filter(usable).map(x=>({batch:x.batch,exp:x.exp,n:qty}));msg.push('اختر دفعة القطعة');}
  else if(!usable(x))bad('الدفعة '+x.batch+' منتهية');
  else tags+='من B دفعة '+x.batch+' | ';
 }
 if(item.has_serial){
  const all=of('serial'),where=x=>x.loc||(x.status==='in'?'LAHIB':'');
  // wh-final-c3: serials recorded on the chosen B lot (its first movement and the receipt at 013) are the only ones offered for it.
  // Those are marked SCRAP until issued again; every other SCRAP serial, and anything in custody (":CUS"), stays hidden.
  const lot=used&&b.lot?trail.filter(m=>m.name===b.lot||m.ref_doc==='SCRAP:'+b.lot).flatMap(m=>String(m.reason||'').split('|').map(s=>s.trim()).filter(s=>s.startsWith('SN ')&&s!=='SN غير مسجل').flatMap(s=>s.slice(3).split(',').map(v=>v.trim()))):[];
  const inB=x=>x.status!=='qi'&&x.status!=='in'&&x.loc!=='W'&&!String(x.loc||'').endsWith(':CUS')&&(lot.length?x.loc==='SCRAP'&&lot.includes(x.serial):x.loc!=='SCRAP');
  const free=all.filter(x=>used?inB(x):where(x)===site&&x.status!=='qi'&&!away.has(x.serial)).map(x=>x.serial);
  sn=Array.isArray(b.serials)?[...new Set(b.serials.map(String))]:[];
  // old stock with no registered serial must not stop a rig-down issue
  if(!free.length&&emergency){sn=[];tags+='SN غير مسجل | ';}
  else{
   if(free.length<qty)bad('لا توجد أرقام تسلسلية كافية في رصيد '+site);
   if(sn.some(s=>!free.includes(s)))bad('رقم تسلسلي غير موجود في الرصيد المتاح');
   need.serials=free;
   if(sn.length!==qty)msg.push('اختر '+qty+' أرقام تسلسلية');
   tags+='SN '+sn.join(',')+' | ';
  }
 }
 if(msg.length)bad('TRACE:'+JSON.stringify({...need,message:msg.join(' و')}));
 return {tag:tags,apply:async dest=>{
  for(const s of sn){const d=of('serial').find(x=>x.serial===s);await call('PUT','WH%20Doc/'+enc(d.code),{status:'out',data:JSON.stringify({serial:s,loc:dest})});}
 }};
}
