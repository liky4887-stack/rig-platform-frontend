// Normalized geometry from the two approved terminal stills. These are scene
// regions, never rig names or asset IDs from the operations database.
const wide=[
 {name:'left',at:[.424,.449],size:[.116,.49],points:[['tower',.424,.272],['floor',.427,.428],['base',.421,.642]]},
 {name:'middle',at:[.678,.416],size:[.134,.61],points:[['tower',.676,.190],['floor',.689,.376],['base',.681,.644]]},
 {name:'right',at:[.853,.451],size:[.126,.50],points:[['tower',.850,.271],['floor',.858,.420],['base',.863,.635]]},
];
const upright=[
 {name:'left',at:[.403,.449],size:[.135,.224],points:[['tower',.404,.354],['floor',.402,.432]]},
 {name:'middle',at:[.632,.406],size:[.155,.333],points:[['tower',.628,.290],['floor',.637,.401],['base',.640,.570]]},
 {name:'right',at:[.81,.475],size:[.113,.259],points:[['tower',.807,.379],['floor',.812,.449],['base',.812,.557]]},
 {name:'edge',at:[.937,.421],size:[.122,.323],points:[['tower',.937,.294],['floor',.955,.393]]},
];
// The first locked-off assembled yard has its own verified positions. Across
// the moving lane shots no screen-fixed marker is shown.
const firstWide=[
 {name:'left',at:[.247,.436],size:[.12,.50],points:[['tower',.247,.199],['floor',.247,.414],['base',.245,.655]]},
 {name:'middle',at:[.498,.397],size:[.146,.69],points:[['tower',.499,.071],['floor',.496,.347],['base',.49,.711]]},
 {name:'right',at:[.752,.434],size:[.124,.50],points:[['tower',.754,.199],['floor',.75,.411],['base',.750,.655]]},
];
const firstPortrait=[
 {name:'left',at:[.215,.511],size:[.146,.365],points:[['tower',.217,.357],['floor',.212,.461],['base',.214,.681]]},
 {name:'middle',at:[.502,.474],size:[.159,.518],points:[['tower',.500,.235],['floor',.497,.402],['base',.500,.728]]},
 {name:'right',at:[.771,.511],size:[.146,.365],points:[['tower',.770,.358],['floor',.772,.462],['base',.769,.683]]},
];
// General tour points. The approved stills show a caravan and people in PPE;
// the scene supplies no crew identity, caravan contents, or record association.
const terminalPoints={wide:[['caravan',.231,.642],['crew',.656,.741]],upright:[['caravan',.270,.560],['crew',.803,.596]]};
const copy={
 ar:{rigs:{left:'الحفارة اليسرى في المشهد',middle:'الحفارة الوسطى في المشهد',right:'الحفارة اليمنى في المشهد',edge:'الحفارة عند الطرف الأيمن'},points:{
 tower:['برج الحفر','الهيكل العلوي الظاهر في اللقطة. في قسم الإدارة والأسطول، تظهر قواعد الصيانة الوقائية للمعدات المرتبطة بالحفارة.'],
 floor:['منصة الحفر','المنصة المرتفعة في المشهد. في Rig Platform، يوثّق التقرير اليومي نشاط الحفارة حسب التاريخ والوردية.'],
 base:['قاعدة الحفارة','الهيكل السفلي قرب الأرض. تجمع النظرة العامة في Rig Platform حالة الحفارة ونوعها وموقعها وقطع الغيار المسجلة لها.'],
 caravan:['كرفان الموقع','الكرفان الظاهر في ساحة الحفارات مثال لمرافق الموقع. تظهر مستندات الحفارة المعتمدة للعرض في قسم النظرة العامة، ولا تعرض الجولة محتويات هذا الكرفان أو وظيفته.'],
 crew:['طاقم الموقع','يظهر أفراد بمعدات حماية في الساحة. يمكن تسجيل دور كل فرد وساعات عمله في التقرير اليومي للحفارة. الجولة لا تعرّف بالأشخاص الظاهرين.']},
 unlinked:'لا يوجد سجل معدات مربوط بهذه النقطة في المعاينة.',general:'معلومة عن الجولة، وليست سجلاً من حفارة بعينها.',records:'ملفات الحفارات',close:'إغلاق التفاصيل',pointGroup:'التنقل بين نقاط الجولة',eyebrow:'الجولة الميدانية'},
 en:{rigs:{left:'Left rig in this scene',middle:'Center rig in this scene',right:'Right rig in this scene',edge:'Rig at the right edge'},points:{
 tower:['Derrick','The upper rig structure visible here. In Administration & fleet, Rig Platform shows preventive maintenance rules for equipment linked to a rig.'],
 floor:['Drill floor','The raised platform visible here. In Rig Platform, a daily report records a rig’s activities by date and tour.'],
 base:['Rig base','The lower structure near the ground. Rig Platform’s Overview shows a rig’s status, type, location, and recorded spare parts.'],
 caravan:['Site caravan','The caravan in the yard is an example of a site facility. Controlled documents for a rig appear in its Overview. The tour does not show the contents or use of this caravan.'],
 crew:['Field crew','The scene shows people wearing protective equipment. The rig’s daily report can record each crew member’s role and hours. The tour does not identify the people shown.']},
 unlinked:'No equipment record is linked to this point in the preview.',general:'Tour information, not a record for a specific rig.',records:'Rig workspaces',close:'Close details',pointGroup:'Switch tour point',eyebrow:'Field tour'}
};
function create(tag,name,container){const el=document.createElement(tag);el.className=name;container.append(el);return el;}
function button(name,container){const b=create('button',name,container);b.type='button';return b;}
function position(el,x,y){el.style.left=`${x*100}%`;el.style.top=`${y*100}%`;}
export function mountHotspots(stage,surface,isVertical,language,openRecords,{arrival=false}={}){
 if(!surface)return {sync(){},layout(){},localize(){},close(){}};
 let geometry=null,auto=false;
 const target=create('div','rp-rig-targets',stage);target.hidden=true;
 const area=create('div','rp-rig-areas',target), markers=create('div','rp-rig-points',target);
 const rigRecords=create('a','rp-pill rp-rig-entry',stage);rigRecords.href=arrival?'/rig-platform-animated?entry=records':'#fleet';rigRecords.hidden=true;
 const panel=create('section','rp-point-panel rig-glass-detail',stage);panel.hidden=true;panel.setAttribute('role','region');panel.setAttribute('aria-labelledby','rp-point-title');
 const close=button('rp-point-close',panel);close.textContent='×';
 const identity=create('div','rp-point-identity',panel);
 const words=create('div','rp-point-words',identity);
 const kindLabel=create('span','rp-point-kicker',words);
 const title=create('h2','rp-point-title',words);title.id='rp-point-title';
 const description=create('p','rp-point-description',panel);
 const foot=create('div','rp-point-footer',panel);
 const caveat=create('p','rp-point-data',foot);
 const records=create('a','rp-pill rp-point-records',foot);records.href=arrival?'/rig-platform-animated?entry=records':'#fleet';
 for(const link of [records,rigRecords])link.addEventListener('click',event=>{closePoint(false);openRecords?.(event);});
 const switcher=create('div','rp-point-switcher',panel);switcher.setAttribute('role','group');
 let active=null, open=null, visible=false, pointFocus=null, rigs=[];
 function labels(){return copy[language()]||copy.ar;}
 function renderRigs(){area.replaceChildren();rigs=(geometry||[]).map(g=>{
  const b=button('rp-rig-area',area);b.dataset.sceneRig=g.name;position(b,...g.at);
  b.style.width=`${g.size[0]*100}%`;b.style.height=`${g.size[1]*100}%`;
  b.addEventListener('click',e=>{if(active!==g||auto)choose(g);if(e.detail===0&&active)markers.querySelector('button')?.focus({preventScroll:true});});
  return {b,g};
 });localize();}
 function closePoint(restore=false){open=null;panel.hidden=true;rigRecords.hidden=arrival||!active||auto;markers.querySelectorAll('button').forEach(b=>b.setAttribute('aria-expanded','false'));if(restore)pointFocus?.focus({preventScroll:true});pointFocus=null;}
 close.onclick=()=>closePoint(true);
 stage.addEventListener('click',e=>{if(open&&!panel.contains(e.target)&&!target.contains(e.target))closePoint(false);});
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();closePoint(true);}});
 stage.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(open){e.preventDefault();closePoint(true);}else if(active){e.preventDefault();const b=rigs.find(entry=>entry.g===active)?.b;choose(geometry?.[1]||null,true);b?.focus({preventScroll:true});}});
 function choose(g,automatic=false){
  active=g;auto=automatic;closePoint();rigRecords.hidden=arrival||!g||auto;markers.replaceChildren();switcher.replaceChildren();
  rigs.forEach(({b,g})=>b.setAttribute('aria-pressed',String(active===g&&!auto)));
  if(!active)return;
  const general=geometry===wide?terminalPoints.wide:geometry===upright?terminalPoints.upright:[];
  [...active.points,...general.filter(([kind])=>!arrival||kind!=='caravan')].forEach(([kind,x,y])=>{
   const p=button('rp-rig-point',markers);position(p,x,y);p.dataset.component=kind;if(kind==='crew'||kind==='caravan')p.dataset.general='true';
   p.setAttribute('aria-expanded','false');p.setAttribute('aria-controls','rp-point-detail');
   p.setAttribute('aria-label',labels().points[kind][0]);
   p.onclick=e=>showPoint(kind,p,e.detail===0);
   const nav=button('rp-point-switch',switcher);nav.dataset.component=kind;
   nav.onclick=()=>showPoint(kind,p,false);
  });
  localize();
 }
 function showPoint(kind,p,keyboard){
  open=kind;pointFocus=p;rigRecords.hidden=true;
  markers.querySelectorAll('button').forEach(b=>b.setAttribute('aria-expanded',String(b===p)));
  localize();panel.hidden=false;if(keyboard)close.focus({preventScroll:true});
 }
 panel.id='rp-point-detail';
 function localize(){const L=labels();rigs.forEach(({b,g})=>b.setAttribute('aria-label',L.rigs[g.name]));markers.querySelectorAll('button').forEach(b=>b.setAttribute('aria-label',L.points[b.dataset.component][0]));close.setAttribute('aria-label',L.close);records.textContent=L.records;rigRecords.textContent=L.records;switcher.setAttribute('aria-label',L.pointGroup);switcher.querySelectorAll('button').forEach(b=>{b.textContent=L.points[b.dataset.component][0];b.setAttribute('aria-pressed',String(b.dataset.component===open));});if(open){[title.textContent,description.textContent]=L.points[open];kindLabel.textContent=L.eyebrow;caveat.textContent=open==='crew'||open==='caravan'?L.general:L.unlinked;}}
 function layout(){
  if(!visible)return;
  const c=surface.getBoundingClientRect(),s=stage.getBoundingClientRect();
  const style=getComputedStyle(surface);
  const fit=style.objectFit==='cover'?Math.max:Math.min;
  const ratio=fit(c.width/surface.width,c.height/surface.height);
  const w=surface.width*ratio,h=surface.height*ratio;
  const anchors=style.objectPosition.split(' ').map(value=>value.endsWith('%')?parseFloat(value)/100:.5);
  Object.assign(target.style,{width:`${w}px`,height:`${h}px`,left:`${c.left-s.left+(c.width-w)*anchors[0]}px`,top:`${c.top-s.top+(c.height-h)*anchors[1]}px`});
 }
 function sync(frame,end,vertical=isVertical){
  const g=vertical&&end===852&&frame>=829?upright:!vertical&&frame===end?wide:
    vertical&&end===852&&frame>=150&&frame<=215?firstPortrait:
    !vertical&&frame>=174&&frame<=220?firstWide:null;
  if(g===geometry)return;
  geometry=g;visible=Boolean(g);target.hidden=!visible;
  renderRigs();choose(g?.[1]||null,true);if(visible)layout();
 }
 localize();
 return {sync,layout,localize,close:closePoint};
}
