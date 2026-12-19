const points=[
 ['Rig','هوية الحفارة','Rig identity',0],['Rig Status Change','حالة الحفارة','Rig status log',0],['Daily Report','دفتر الوردية','Shift log',0],['Daily Report Activity','الوقت والأنشطة','Time and activity',0],['Daily Report Crew','طاقم الوردية','Shift crew',0],['IADC Code','رموز التشغيل','IADC operation codes',0],
 ['Maintenance Rule','خطة الصيانة','Maintenance plan',1],['Repair Log','سجل الإصلاح','Repair log',1],['Rig Maintenance Order','أمر الصيانة','Maintenance order',1],['Rig Maintenance Reversal','عكس الصيانة','Maintenance reversal',1],['Spare Part','قطع الغيار','Spare parts',1],['WITSML Curve Map','خريطة القياسات','Measurement map',1],
 ['Crew Member','طاقم التشغيل','Operations crew',2],['Crew Certificate','شهادات الطاقم','Crew certificates',2],['Controlled Document','خزانة الوثائق','Document library',2],['HSE Incident','السلامة والحوادث','Safety & incidents',2],['Rig Hours Entry','ساعات الأفراد','Crew hours',2],
 ['Automation Report','تقارير النظام','System reports',3],['Copilot Proposal','مقترحات العمل','Work proposals',3],['Code Class','تصنيف النشاط','Activity classification',3],['Rate Tier','شرائح الأجر','Rate tiers',3]
];
// The points follow specific objects in the protected terminal stills. Coordinates
// refer to the native pixel sizes of those frames, not the containing dialog.
const widePoints=[[867,130],[880,190],[859,240],[879,292],[874,343],[894,402],[809,445],[932,455],[907,502],[963,529],[747,549],[835,360],[291,455],[255,493],[369,445],[825,505],[390,493],[1090,236],[1091,307],[1093,381],[1140,463]];
const tallPoints=[[363,291],[364,344],[356,395],[374,445],[365,495],[398,547],[336,576],[375,619],[467,666],[536,616],[424,687],[324,538],[148,545],[118,610],[198,568],[471,568],[216,630],[538,286],[546,356],[538,429],[539,501]];
const portrait='(max-width: 670px) and (orientation: portrait)';
const protectedFrames='/api/method/rig_platform.animated_rigs.frame?name=';
const copy={ar:{zones:['برج الحفارة وغرفة التحكم','منطقة المحركات والمضخات','الكرفان ومرافق الطاقم','مكتب العمليات'],pink:'نقاط الحفارة على المشهد',scene:'المس أي نقطة لفتح وظيفتها. المشهد توضيحي إلى أن نربط الخانة بحفارتها.',close:'إغلاق',unlinked:'هذا الموضع بانتظار اعتماد ربطه بحفارة حقيقية. الحفظ غير متاح.',waiting:'جاري تحميل بيانات النظام…',empty:'لا توجد سجلات لهذا القسم.',guard:'هذا القسم يُدار من خلال سير العمل الخاص به، أو لا يملك حسابك صلاحية قراءة البيانات.',readonly:'عرض فقط. لا يسمح هذا الحساب أو هذا النوع بإنشاء سجل من المخطط.',save:'حفظ سجل جديد',draft:'حفظ مسودة (من دون توقيع)',add:'إضافة صف',remove:'إزالة',saved:'تم الحفظ',fail:'لم يتم الحفظ. تأكد من البيانات والصلاحية ثم أعد المحاولة.',network:'تعذر تحميل هذا القسم. حاول مرة ثانية.'},en:{zones:['Derrick & control cabin','Engines & pumps','Caravan & crew quarters','Operations office'],pink:'Rig points on the scene',scene:'Tap a point to open its function. The scene is illustrative until this slot is linked to a real rig.',close:'Close',unlinked:'This slot still needs an approved real rig link. Saving is not available.',waiting:'Loading ERPNext data…',empty:'No records in this section yet.',guard:'This section is managed by its own workflow, or your account cannot read it.',readonly:'Read only. This type or account cannot create a record here.',save:'Save new record',draft:'Save as draft (no signature)',add:'Add row',remove:'Remove',saved:'Saved',fail:'Not saved. Check the data and your access, then try again.',network:'Could not load this section. Try again.'}};
const fieldsAr={report_date:'تاريخ التقرير',report_number:'رقم التقرير',well_name:'اسم البئر',operator_company:'المشغّل',contractor_company:'المقاول',toolpusher:'مشرف الحفارة',tour:'الوردية',tour_start:'بداية الوردية',tour_end:'نهاية الوردية',hours_contractor_dp:'ساعات المقاول',hours_operator_dp:'ساعات المشغّل',hours_without_dp:'الساعات من دون عمود حفر',hours_standby:'ساعات الانتظار',days_since_lta:'أيام منذ آخر إصابة',activities:'الوقت والأنشطة',crew:'طاقم الوردية',start_time:'وقت البداية',end_time:'وقت النهاية',operation_code:'رمز التشغيل',remarks:'ملاحظات',crew_position:'الوظيفة',employee_number:'رقم الموظف',crew_name:'اسم فرد الطاقم',hours:'الساعات',injured_initially:'مصاب في البداية',injured_this_tour:'أصيب في هذه الوردية',title:'العنوان',doc_kind:'نوع الوثيقة',revision:'الإصدار',valid_until:'صالحة إلى',person_name:'الاسم',certificate_kind:'نوع الشهادة',expiry_date:'تاريخ الانتهاء',position:'الوظيفة',status:'الحالة',incident_date:'تاريخ الحادث',incident_kind:'نوع الحادث',lost_days:'الأيام المفقودة',description:'الوصف',equipment:'المعدة',interval_hours:'الفترة بالساعات',last_service_date:'آخر صيانة',repair_date:'تاريخ الإصلاح',downtime_hours:'ساعات التوقف',repair_note:'تفاصيل الإصلاح',part_code:'رمز القطعة',part_name:'اسم القطعة'};
const append=(parent,tag,className,text)=>{const e=document.createElement(tag);if(className)e.className=className;if(text)e.textContent=text;parent.append(e);return e;};
function sourceMessage(data){
 try{
  let values=JSON.parse(data._server_messages||'[]');
  if(!Array.isArray(values))return '';
  return values.map(x=>{try{return JSON.parse(x).message||'';}catch{return ''}}).filter(x=>typeof x==='string'&&x.length<450).join(' ').slice(0,700);
 }catch{return '';}
}
const elementIds={v:0};
function controls(container,defs,words,language){
 const readers={};
 for(const f of defs){
  const label=language==='ar'?(fieldsAr[f.key]||f.label):f.label;
  if(f.kind==='rows'){
   const section=append(container,'fieldset','rp-entry-fieldset'),title=append(section,'legend','',label);title.id=`rig-field-${++elementIds.v}`;section.dataset.child=f.key;
   const rows=[],body=append(section,'div','rp-entry-rows');
   const add=append(section,'button','rp-pill',words.add);add.type='button';
   add.onclick=()=>{if(rows.length>=60)return;const row=append(body,'div','rp-entry-child');const entry=controls(row,f.fields,words,language);const remove=append(row,'button','rp-pill',words.remove);remove.type='button';const item={read:entry.value,row};rows.push(item);remove.onclick=()=>{const index=rows.indexOf(item);if(index>=0)rows.splice(index,1);row.remove();add.focus();};row.querySelector('input,select,textarea')?.focus();};
   readers[f.key]=()=>rows.map(r=>r.read());continue;
  }
  const wrap=append(container,'div','rp-entry-field'),id=`rig-field-${++elementIds.v}`,desc=append(wrap,'label','',label);desc.htmlFor=id;
  const node=append(wrap,f.kind==='Select'?'select':f.kind==='Small Text'?'textarea':'input','');node.id=id;node.required=f.required;
  if(f.kind==='Select'){
   append(node,'option','','').value='';
   for(const op of f.options||[])if(op){const opt=append(node,'option','',op);opt.value=op;}
  }else if(node.tagName==='INPUT'){
   node.type={Int:'number',Float:'number',Date:'date',Datetime:'datetime-local',Check:'checkbox'}[f.kind]||'text';
   if(f.kind==='Float')node.step='any';if(f.kind==='Int')node.step='1';if(node.type==='text')node.maxLength=140;
  }else node.maxLength=1500;
  if(f.required&&f.kind!=='Check')desc.append(' *');
  readers[f.key]=()=>f.kind==='Check'?Number(node.checked):node.value===''?'':(['Int','Float'].includes(f.kind)?Number(node.value):node.value);
 }
 return {value:()=>Object.fromEntries(Object.entries(readers).map(([key,read])=>[key,read()]))};
}
async function openDiagramPanel(container, rig, point, language, trigger){
 const words=copy[language], id=point[0], name=point[language==='ar'?1:2];
 const dialog=append(container,'dialog','rp-entry-panel rp-vesper-record');const shell=append(dialog,'section','rp-entry-shell rp-vesper-surface');const title=append(shell,'h3','',name);title.id=`rig-panel-title-${++elementIds.v}`;dialog.setAttribute('aria-labelledby',title.id);
 const close=append(shell,'button','rp-pill rp-entry-close',words.close);close.type='button';close.onclick=()=>dialog.close();
 const content=append(shell,'div','rp-entry-content');const status=append(content,'p','rp-diagram-state',rig?words.waiting:words.unlinked);status.setAttribute('role','status');
 const controller=new AbortController();dialog.addEventListener('close',()=>{controller.abort();dialog.remove();trigger.focus({preventScroll:true});},{once:true});dialog.showModal();
 if(!rig)return;
 const base='/api/method/rig_platform.diagram_entries.', headers={Accept:'application/json'};
 const target=base+'panel?'+new URLSearchParams({rig,point:id});
 try{
  const response=await fetch(target,{credentials:'same-origin',redirect:'error',cache:'no-store',headers,signal:controller.signal});if(!response.ok)throw Error('load');
  const data=(await response.json()).message;if(!data||!Array.isArray(data.rows)||!Array.isArray(data.form))throw Error('load');
  status.textContent=data.status==='guarded'?words.guard:data.rows.length?'':words.empty;
  if(data.rows.length){
   const cards=append(content,'div','rp-entry-summary');
   for(const record of data.rows){const entry=append(cards,'article','rp-entry-record');append(entry,'strong','',record.name);const human=Object.entries(record).filter(([k,v])=>k!=='name'&&v!==null&&v!==''&&v!==undefined);for(const [key,value] of human)append(entry,'span','',`${language==='ar'?fieldsAr[key]||key:key.replaceAll('_',' ')}: ${value}`);}
  }
  if(!data.form.length){if(data.status!=='guarded')append(content,'p','rp-diagram-state',words.readonly);return;}
  const form=append(content,'form','rp-entry-form');const control=controls(form,data.form,words,language);
  const feedback=append(form,'p','rp-entry-feedback');feedback.setAttribute('role','status');
  const send=append(form,'button','rp-pill rp-entry-submit',id.startsWith('Daily Report')?words.draft:words.save);send.type='submit';
  if(data.part){const child=form.querySelector(`[data-child="${data.part}"]`);child?.scrollIntoView({block:'nearest'});child?.querySelector('button')?.focus({preventScroll:true});}
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(send.disabled)return;const csrf=document.querySelector('meta[name=rig-csrf]')?.content;if(!csrf){feedback.textContent=words.fail;return;}
   send.disabled=true;feedback.textContent='';const body=new URLSearchParams({rig,point:id.startsWith('Daily Report')?'Daily Report':id,entry:JSON.stringify(control.value())});
   try{
    const response=await fetch(base+'save',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{...headers,'X-Frappe-CSRF-Token':csrf},body});
    const result=await response.json();if(!response.ok||!result.message?.name){feedback.textContent=[words.fail,sourceMessage(result)].filter(Boolean).join(' ');send.disabled=false;return;}
    feedback.textContent=`${words.saved}: ${result.message.name}`;for(const field of form.querySelectorAll('input,select,textarea,button'))field.disabled=true;
   }catch{feedback.textContent=words.fail;send.disabled=false;}
  });
 }catch{if(!controller.signal.aborted)status.textContent=words.network;}
}
export function mountDiagramEntries(container,rig,language){
 const words=copy[language]||copy.ar;
 const viewer=append(container,'section','rp-photo-viewer');viewer.setAttribute('aria-label',words.pink);
 const legend=append(viewer,'p','rp-photo-legend',words.scene);
 const diagram=append(viewer,'div','rp-photo-points');
 const picture=append(diagram,'picture','rp-photo-frame');const source=append(picture,'source');source.media=portrait;source.srcset=protectedFrames+'v-last.webp';
 const image=append(picture,'img','');image.src=protectedFrames+'terminal.png';image.alt='';image.decoding='async';
 image.addEventListener('load',()=>diagram.classList.add('rp-photo-loaded'));
 image.addEventListener('error',()=>{legend.textContent=words.network;diagram.classList.remove('rp-photo-loaded');});
 for(const [i,point] of points.entries()){
  const item=append(diagram,'button','rp-scene-point');item.type='button';item.dataset.point=point[0];item.setAttribute('aria-haspopup','dialog');
  const name=point[language==='ar'?1:2];item.setAttribute('aria-label',name);
  item.style.setProperty('--wide-x',(widePoints[i][0]/1280*100).toFixed(3)+'%');item.style.setProperty('--wide-y',(widePoints[i][1]/720*100).toFixed(3)+'%');
  item.style.setProperty('--tall-x',(tallPoints[i][0]/576*100).toFixed(3)+'%');item.style.setProperty('--tall-y',((tallPoints[i][1]-230)/560*100).toFixed(3)+'%');
  const dot=append(item,'span','rp-scene-marker',String(i+1));dot.setAttribute('aria-hidden','true');
  append(item,'span','rp-scene-caption',name);item.onclick=()=>void openDiagramPanel(container,rig,point,language,item);
 }
 return viewer;
}
