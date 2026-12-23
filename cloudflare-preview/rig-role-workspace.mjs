// Adapted from the supplied Corbel component's workspace, dock, mesh, and panel design.
// No sample business data, browser-selected profile, or credentials are accepted here.
const p=(ar,en,a,b,c)=>Object.freeze({ar,en,views:Object.freeze([a,b,c])});
const v=(key,ar,en)=>Object.freeze({key,ar,en});
const overview=v('overview','النظرة العامة','Overview');
const profile=Object.freeze({
 'operation-manager':p('مدير العمليات','Operations Manager',overview,v('tasks','تحليل المهام','Task Analytics'),v('projects','المشروعات','Projects')),
 'superintendent':p('المشرف العام','Superintendent',overview,v('fleet','سجلات الحفارات','Rig Records'),v('maintenance','سجل الصيانة','Maintenance History')),
 'safety-director':p('مدير السلامة','Safety Director',overview,v('incidents','حوادث الأسطول','Fleet Incidents'),v('certificates','شهادات السلامة','Safety Certificates')),
 'safety-officer':p('مسؤول السلامة','Safety Officer',overview,v('incidents','حوادث الحفارة','Rig Incidents'),v('certificates','شهادات الحفارة','Rig Certificates')),
 'mechanical-supervisor':p('مشرف الصيانة الميكانيكية','Mechanical Supervisor',overview,v('repairs','الإصلاحات الميكانيكية','Mechanical Repairs'),v('maintenance','الصيانة الوقائية','Preventive Maintenance')),
 'electrical-supervisor':p('مشرف الصيانة الكهربائية','Electrical Supervisor',overview,v('repairs','الإصلاحات الكهربائية','Electrical Repairs'),v('maintenance','الصيانة الوقائية','Preventive Maintenance')),
 'mechanic':p('فني الصيانة الميكانيكية','Mechanic',overview,v('repairs','إصلاحات المعدات الموكلة','Assigned Equipment Repairs'),v('maintenance','الصيانة الموكلة','Assigned Maintenance')),
 'electrician':p('فني الصيانة الكهربائية','Electrician',overview,v('repairs','إصلاحات الأنظمة الموكلة','Assigned Electrical Repairs'),v('maintenance','الصيانة الموكلة','Assigned Maintenance')),
 'tool-pusher':p('مشرف الحفر','Toolpusher',overview,v('reports','تقارير الحفر','Drilling Reports'),v('handover','تسليم الوردية','Shift Handover')),
 'night-pusher':p('مشرف الحفر الليلي','Night Toolpusher',overview,v('reports','تقارير الوردية الليلية','Night Shift Reports'),v('handover','تسليم الوردية','Shift Handover')),
 'driller':p('الحفّار','Driller',overview,v('reports','سجل الحفر','Drilling Log'),v('shift','بيانات الوردية','Shift Records')),
 'rig-storeman':p('أمين مخزن الحفارة','Rig Storekeeper',overview,v('parts','قطع غيار الحفارة','Rig Parts'),v('movements','حركة المخزون','Stock Movements')),
 'lahib-central-stores':p('أمين المخزن المركزي باللّهيب','Lahib Central Storekeeper',overview,v('parts','مخزون اللّهيب','Lahib Inventory'),v('movements','حركة المخزن المركزي','Central Stock Movements')),
 'truck-pusher':p('مشرف النقل','Transport Supervisor',overview,v('vehicles','المركبات','Vehicles'),v('trips','الرحلات','Trips')),
 'purchasing-manager':p('مدير المشتريات','Purchasing Manager',overview,v('orders','أوامر الشراء','Purchase Orders'),v('suppliers','المورّدون','Suppliers')),
 'camp-boss':p('مشرف المعسكرات','Camp Manager',overview,v('camps','المعسكرات','Camps'),v('requests','طلبات الخدمات','Service Requests')),
 'rig-camp-supervisor':p('مشرف معسكر الحفارة','Rig Camp Supervisor',overview,v('camp','معسكر الحفارة','Assigned Camp'),v('requests','طلبات المعسكر','Camp Requests')),
});
export const ROLE_KEYS=Object.freeze(Object.keys(profile));
const stateKeys=['ready','empty','unassigned','not_connected','unavailable'];
const validText=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n&&!/[\u0000-\u001f\u007f]/u.test(x);
function validRows(r){return Array.isArray(r)&&r.length<=32&&r.every(x=>x&&validText(x.title,180)&&(!Object.hasOwn(x,'detail')||typeof x.detail==='string'&&x.detail.length<=260)&&(!Object.hasOwn(x,'date')||/^\d{4}-\d{2}-\d{2}$/.test(x.date))&&(!Object.hasOwn(x,'kind')||['pms','repair'].includes(x.kind)));}
export function readRoleWorkspace(data){
 if(data?.version!==1||!Object.hasOwn(profile,data.role)||!Array.isArray(data.views)||data.views.length>3)return null;
 const defs=profile[data.role], keys=defs.views.map(x=>x.key), seen=new Set();
 const views=[];
 for(const x of data.views){
  if(!x||!keys.includes(x.key)||seen.has(x.key)||!stateKeys.includes(x.state)||!validRows(x.rows)||(x.state==='ready')!==Boolean(x.rows.length))return null;
  seen.add(x.key);views.push({key:x.key,state:x.state,rows:x.rows.map(({title,detail,date,kind})=>({title,...(detail!==undefined?{detail}:{}),...(date!==undefined?{date}:{}),...(kind!==undefined?{kind}:{})}))});
 }
 return {role:data.role,views};
}
const icon={ overview:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',first:'M4 20v-5m5 5V9m5 11V5m5 15v-8',second:'M6 3h8l4 4v14H6zM9 11h6m-6 4h6',rig:'M4 20h16M8 20l4-15 4 15m-7-5h6m-7 3h8M12 3v2'};
function n(tag,cls,text,parent){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;if(parent)parent.append(el);return el;}
function glyph(name,parent){const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg'),path=document.createElementNS(NS,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',icon[name]);svg.append(path);parent.append(svg);}
const stateText={ready:['سجلات متاحة','Records available'],empty:['لا توجد سجلات في هذا القسم.','No records in this section.'],unassigned:['لم تُحدَّد لهذا الحساب مهمة أو حفارة بعد.','No assignment is set for this account.'],not_connected:['هذا القسم غير مربوط بمصدر بيانات بعد.','This section is not connected to a data source.'],unavailable:['تعذّرت قراءة السجلات الآن.','Records could not be read right now.']};
function style(){if(document.querySelector('link[data-rig-corbel]'))return;const css=n('link');css.rel='stylesheet';css.href=new URL(import.meta.url.includes('/assets/rig_platform/js/')?'../css/rig-role-workspace.css':'./rig-role-workspace.css',import.meta.url);css.dataset.rigCorbel='';document.head.append(css);}
export function mountRoleWorkspace(parent,workspace,{language='ar',slots=[],openRig}={}){
 const w=readRoleWorkspace(workspace);if(!w||typeof document==='undefined')return false;
 style();const ar=language==='ar', idx=ar?0:1, labels=profile[w.role], root=n('section','rig-corbel',undefined,parent);
 root.dataset.role=w.role;root.dir=ar?'rtl':'ltr';root.lang=ar?'ar':'en';
 const main=n('div','rc-main',undefined,root), rail=n('nav','rc-dock',undefined,main), content=n('div','rc-content',undefined,main);
 rail.setAttribute('aria-label',ar?'أقسام مساحة العمل':'Workspace sections');
 const mark=n('span','rc-dockmark',undefined,rail);glyph('rig',mark);
 const nav=[]; const gen=(key)=>{
  for(const [btn,k] of nav)btn.setAttribute('aria-current',key===k?'page':'false');
  content.replaceChildren();const top=n('header','rc-header',undefined,content);
  n('span','rc-brand',ar?'منصّة الحفارات':'RIG PLATFORM',top);n('span','rc-session',ar?'وصول شخصي · قراءة فقط':'Personal access · Read only',top);
  const heading=n('div','rc-title',undefined,content); n('p','rc-kicker',ar?'مساحة العمل':'WORKSPACE',heading);
  n('h2','',ar?labels.ar:labels.en,heading);n('p','rc-sub',ar?'تظهر هنا الأقسام والسجلات المصرّح لك بها.':'Your authorized sections and records.',heading);
  if(key==='overview'){
   const grid=n('div','rc-overview',undefined,content);
   for(const entry of labels.views.slice(1)){
    const d=w.views.find(x=>x.key===entry.key); const state=d?.state??'not_connected';
    const card=n('button','rc-pane rc-tile',undefined,grid);card.type='button';
    n('span','rc-kicker',ar?'قسم العمل':'WORK AREA',card); n('strong','',ar?entry.ar:entry.en,card);
    n('span','rc-state',stateText[state][idx],card); card.onclick=()=>{gen(entry.key);nav.find(([,k])=>k===entry.key)?.[0].focus();};
   }
   return;
  }
  const entry=labels.views.find(x=>x.key===key), d=w.views.find(x=>x.key===key), panel=n('section','rc-pane rc-section',undefined,content);
  n('h3','',ar?entry.ar:entry.en,panel);
  if(key==='maintenance'&&w.role==='superintendent'&&d?.state==='ready')n('p','rc-sub',ar?'عينة من سجلات الأرشيف المتاحة للعرض.':'A selection of archived maintenance records.',panel);
  if(key==='fleet'&&w.role==='superintendent'&&typeof openRig==='function'&&slots.length){
   const roster=n('div','rc-roster',undefined,panel);
   for(const k of slots){if(!Number.isSafeInteger(k)||k<1||k>12)continue;
    const b=n('button','rc-rig',`${ar?'الحفارة':'Rig'} ${String(k).padStart(2,'0')}`,roster);b.type='button';b.onclick=()=>openRig(k,b,panel);
   }return;
  }
  if(d?.state!=='ready'){
   const well=n('div','rc-well',undefined,panel);glyph('second',well);n('p','',stateText[d?.state??'not_connected'][idx],well);return;
  }
  const list=n('ul','rc-records',undefined,panel);
  for(const row of d.rows){const li=n('li','rc-record',undefined,list), lead=n('div','',undefined,li);n('b','',row.title,lead);if(row.detail||row.kind){const kind=row.kind==='pms'?(ar?'قائمة فحص الصيانة الوقائية':'Preventive maintenance checklist'):row.kind==='repair'?(ar?'سجل إصلاح':'Repair history'):'';n('span','',[row.detail,kind].filter(Boolean).join(' · '),lead);}if(row.date){const t=n('time','',row.date,li);t.dateTime=row.date;t.dir='ltr';}}
 };
 for(const [i, item] of labels.views.entries()){
  const title=ar?item.ar:item.en, btn=n('button','rc-action',undefined,rail);btn.type='button';btn.setAttribute('aria-label',title);btn.title=title;glyph(i===0?'overview':i===1?'first':'second',btn);n('span','rc-action-label',title,btn);btn.onclick=()=>gen(item.key);nav.push([btn,item.key]);
 }
 gen('overview');return true;
}
