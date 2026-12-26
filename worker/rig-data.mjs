// Reads the synced CSV export and turns it into panel fields for one rig.
const REPO='liky4887-stack/hosting-lab', BRANCH='exports/fiaid', FILE='exports/fiaid/latest.csv';
let cache={at:0,tables:null};
// point: [doctype, fields, child table]
const MAP={
 p01:['Rig','rig_name current_status rig_type'],p02:['Rig Status Change','status changed_at'],
 p03:['Daily Report','report_date report_number tour'],p04:['Daily Report','start_time end_time','activities'],
 p05:['Daily Report','crew_position hours','crew'],p06:['IADC Code','code code_kind title'],
 p07:['Maintenance Rule','interval_hours last_service_date'],p08:['Repair Log','repair_date downtime_hours repair_note'],
 p09:['Rig Maintenance Order','quantity work_summary approved_at'],p10:['Rig Maintenance Reversal','reason reversed_cost'],
 p11:['Spare Part','part_code part_name on_hand reorder_level'],p12:['WITSML Curve Map','platform_field mnemonic'],
 p13:['Crew Member','position status'],p14:['Crew Certificate','certificate_kind expiry_date'],
 p15:['Controlled Document','title doc_kind revision valid_until'],p16:['HSE Incident','incident_date incident_kind incident_status'],
 p17:['Rig Hours Entry','hours entry_date'],p18:['Automation Report','report_type period_start period_end headline'],
 p19:['Copilot Proposal','status ai_drafted'],p20:['Code Class','code activity_class'],p21:['Rate Tier','tier_name rate']};
const SHARED=['IADC Code','WITSML Curve Map','Code Class','Rate Tier'];

export function parseCsv(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(quoted){if(c!=='"')cell+=c;else if(text[i+1]==='"'){cell+='"';i++;}else quoted=false;}
  else if(c==='"')quoted=true;
  else if(c===','){row.push(cell);cell='';}
  else if(c==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell='';}
  else cell+=c;}
 if(cell||row.length){row.push(cell);rows.push(row);}
 const tables={};let name=null,head=null;
 for(const r of rows){
  if(r.length===1&&r[0].startsWith('# ')){name=r[0].slice(2).split(' -> ')[0];head=null;tables[name]=[];continue;}
  if(!name||(r.length===1&&!r[0]))continue;
  if(!head){head=r;continue;}
  tables[name].push(Object.fromEntries(head.map((h,i)=>[h,r[i]??''])));}
 return tables;
}
async function load(env){
 if(cache.tables&&Date.now()-cache.at<60000)return cache.tables;
 const headers={'User-Agent':'rig-worker'};
 let url=`https://raw.githubusercontent.com/${REPO}/${BRANCH}/${FILE}`;
 if(env.RIG_DATA_TOKEN){
  url=`https://api.github.com/repos/${REPO}/contents/${FILE}?ref=${encodeURIComponent(BRANCH)}`;
  headers.Authorization=`Bearer ${env.RIG_DATA_TOKEN}`;headers.Accept='application/vnd.github.raw+json';}
 const r=await fetch(url,{headers});
 if(!r.ok)throw new Error('data '+r.status);
 cache={at:Date.now(),tables:parseCsv(await r.text())};
 return cache.tables;
}
export function fieldsFor(tables,slot,point){
 const [doctype,list,child]=MAP[point], rig=`Rig ${String(slot).padStart(2,'0')}`, names=list.split(' ');
 let rows=tables[doctype]||[];
 if(doctype==='Rig')rows=rows.filter(r=>r.name===rig||r.id===rig||r.rig_name===rig);
 else if(!SHARED.includes(doctype))rows=rows.filter(r=>!r.rig||r.rig===rig);
 if(child)rows=rows.flatMap(r=>{try{return JSON.parse(r[child]||'[]').map(k=>({...k,rig:r.rig}));}catch{return [];}});
 const show=v=>String(v??'').trim()||'غير محدد';
 const clip=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
 if(!rows.length)return [{label:doctype,value:'لا توجد بيانات بعد'}];
 if(doctype==='Rig')return names.map(n=>({label:n,value:clip(show(rows[0][n]),1500)}));
 const fields=rows.slice(0,19).map((r,i)=>({
  label:clip(`${i+1}. ${show(r[names[0]])}${!r.rig&&!SHARED.includes(doctype)?' (الحفارة غير محددة)':''}`,80),
  value:clip(names.map(n=>`${n}: ${show(r[n])}`).join(' | '),1500)}));
 if(rows.length>19)fields.push({label:'الإجمالي',value:`${rows.length} سجل — يظهر أول 19`});
 return fields;
}
export async function panelData(env,slot,point){return fieldsFor(await load(env),slot,point);}
export async function tableData(env,slot,point){
 const tables=await load(env),[doctype,list,child]=MAP[point],rig=`Rig ${String(slot).padStart(2,'0')}`;
 let rows=tables[doctype]||[];
 if(doctype==='Rig')rows=rows.filter(r=>[r.name,r.id,r.rig_name].includes(rig));
 else if(!SHARED.includes(doctype))rows=rows.filter(r=>!r.rig||r.rig===rig);
 if(child)rows=rows.flatMap(r=>{try{return JSON.parse(r[child]||'[]').map(k=>({...k,name:r.name,rig:r.rig}));}catch{return [];}});
 const cols=['name',...list.split(' ').filter(n=>n!=='name')];
 if(doctype!=='Rig'&&!SHARED.includes(doctype))cols.push('rig');
 return {cols,rows:rows.map(r=>cols.map(c=>String(r[c]??'').slice(0,300)))};
}
