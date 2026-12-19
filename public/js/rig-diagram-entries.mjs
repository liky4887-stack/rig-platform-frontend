const points=[
 ['Rig','هوية الحفارة','Rig identity',0],['Rig Status Change','حالة الحفارة','Rig status log',0],['Daily Report','دفتر الوردية','Shift log',0],['Daily Report Activity','الوقت والأنشطة','Time and activity',0],['Daily Report Crew','طاقم الوردية','Shift crew',0],['IADC Code','رموز التشغيل','IADC operation codes',0],
 ['Maintenance Rule','خطة الصيانة','Service plan',1],['Repair Log','سجل الإصلاح','Repair log',1],['Rig Maintenance Order','أمر الصيانة','Work order',1],['Rig Maintenance Reversal','عكس الصيانة','Reverse order',1],['Spare Part','قطع الغيار','Spare parts',1],['WITSML Curve Map','خريطة القياسات','WITSML map',1],
 ['Crew Member','طاقم التشغيل','Rig crew',2],['Crew Certificate','شهادات الطاقم','Certificates',2],['Controlled Document','خزانة الوثائق','Documents',2],['HSE Incident','السلامة والحوادث','Safety & incidents',2],['Rig Hours Entry','ساعات الأفراد','Crew hours',2],
 ['Automation Report','تقارير النظام','System reports',3],['Copilot Proposal','مقترحات العمل','Work proposals',3],['Code Class','تصنيف النشاط','Activity classes',3],['Rate Tier','شرائح الأجر','Rate tiers',3]
];
// Image-space coordinates: each row pins the dot to a pictured feature and
// puts the name nearby. Each generated image has its own geometry.
export const sceneVariants={
 wide:{file:'rig-landscape.webp',size:[1280,714],anchors:[
 [645,90,549,85],[646,233,751,223],[565,412,490,360],[642,411,641,294],[605,454,507,469],[691,446,762,341],
 [770,471,857,385],[825,491,925,427],[886,476,970,327],[915,520,962,550],[876,575,822,634],[968,493,986,493],
 [1064,519,1125,411],[1129,526,1162,466],[1169,555,1155,646],[1226,573,1173,691],[1091,562,1084,603],
 [107,528,101,460],[153,515,238,394],[187,522,266,570],[214,501,144,619],
 ]},
 portrait:{file:'rig-portrait.webp',size:[714,1280],anchors:[
 [369,144,222,149],[365,352,511,356],[289,649,177,554],[369,628,458,525],[331,686,312,765],[410,658,480,583],
 [79,679,101,625],[145,716,223,713],[51,730,90,761],[49,793,103,909],[132,814,238,956],[186,793,216,842],
 [563,715,498,697],[622,727,603,639],[665,751,597,805],[575,761,451,856],[627,778,601,909],
 [534,1013,421,1025],[594,996,589,959],[639,1033,494,1123],[685,1012,592,1184],
 ]},
};
const mediaBase='/api/method/rig_platform.animated_rigs.frame?name=';
const portraitViewport='(max-width:700px) and (orientation:portrait)';
const sceneLabels={ar:{back:'كل الحفارات',example:'مشهد توضيحي مولّد',loading:'جاري تحميل المشهد…',areas:['برج الحفر وسطح الحفر','المحركات والمضخات','الكرفان ومرافق الطاقم','مكتب العمليات']},en:{back:'All rigs',example:'Generated illustrative scene',loading:'Loading scene…',areas:['Derrick and drill floor','Engines and pumps','Caravan and crew quarters','Operations office']}};
const copy={ar:{pink:'نقاط الحفارة على المشهد',close:'إغلاق',unlinked:'هذا الموضع بانتظار اعتماد ربطه بحفارة حقيقية. الحفظ غير متاح.',waiting:'جاري تحميل بيانات النظام…',empty:'لا توجد سجلات لهذا القسم.',guard:'هذا القسم يُدار من خلال سير العمل الخاص به، أو لا يملك حسابك صلاحية قراءة البيانات.',readonly:'عرض فقط. لا يسمح هذا الحساب أو هذا النوع بإنشاء سجل من المخطط.',save:'حفظ سجل جديد',draft:'حفظ مسودة (من دون توقيع)',add:'إضافة صف',remove:'إزالة',saved:'تم الحفظ',fail:'لم يتم الحفظ. تأكد من البيانات والصلاحية ثم أعد المحاولة.',network:'تعذر تحميل هذا القسم. حاول مرة ثانية.'},en:{pink:'Rig points on the scene',close:'Close',unlinked:'This slot still needs an approved real rig link. Saving is not available.',waiting:'Loading ERPNext data…',empty:'No records in this section yet.',guard:'This section is managed by its own workflow, or your account cannot read it.',readonly:'Read only. This type or account cannot create a record here.',save:'Save new record',draft:'Save as draft (no signature)',add:'Add row',remove:'Remove',saved:'Saved',fail:'Not saved. Check the data and your access, then try again.',network:'Could not load this section. Try again.'}};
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
async function openDiagramPanel(container, rig, point, language, trigger, renderPanel){
 const words=copy[language], id=point[0], name=point[language==='ar'?1:2];
 const dialog=append(container,'dialog','rp-entry-panel rp-vesper-record');const shell=append(dialog,'section','rp-entry-shell rp-vesper-surface');const title=append(shell,'h3','',name);title.id=`rig-panel-title-${++elementIds.v}`;dialog.setAttribute('aria-labelledby',title.id);
 const close=append(shell,'button','rp-pill rp-entry-close',words.close);close.type='button';close.onclick=()=>dialog.close();
 const content=append(shell,'div','rp-entry-content');const status=append(content,'p','rp-diagram-state',rig?words.waiting:words.unlinked);status.setAttribute('role','status');
 const controller=new AbortController();dialog.addEventListener('close',()=>{controller.abort();dialog.remove();trigger.focus({preventScroll:true});},{once:true});dialog.showModal();
 if(!rig)return;
 if(renderPanel){
  try{await renderPanel(content,id,controller.signal);if(status.isConnected)status.remove();}
  catch{if(!controller.signal.aborted)status.textContent=words.network;}
  return;
 }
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
export function mountDiagramEntries(container,rig,language,{back,label,allowedPoints,renderPanel,frameURL}){
 const words=copy[language]||copy.ar, scene=sceneLabels[language]||sceneLabels.ar, ar=language==='ar';
 const viewer=append(container,'dialog','rp-photo-viewer');viewer.setAttribute('aria-label',label||words.pink);
 const viewport=append(viewer,'div','rp-photo-pan');viewport.tabIndex=0;viewport.setAttribute('aria-label',words.pink);viewport.dir='ltr';
 const diagram=append(viewport,'div','rp-photo-points');
 const image=append(diagram,'img','rp-photo-frame');image.alt='';image.decoding='async';image.fetchPriority='high';
 const navigation=append(viewer,'button','rp-scene-back','‹');navigation.type='button';navigation.setAttribute('aria-label',scene.back);navigation.title=scene.back;
 navigation.onclick=()=>viewer.close();viewer.addEventListener('close',back,{once:true});
 append(viewer,'small','rp-scene-note',scene.example);
 const status=append(viewer,'p','rp-scene-status',scene.loading);status.setAttribute('role','status');
 const svgNS='http://www.w3.org/2000/svg';
 const leaders=document.createElementNS(svgNS,'svg');leaders.setAttribute('preserveAspectRatio','none');leaders.setAttribute('aria-hidden','true');leaders.classList.add('rp-scene-leaders');diagram.append(leaders);
 const records=[];
 const selector=matchMedia(portraitViewport), events=new AbortController();
 viewer.addEventListener('close',()=>events.abort(),{once:true});
 let variant;
 image.addEventListener('load',()=>{
  if(!variant||image.naturalWidth!==variant.size[0]||image.naturalHeight!==variant.size[1]){status.textContent=words.network;return;}
  diagram.classList.add('rp-photo-loaded');status.hidden=true;
 });
 image.addEventListener('error',()=>{status.hidden=false;status.textContent=words.network;diagram.classList.remove('rp-photo-loaded');});
 function layout(){
  const choice=selector.matches?'portrait':'wide';
  if(variant===sceneVariants[choice])return;
  variant=sceneVariants[choice];const [w,h]=variant.size;
  diagram.dataset.scene=choice;diagram.style.setProperty('--rp-scene-ratio',String(w/h));
  diagram.classList.remove('rp-photo-loaded');status.hidden=false;status.textContent=scene.loading;
  leaders.setAttribute('viewBox',`0 0 ${w} ${h}`);
  for(const {idx,line,item} of records){
   const [x,y,lx,ly]=variant.anchors[idx];
   for(const [key,val] of Object.entries({x1:x,y1:y,x2:lx,y2:ly}))line.setAttribute(key,val);
   for(const [key,val] of Object.entries({x:x/w,y:y/h,lx:lx/w,ly:ly/h}))item.style.setProperty(`--${key}`,`${val*100}%`);
  }
  image.src=(frameURL||mediaBase)+variant.file;
 }
 for(const [i,area] of scene.areas.entries()){
  const zone=append(diagram,'div','rp-scene-zone');zone.dataset.zone=String(i);zone.setAttribute('role','group');zone.setAttribute('aria-label',area);
  for(const [idx,point] of points.entries()){
   if(point[3]!==i||(allowedPoints&&!allowedPoints.includes(point[0])))continue;
   const line=document.createElementNS(svgNS,'line');line.dataset.zone=String(i);
   leaders.append(line);
   const item=append(zone,'button','rp-scene-point');item.type='button';item.dataset.point=point[0];item.setAttribute('aria-haspopup','dialog');
   const name=point[ar?1:2];
   records.push({idx,line,item});
   append(item,'span','rp-scene-marker').setAttribute('aria-hidden','true');
   const caption=append(item,'span','rp-scene-caption',name);
   item.onclick=()=>void openDiagramPanel(viewer,rig,point,language,item,renderPanel);
   item.addEventListener('focus',()=>{if(item.matches(':focus-visible'))caption.scrollIntoView({block:'nearest',inline:'nearest'});});
  }
 }
 selector.addEventListener('change',layout,{signal:events.signal});layout();viewer.showModal();navigation.focus({preventScroll:true});return viewer;
}
