import {mountDiagramEntries} from './rig-diagram-entries.mjs';
const labels={'Drilling':'الحفر','Safety':'السلامة','Camp':'المخيم','Camp Repair':'صيانة المخيم','Mechanical':'الميكانيكا','Electrical':'الكهرباء'};
const stages={'Ordered':'أمر إرسال','In Transit':'في الطريق','Received':'مستلم','Receipt Difference':'استلام بفارق','Open':'مفتوح','Closed':'مغلق','Recorded':'مسجّل'};
const feedback=document.querySelector('#ops-feedback'), nav=document.querySelector('#ops-controls'), view=document.querySelector('#ops-work');
let csrf=document.querySelector('meta[name=rig-csrf]')?.content || '';
let state, tab, seq=0;
const node=(root,tag,txt,cls)=>{const out=document.createElement(tag); if(txt!==undefined)out.textContent=txt;if(cls)out.className=cls;root.append(out);return out;};
function currently(mark){return mark===seq;}
function msg(text='',fail=false){feedback.textContent=text;feedback.classList.toggle('danger',fail);}
async function api(name, params={}, action=false){
 const path='/api/method/rig_platform.operations_api.'+name;
 const response=await fetch(action?path:path+'?'+new URLSearchParams(params),action?{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Frappe-CSRF-Token':csrf},body:JSON.stringify(params)}:{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw Error(response.status===403?'هذه العملية خارج صلاحيتك.':'لم تتم العملية. راجع الحقول أو حاول مرة أخرى.');
 return (await response.json()).message;
}
function btn(root,txt,click,selected){const b=node(root,'button',txt);b.type='button';if(selected!==undefined)b.setAttribute('aria-pressed',String(selected));b.addEventListener('click',click);return b;}
function today(){const d=new Date(),offset=d.getTimezoneOffset(); return new Date(d-offset*60000).toISOString().slice(0,10);}
function input(parent,caption,key,options={}){
 const l=node(parent,'label',caption);const el=node(l,options.choices?'select':options.multi?'textarea':'input');el.name=key;
 el.required=options.required!==false;
 if(options.choices){for(const item of options.choices){const o=node(el,'option',item.label);o.value=item.id;}}
 else if(!options.multi)el.type=options.type||'text';
 if(options.value!==undefined)el.value=options.value;
 if(options.maxlength)el.maxLength=options.maxlength;
 if(options.inputmode)el.inputMode=options.inputmode;
 return el;
}
function form(root,title,send,configure,after){
 const f=node(root,'form');node(f,'h3',title);const fields=node(f,'div',undefined,'fields');configure(fields);
 const action=node(f,'button','تأكيد وحفظ');action.type='submit';
 const requestID=globalThis.crypto.randomUUID();
 function actionMessage(text,fail=false){
  const modal=f.closest('.rp-entry-panel');if(!modal){msg(text,fail);return;}
  const shell=modal.querySelector('.rp-entry-shell');let local=shell.querySelector('.ops-modal-feedback');
  if(!local){local=document.createElement('p');local.className='ops-modal-feedback';local.setAttribute('role','status');shell.querySelector('.rp-entry-content').before(local);}
  local.textContent=text;local.classList.toggle('danger',fail);
 }
 f.addEventListener('submit',async e=>{e.preventDefault();action.disabled=true;try{const values=Object.fromEntries(new FormData(f));await send({...values,request_key:requestID});actionMessage('حُفظ السجل. لا يترتب على الحفظ ترحيل مالي أو تغيير مخزون.');if(f.isConnected)await after();}catch(err){actionMessage(err.message,true);}finally{if(f.isConnected)action.disabled=false;}});
 return f;
}
function showWorkspace(d){
 state=d;nav.replaceChildren();const group=node(nav,'div',undefined,'actions place');
 for(const loc of state.locations.filter(x=>x.kind==='Base'))btn(group,loc.label,()=>select({id:loc.id,kind:'location'}),tab?.id===loc.id);
 const slots=node(nav,'div',undefined,'actions place');
 for(const loc of state.locations.filter(x=>x.kind==='Rig').sort((a,b)=>Number(a.slot||99)-Number(b.slot||99))){
  const button=btn(slots,loc.slot?`${loc.slot} • ${loc.label}`:loc.label+' • ربط المشهد غير معتمد',()=>loc.slot?openRig(loc,button):pending(),false);
 }
 if(!slots.children.length)slots.remove();
 if(state.can_read_transport)btn(group,'النقل',()=>select({kind:'transport'}),tab?.kind==='transport');
}
function pending(){view.replaceChildren();node(view,'p','هذا الموقع لا يملك ربطاً معتمداً بالصورة بعد.','muted');}
function openRig(loc,trigger){
 const safe=['Rig','Daily Report','HSE Incident','Repair Log','Spare Part'];
 const allowed=Array.isArray(loc.points)?loc.points.filter(p=>safe.includes(p)):[];
 view.replaceChildren();
 mountDiagramEntries(view,loc.id,'ar',{label:loc.label,allowedPoints:allowed,
  frameURL:'/api/method/rig_platform.animated_rigs.operations_frame?name=',
  back:()=>{view.replaceChildren();trigger.focus({preventScroll:true});},
  renderPanel:async (content,id,signal)=>{
   const draw=async()=>{
    if(signal.aborted)return;
    const next=document.createElement('div');
    node(next,'p',loc.label+' • اختبار خاص','muted');
    const choices=({'Daily Report':['Drilling'],'HSE Incident':['Safety'],'Repair Log':['Mechanical','Electrical','Camp Repair']})[id]||[];
    for(const kind of choices.filter(k=>loc.read.includes(k))){
     const rows=await api('entries',{location:loc.id,kind});
     if(signal.aborted)return;
     if(id==='Repair Log')node(next,'p','توثيق أولي منفصل. ليس اعتماداً لأمر صيانة أو سجل إصلاح مرحّل.','muted');
     drawEntries(next,loc,kind,rows,draw);
    }
    if(id==='Spare Part'&&loc.storeman){
     const rows=await api('dispatch_list',{location:loc.id});
     if(signal.aborted)return;
     node(next,'h3','حركة المخزن • توثيق فقط');
     if(!rows.length)node(next,'p','لا تحويلات لهذا المخزن.','muted');
     for(const row of rows)drawDispatch(next,row,loc,draw);
    }
    if(!signal.aborted)content.replaceChildren(next);
   };
   await draw();
  }});
}
async function select(t){tab=t;showWorkspace(state);const mark=++seq;view.replaceChildren();node(view,'p','جارٍ تحميل القسم…','muted');try{if(t.kind==='transport')await showTransport(mark);else {const loc=state.locations.find(x=>x.id===t.id);if(loc)await showLocation(loc,mark);}}catch(e){if(currently(mark)){view.replaceChildren();msg(e.message,true);}}}
async function showLocation(loc,mark){
 const data=await Promise.all(loc.read.map(k=>api('entries',{location:loc.id,kind:k})));
 const stock=loc.storeman?await api('dispatch_list',{location:loc.id}):[];
 if(!currently(mark))return;view.replaceChildren();node(view,'h2',loc.label);
 loc.read.forEach((k,i)=>drawEntries(view,loc,k,data[i],()=>select(tab)));
 if(loc.storeman){node(view,'h3','حركة المخزن • توثيق فقط','subhead');const grid=node(view,'div',undefined,'cards');if(!stock.length)node(grid,'p','لا تحويلات لهذا المخزن.','muted');stock.forEach(r=>drawDispatch(grid,r,loc));}
}
function drawEntries(root,loc,k,rows,refresh){
  node(root,'h3',labels[k]||k,'subhead');const cards=node(root,'div',undefined,'cards');
  if(!rows.length)node(cards,'p','لا سجلات في هذا القسم.','muted');
  for(const row of rows){
   const card=node(cards,'article',undefined,'card');node(card,'h3',row.summary);node(card,'p',`${row.activity_date} • ${stages[row.record_state]||row.record_state}`,'muted');
   if(k==='Drilling'){const m=node(card,'p');node(m,'bdi',row.amount);m.append(` ${row.unit==='ft'?'قدم':'متر'} • `);node(m,'bdi',row.duration_minutes);m.append(' دقيقة');}
   if(row.issues)node(card,'p',row.issues);if(row.details)node(card,'p',row.details);
   if(row.closure_note)node(card,'p',`سبب الإغلاق: ${row.closure_note}`);
   if(k==='Safety'&&loc.may_close_safety&&row.record_state==='Open')form(card,'إغلاق الحالة',v=>api('close_safety',{name:row.name,reason:v.reason},true),fs=>input(fs,'سبب الإغلاق','reason',{multi:true,maxlength:900}),refresh);
  }
  if(loc.write.includes(k))form(root,'سجل جديد: '+(labels[k]||k),v=>api('record_entry',{...v,location:loc.id,kind:k},true),fs=>{
   input(fs,'تاريخ العمل','activity_date',{type:'date',value:today()});input(fs,'ملخص','summary',{maxlength:180});
   if(k==='Drilling'){input(fs,'كمية الحفر','amount',{inputmode:'decimal',maxlength:22});input(fs,'الوحدة','unit',{choices:[{id:'m',label:'متر'},{id:'ft',label:'قدم'}]});input(fs,'المدة بالدقائق','duration_minutes',{type:'number'});input(fs,'العوائق والمشاكل','issues',{multi:true,required:false,maxlength:900});}
   input(fs,'التفاصيل','details',{multi:true,required:false,maxlength:900});
  },refresh);
}
function drawDispatch(root,row,loc,refresh=()=>select(tab)){
 const c=node(root,'article',undefined,'card');node(c,'h3',row.cargo);node(c,'p',`من ${row.origin_label} إلى ${row.destination_label}`);
 node(c,'p',`${row.driver_label} • ${row.truck_label}`,'muted');node(c,'p',`${row.item} • ${row.quantity} • ${stages[row.stage]||row.stage}`);
 if(row.received_quantity!==null&&row.received_quantity!==undefined)node(c,'p',`استلام: ${row.received_quantity} • استخدام: ${row.used_quantity||'0'}`);
 if(!loc)return;
 if(loc.id===row.origin&&row.stage==='Ordered')form(c,'تأكيد التسليم للناقل',v=>api('store_action',{name:row.name,action:'handover',quantity:v.qty,driver:row.driver,truck:row.truck},true),fs=>input(fs,'الكمية المسلّمة فعلاً','qty',{inputmode:'decimal',maxlength:22}),refresh);
 if(loc.id===row.destination&&row.stage==='In Transit')form(c,'تسجيل الاستلام',v=>api('store_action',{name:row.name,action:'receipt',quantity:v.qty},true),fs=>input(fs,'الكمية المستلمة فعلاً','qty',{inputmode:'decimal',maxlength:22}),refresh);
 if(loc.id===row.destination&&['Received','Receipt Difference'].includes(row.stage)&&Number(row.received_quantity)>Number(row.used_quantity))form(c,'تسجيل استخدام منفصل',v=>api('store_action',{name:row.name,action:'use',quantity:v.qty,purpose:v.purpose,request_key:v.request_key},true),fs=>{input(fs,'الكمية المستخدمة','qty',{inputmode:'decimal',maxlength:22});input(fs,'سبب الاستخدام','purpose',{maxlength:900});},refresh);
}
async function showTransport(mark){
 const rows=await api('dispatch_list');
 const counts=state.can_dispatch?await api('transport_overview',{month:tab.month||today().slice(0,7)}):null;
 if(!currently(mark))return;view.replaceChildren();node(view,'h2','النقل');
 if(counts){const c=node(view,'section',undefined,'card');node(c,'h3',`عدد الشاحنات الفعّالة: ${counts.truck_count}`);node(c,'p','التوصيلات المستلمة لكل سائق • قفل الشهر غير مفعّل في الاختبار.','muted');
  const mo=input(c,'شهر العرض','display_month',{type:'month',value:counts.month});mo.addEventListener('change',()=>{if(mo.value)select({kind:'transport',month:mo.value});});
  for(const d of counts.drivers)node(c,'p',`${d.display_name}: ${d.deliveries}`);
  if(state.locations.length>=2&&counts.drivers.some(d=>d.active)&&counts.trucks.length){
   form(view,'إصدار أمر إرسال',v=>api('issue_dispatch',v,true),fs=>{
    const locs=state.locations.map(x=>({id:x.id,label:x.label}));input(fs,'من','origin',{choices:locs}); const destination=input(fs,'إلى','destination',{choices:locs});destination.selectedIndex=1;
    input(fs,'السائق','driver',{choices:counts.drivers.filter(d=>d.active).map(d=>({id:d.name,label:d.display_name}))});input(fs,'الشاحنة','truck',{choices:counts.trucks.map(t=>({id:t.name,label:t.display_name}))});
    input(fs,'رمز الصنف من ERPNext','item',{maxlength:140});input(fs,'الكمية','quantity',{inputmode:'decimal',maxlength:22});input(fs,'بيان الحمولة','cargo',{maxlength:900,multi:true});
   },()=>select(tab));
  }
 }
 const grid=node(view,'div',undefined,'cards');if(!rows.length)node(grid,'p','لا سجلات للنقل بعد.','muted');rows.forEach(r=>drawDispatch(grid,r));
}
try{const initial=await api('workspace');msg();showWorkspace(initial);const first=initial.can_dispatch?{kind:'transport'}:null;if(first)await select(first);else if(initial.locations.length)node(view,'p','اختر الحفارة أو قاعدة الموقع.','muted');else msg('لا توجد مهام معتمدة لهذا الحساب.');}catch(e){msg(e.message,true);}
