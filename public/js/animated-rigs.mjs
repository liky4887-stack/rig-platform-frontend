import {YARD_HEIGHT,YARD_WIDTH,YARD_TERMINAL,unit,yardFrameAt} from './animated-yard-frames.mjs';
import {ScrollFilm,enhancedLandscape} from './animated-scroll-preload.mjs?v=5';
import {mountHotspots} from './animated-rig-hotspots.mjs?v=7';

import {SourceScrollFilm} from './source-scroll-film.mjs?v=3';
import {mountPostTour} from './rig-post-tour.mjs?v=3';
import {mountSplitSlider} from './rig-split-slider.mjs?v=1';
import {mountWordmarkFooter} from './rig-wordmark-footer.mjs?v=1';

const root=document.querySelector('#rig-animated');
const end='/api/method/rig_platform.animated_rigs.';
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const portrait=window.matchMedia('(orientation: portrait)');
const manifest=document.querySelector('#rig-portrait-track');
const verticalTrack=manifest?JSON.parse(manifest.textContent):null;
const initialUrl=new URL(location.href);
history.scrollRestoration='manual';
// Preserve history traversal, while ordinary reloads of an old anchor still
// restart the tour. An explicit post-login entry always opens the same overlay.
const historyEntry=performance.getEntriesByType('navigation')[0]?.type==='back_forward';
if(initialUrl.hash==='#fleet'&&!historyEntry){initialUrl.hash='';history.replaceState(history.state,'',initialUrl);}
const urlMode=initialUrl.searchParams;
const enterRecords=urlMode.get('entry')==='records'||initialUrl.hash==='#fleet';
const tourURL=new URL(location.pathname,location.origin);
for(const key of ['view','quality','_rig_track'])if(urlMode.has(key))tourURL.searchParams.set(key,urlMode.get(key));
const returnURL=new URL(tourURL);returnURL.searchParams.set('entry','records');
const loginLink=language=>{
 const target=new URL('/login',location.origin);target.searchParams.set('redirect-to',returnURL.pathname+returnURL.search);
 if(language==='en')target.searchParams.set('_lang','en');return target.pathname+target.search;
};
const knownTrack=value=>value==='portrait'||value==='landscape'?value:null;
const explicitView=knownTrack(urlMode.get('view'));
const autoHint=knownTrack(urlMode.get('_rig_track'));
function deviceTrack(){
 const touch=navigator.maxTouchPoints>0;
 const screenUpright=touch&&screen.height>screen.width*1.08&&screen.orientation?.type?.startsWith('portrait');
 return portrait.matches||screenUpright?'portrait':'landscape';
}
const selectedTrack=explicitView||autoHint||deviceTrack();
const nativeTrack=verticalTrack&&selectedTrack==='portrait'?verticalTrack:null;
root.dataset.track=nativeTrack?'portrait':'landscape';
// Some tablet browsers settle or rotate after module evaluation. Give the
// viewport time to settle, then reopen that mode before showing any other clip.
if(verticalTrack&&!explicitView){
 let orientationTimer;
 const reconcile=()=>{
  clearTimeout(orientationTimer);
  root.classList.toggle('rp-track-switch',!root.classList.contains('rp-records-open')&&location.hash!=='#fleet'&&deviceTrack()!==selectedTrack);
  orientationTimer=setTimeout(()=>{
   if(document.hidden||root.classList.contains('rp-records-open')||location.hash==='#fleet'||urlMode.get('entry')==='records')return;
   const next=deviceTrack();
   if(next===selectedTrack)return;
   const target=new URL(location.href);target.searchParams.set('_rig_track',next);
   // A racing native viewport update must not cause a rapid navigation loop.
   try{
    const previous=JSON.parse(sessionStorage.getItem('rp-orientation-navigation')||'null');
    if(previous&&previous.track!==next&&Date.now()-previous.time<2500){
     orientationTimer=setTimeout(reconcile,2500);return;
    }
    sessionStorage.setItem('rp-orientation-navigation',JSON.stringify({track:next,time:Date.now()}));
   }catch{/* Session storage may be off; the URL hint still makes the next entry deterministic. */}
   history.scrollRestoration='manual';location.replace(target);
  },340);
 };
 portrait.addEventListener('change',reconcile);
 screen.orientation?.addEventListener?.('change',reconcile);
 window.visualViewport?.addEventListener('resize',reconcile,{passive:true});
 window.addEventListener('pageshow',reconcile);
 document.addEventListener('visibilitychange',reconcile);
 reconcile();
}
const film=root.dataset.film==='yes'||Boolean(nativeTrack);
const compact=navigator.deviceMemory>0&&navigator.deviceMemory<=2;
const wideEnhancement=!nativeTrack&&root.dataset.enhancedWide==='yes'&&!compact?enhancedLandscape:null;
const loadTrack=nativeTrack?nativeTrack.enhanced&&!compact?{...nativeTrack,kind:'portrait-high'}:nativeTrack:wideEnhancement;
const wantsSource=urlMode.get('quality')==='source';
const sourceTrack=!wantsSource?null:nativeTrack&&root.dataset.sourcePortrait==='yes'&&nativeTrack.samples.length===192?{...nativeTrack,kind:'portrait'}:!nativeTrack&&root.dataset.sourceLandscape==='yes'?{...enhancedLandscape,kind:'landscape'}:null;
root.dataset.quality=sourceTrack?'source':wantsSource?'unavailable':compact?'compact':'enhanced';
const terminalFrame=nativeTrack?.terminal||YARD_TERMINAL;
const span=.94;
const cuts=nativeTrack?[0,nativeTrack.starts[1],nativeTrack.starts[2],nativeTrack.starts[4],terminalFrame+1]:[49,194,338,611,999];
const chapterOffsets=nativeTrack?[0,...[1,2,4].map(i=>nativeTrack.starts[i]/terminalFrame*span)]:[0,.265,.465,.8];
if(nativeTrack)root.classList.add('rp-native-portrait');
if(film)root.classList.add('rp-loading');
const ar={intro:'من الأرض إلى الميدان',hint:'مرّر لمتابعة البناء، ثم افتح سجلات الحفارات.',rigs:'سجلات الحفارات',source:'RIG PLATFORM · قراءة فقط',ops:'لوحة التشغيل',read:'السجلات',lang:'English',loading:'جاري التحميل…',empty:'لا توجد سجلات متاحة.',denied:'لا تتوفر صلاحية عرض هذا القسم.',failed:'تعذر تحميل البيانات من Rig Platform.',noFilm:'الفيديو الخاص غير متاح في هذه النسخة.',scope:'السجلات التالية تخص الحفارة. تخصيص سجل لقطعة يتطلب ربطه بمعدة داخل النظام.',docs:'المستندات',stock:'قطع الغيار المسجلة',rules:'الصيانة الوقائية',moves:'كميات أوامر الصيانة',component:'المعدات المرتبطة',pick:'اختر حفارة لعرض سجلاتها.',noAsset:'لا توجد معدات مرتبطة يمكن عرضها لهذا الحساب.',assetOnly:'سجلات هذه المعدة فقط. المخزون والمستندات المعروضة على مستوى الحفارة ليست منسوبة إليها.',linked:'رصيد الصنف المرتبط غير متحقق',limit:'يعرض هذا القسم أول السجلات المتاحة.',notStock:'الكمية تخص أمر الصيانة، وليست رصيد المخزون.',tag:'جولة ميدانية',parts:['من القاعدة إلى البرج','ساحة الحفارات','بين الساحة والسكن','سجلات الحفارات'],detail:['ترتفع مستويات الحفارات تباعاً على القاعدة.','مشهد واسع للساحة ومعدات الميدان.','المسار بمحاذاة الكرفانات في الساحة.','تابع إلى السجلات التي يسمح حسابك بالاطلاع عليها.'],fields:[['الهيكل السفلي','طابق الحفر','برج الحفر'],['حفارات برية','معدات ميدانية'],['مسار الموقع','كرفانات الموقع'],['Rig Platform','للقراءة فقط']]};
const en={intro:'From the ground to the field',hint:'Scroll through the build, then open the rig records.',rigs:'Rig records',source:'RIG PLATFORM · READ ONLY',ops:'Operations',read:'Records',lang:'العربية',loading:'Loading…',empty:'No records are available.',denied:'You do not have access to this section.',failed:'Rig Platform data could not be loaded.',noFilm:'The private film is not available in this copy.',scope:'These records belong to the rig. A record needs an equipment link in Rig Platform to be shown against a component.',docs:'Controlled documents',stock:'Recorded spare parts',rules:'Preventive maintenance',moves:'Maintenance order quantities',component:'Linked equipment',pick:'Select a rig to see its records.',noAsset:'No linked equipment is available to this account.',assetOnly:'Only records linked to this asset are shown. Rig-level documents and stock are not attributed to it.',linked:'Linked item stock not verified',limit:'This view shows the first available records.',notStock:'Order quantity is not stock on hand.',tag:'FIELD TOUR',parts:['From base to derrick','The rig yard','Along the camp lane','Rig records'],detail:['The rigs take shape one level at a time.','A wide view of the yard and field equipment.','The site lane runs past the caravans.','Continue to the records your account can access.'],fields:[['Substructure','Drill floor','Derrick'],['Land rigs','Field equipment'],['Site lane','Site caravans'],['Rig Platform','Read only']]};
let lang='ar', L=ar, fleet=null, detail=null, current=null, asset=null, activeRequest=null, error=false;
let rigTab='overview',entryFromScene=false,demo=null;
const node=(n,cls,value)=>{const e=document.createElement(n);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;};
const append=(n,cls,value,parent)=>{const e=node(n,cls,value);parent.append(e);return e;};
const label=(value)=>value===null || value===undefined || value===''?'—':String(value);
const link=(text,url,parent)=>{const a=append('a','rp-pill',text,parent);a.href=url;return a;};
const header=append('nav','rp-record-nav',undefined,root);
const dock=append('div','rp-nimbus-dock',undefined,header);
const bubble=append('span','rp-nimbus-bubble',undefined,dock);bubble.setAttribute('aria-hidden','true');
function dockAction(key,tag,text,href,guide){
 const action=append(tag,'rp-nimbus-item',undefined,dock);action.dataset.dockAction=key;
 if(href)action.href=href;else action.type='button';
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
 for(const d of guide){const path=document.createElementNS(icon.namespaceURI,'path');path.setAttribute('d',d);icon.append(path);}
 action.append(icon);const title=append('span','rp-nimbus-label',text,action);return {action,icon,title};
}
const platform=dockAction('platform','a','Rig Platform','#rig-animated',['m3.5 11.2 8.5-7.2 8.5 7.2','M6 9.6V20h12V9.6','M10 20v-5h4v5Z']);
const records=dockAction('records','a',L.read,'#fleet',['M8 5H6a2 2 0 0 0-2 2v13h16V7a2 2 0 0 0-2-2h-2','M8 3h8v4H8Z','M8 11h8m-8 4h8']);
const language=dockAction('language','button',L.lang,null,['M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM3.5 12h17','M12 3.5c2.6 2.4 2.6 14.6 0 17m0-17c-2.6 2.4-2.6 14.6 0 17']);
const toData=records.action,change=language.action;change.id='rp-change-language';
let bubbleTarget=records;
function positionBubble(){const {offsetLeft,offsetWidth}=bubbleTarget.action;bubble.style.setProperty('--rp-nimbus-x',`${offsetLeft}px`);bubble.style.setProperty('--rp-nimbus-width',`${offsetWidth}px`);}
function selectBubble(item){
 if(item!==bubbleTarget){bubbleTarget.action.classList.remove('rp-nimbus-active');bubbleTarget=item;item.action.classList.add('rp-nimbus-active');requestAnimationFrame(positionBubble);}
 if(!reduced)item.icon.animate?.([{transform:'scale(.76)'},{transform:'scale(1.22)',offset:.57},{transform:'translateY(-1px) scale(1.04)'}],{duration:440,easing:'cubic-bezier(.3,1.3,.5,1)'});
}
records.action.classList.add('rp-nimbus-active');new ResizeObserver(positionBubble).observe(dock);

const yard=append('section',film&&!reduced?'rp-yard':'rp-cover',undefined,root);
const stage=append('div','rp-pin rp-cinematic',undefined,yard);const picture=append('div','rp-picture',undefined,stage);
const quick=append('nav','rp-quick-access',undefined,stage);
const quickRecords=link('', '#fleet',quick),quickLogin=append('button','rp-pill rp-quick-login','',quick);
quickRecords.classList.add('rp-quick-rigs');quickRecords.setAttribute('aria-haspopup','dialog');quickLogin.type='button';quickLogin.setAttribute('aria-haspopup','dialog');
quickRecords.addEventListener('click',openRecords);quickLogin.addEventListener('click',openRecords);
const themeControls=[];
function themeButton(container){const b=append('button','rp-pill rp-theme-toggle','',container);b.type='button';b.onclick=()=>window.RigTheme?.toggle();themeControls.push(b);return b;}
function localizeTheme(){
 const dark=window.RigTheme?.get()==='dark';const title=lang==='ar'?(dark?'الوضع الفاتح':'الوضع الداكن'):(dark?'Light mode':'Dark mode');
 for(const b of themeControls){b.textContent=title;b.setAttribute('aria-pressed',String(dark));}
}
window.addEventListener('rig-theme-change',localizeTheme);themeButton(quick);
let isReady=false, isSkipped=false, isFailed=false, done=0, total=0, loader, retryTimer=0, playbackRecovered=false;
if(film){stage.classList.add('rp-preparing');if(!reduced){document.documentElement.classList.add('rp-story-locked');yard.classList.add('rp-preload-height');}}
let surface,ambient,ambientContext;
let portraitFrame=0;
function paintPortrait(source){
 if(stage.classList.contains('rp-cinematic')||!portrait.matches||!ambientContext||!source||('complete' in source&&!source.naturalWidth))return;
 const {width:viewportW,height:viewportH}=stage.getBoundingClientRect();
 if(!viewportW||!viewportH)return;
 const width=Math.min(480,Math.ceil(viewportW));
 const height=Math.ceil(viewportH*width/viewportW);
 if(ambient.width!==width||ambient.height!==height){ambient.width=width;ambient.height=height;}
 if(nativeTrack){
  ambientContext.drawImage(source,0,0,width,height);
  ambient.dataset.ready='yes';
  return;
 }
 const ratio=parseFloat(getComputedStyle(stage).getPropertyValue('--photo-center'))/100||.425;
 const center=height*ratio, pictureHeight=width*YARD_HEIGHT/YARD_WIDTH;
 const top=Math.max(0,center-pictureHeight/2),bottom=Math.min(height,center+pictureHeight/2);
 const sw=source.naturalWidth||source.width,sh=source.naturalHeight||source.height;
 const topBand=Math.max(2,Math.round(sh*.20)),bottomBand=Math.max(2,Math.round(sh*.24));
 // Reflect only sky/ground edge strips vertically. The source scene itself is untouched.
 ambientContext.save();
 ambientContext.translate(0,top);
 ambientContext.scale(1,-1);
 ambientContext.drawImage(source,0,2,sw,topBand,0,-3,width,top+3);
 ambientContext.restore();
 ambientContext.save();
 ambientContext.translate(0,height);
 ambientContext.scale(1,-1);
 ambientContext.drawImage(source,0,sh-bottomBand,sw,bottomBand,0,0,width,height-bottom+1);
 ambientContext.restore();
 ambientContext.drawImage(source,0,0,sw,sh,0,top,width,bottom-top);
 ambient.dataset.ready='yes';
}
if(film){
 ambient=append('canvas','rp-ambient',undefined,picture);ambient.setAttribute('aria-hidden','true');ambientContext=ambient.getContext('2d',{alpha:false});
 surface=append('canvas','rp-frame',undefined,picture);surface.width=nativeTrack?720:1280;surface.height=nativeTrack?1280:720;surface.setAttribute('aria-hidden','true');
}
const hotspots=mountHotspots(stage,surface,Boolean(nativeTrack),()=>lang,event=>{
 activeRequest?.abort();current=detail=asset=null;rigTab='overview';entryFromScene=true;render();openRecords(event);
});
portrait.addEventListener('change',()=>{if(isReady||stage.dataset.poster==='yes')paintPortrait(surface);hotspots.layout();renderPortrait();});
const gate=append('section','rp-gate',undefined,stage);gate.hidden=!film;
const atmosphere=append('div','rp-gate-atmosphere',undefined,gate);atmosphere.setAttribute('aria-hidden','true');
const gateCenter=append('div','rp-gate-center',undefined,gate);
const emblem=append('div','rp-gate-emblem',undefined,gateCenter);
const SVG='http://www.w3.org/2000/svg';
function vector(tag,attrs,parent){const el=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent.append(el);return el;}
const wave=vector('svg',{viewBox:'0 0 160 160','aria-hidden':'true'},emblem);
const defs=vector('defs',{},wave);const clip=vector('clipPath',{id:'rp-water-mask'},defs);
vector('circle',{cx:80,cy:80,r:75},clip);
vector('circle',{class:'rp-wave-base',cx:80,cy:80,r:75},wave);
const water=vector('g',{'clip-path':'url(#rp-water-mask)'},wave);const level=vector('g',{},water);
const wavePath='M -96 0 Q -72 -9 -48 0 T 0 0 T 48 0 T 96 0 T 144 0 T 192 0 T 240 0 T 288 0 T 336 0 V 180 H -96 Z';
vector('path',{class:'rp-wave-back',d:wavePath},level);vector('path',{class:'rp-wave-front',d:wavePath},level);
vector('circle',{class:'rp-wave-rim',cx:80,cy:80,r:76},wave);
const orbit=vector('svg',{viewBox:'0 0 180 180',class:'rp-gate-orbit','aria-hidden':'true'},emblem);
vector('circle',{class:'rp-orbit-track',cx:90,cy:90,r:87},orbit);
vector('circle',{class:'rp-orbit-light',cx:90,cy:90,r:87,pathLength:100},orbit);
const emblemAsset=root.dataset.loadingBrand||'';
if(emblemAsset.startsWith('data:image/webp;base64,')){
 const mark=append('img','rp-gate-logo',undefined,emblem);mark.src=emblemAsset;mark.alt='';
}
const company=append('div','rp-gate-company','',gateCenter);
const sector=append('span','rp-gate-sector','',gateCenter);
const gateControls=append('div','rp-gate-controls',undefined,gate);
const gateTitle=append('h1','rp-gate-title','',gateControls);
const gateStatus=append('p','rp-gate-status','',gateControls);gateStatus.setAttribute('role','status');
const progressRow=append('div','rp-gate-progress',undefined,gateCenter);
const meter=append('progress','rp-gate-meter',undefined,progressRow);
const visualTrack=append('span','rp-gate-track',undefined,progressRow);visualTrack.setAttribute('aria-hidden','true');
const visualFill=append('span','rp-gate-fill',undefined,visualTrack);
const percentage=append('span','rp-gate-percent','',progressRow);percentage.setAttribute('aria-hidden','true');
const gateButtons=append('div','rp-gate-buttons',undefined,gateControls);
const retry=append('button','rp-pill rp-retry','',gateButtons);retry.type='button';retry.onclick=()=>void prepare();
const skip=link('', '#fleet',gateButtons);skip.classList.add('rp-gate-skip');
let displayed=0,gateTarget=0,gateRaf=0,gateTime=0;
function paintGateProgress(value){
 displayed=value;visualFill.style.transform=`scaleX(${value/100})`;
 const text=`${Math.floor(value)}%`;if(percentage.textContent!==text)percentage.textContent=text;
 level.style.transform=`translateY(${160-1.6*value}px)`;
 emblem.style.setProperty('--rp-logo-y',`${7-.105*value}px`);
}
function tickGate(now){
 gateRaf=0;if(gate.hidden||isFailed||isSkipped)return;
 const dt=Math.max(1,Math.min(34,gateTime?now-gateTime:1000/60));gateTime=now;
 const gap=gateTarget-displayed;
 if(reduced||gap<=.065)paintGateProgress(gateTarget);
 else {paintGateProgress(displayed+gap*(1-Math.exp(-dt/(gateTarget===100?90:165))));gateRaf=requestAnimationFrame(tickGate);}
}
function setGateProgress(next,count){
 done=next;total=Math.max(1,count);meter.max=total;meter.value=done;gateTarget=100*done/total;
 if(reduced)paintGateProgress(gateTarget);
 else if(!gateRaf&&!gate.hidden&&!isFailed&&!isSkipped)gateRaf=requestAnimationFrame(tickGate);
}
function resetGateProgress(){cancelAnimationFrame(gateRaf);gateRaf=gateTarget=gateTime=0;paintGateProgress(0);}
function renderGate(){
 const arabic=lang==='ar';
 company.textContent=arabic?'فياض برقن':'Faiad Bergin';
 sector.textContent=arabic?'للخدمات النفطية':'Oil Services';
 gateControls.hidden=!isFailed;
 gateTitle.textContent=arabic?'تعذّر تحميل الجولة':'Could not load the tour';
 gateStatus.textContent=isFailed?(arabic?'تعذّر تحميل الجولة كاملة. يمكنك المحاولة مجدداً أو فتح السجلات مباشرة.':'The tour could not finish loading. Retry or open the records directly.'):
   reduced?(arabic?'جاري تجهيز الصورة الثابتة…':'Preparing the still image…'):
   (arabic?'جاري تجهيز الجولة كاملة. يبدأ التمرير بعد اكتمال التحميل.':'Preparing the entire tour. Story scrolling starts when loading finishes.');
 progressRow.hidden=isFailed||isSkipped;
 meter.setAttribute('aria-label',arabic?'ملفات الجولة الجاهزة':'Tour assets ready');
 retry.textContent=arabic?'إعادة المحاولة':'Retry';retry.hidden=!isFailed;
 skip.textContent=arabic?'افتح السجلات بدون الجولة':'Open records without the tour';
}
let backPending=false, filmStarted=false, opener=null;
function openRecords(event,doHistory=true){
 event?.preventDefault();
 if(event?.currentTarget instanceof HTMLElement && !overlay.contains(event.currentTarget))opener=event.currentTarget;
 selectBubble(records);
 if(!overlay.open){root.classList.add('rp-records-open');overlay.showModal();overlay.scrollTop=0;}
 if(doHistory&&location.hash!=='#fleet'){
  const u=new URL(location.href);u.hash='#fleet';history.pushState({...history.state,rigRecords:true},'',u);
 }
}
function startFilm(){if(film&&!filmStarted){filmStarted=true;void prepare();}}
function closeRecords(fromHistory=false){
 if(overlay.open){overlay.close();root.classList.remove('rp-records-open');if(opener)(opener.getClientRects().length?opener:quickRecords).focus({preventScroll:true});opener=null;}
 if(!fromHistory&&location.hash==='#fleet'&&history.state?.rigRecords){backPending=true;history.back();}
 else if(!fromHistory){const u=new URL(location.href);u.hash='';u.searchParams.delete('entry');urlMode.delete('entry');history.replaceState(history.state,'',u);}
 startFilm();
}
function matchRecordsHistory(){
 if(location.hash==='#fleet')openRecords(null,false);
 else if(backPending){backPending=false;}
 else if(overlay.open)closeRecords(true);
}
window.addEventListener('popstate',matchRecordsHistory);
window.addEventListener('hashchange',matchRecordsHistory);
window.addEventListener('pageshow',e=>{if(e.persisted)matchRecordsHistory();});
skip.addEventListener('click',openRecords);toData.addEventListener('click',openRecords);
platform.action.addEventListener('click',e=>{e.preventDefault();closeRecords();});
const portraitMeta=append('div','rp-portrait-meta',undefined,stage);
const portraitEyebrow=append('div','rp-portrait-eyebrow',undefined,portraitMeta);
const portraitLabel=append('div','rp-portrait-label',undefined,portraitEyebrow);
const portraitCounter=append('div','rp-portrait-counter',undefined,portraitEyebrow);
const portraitTitle=append('h1','rp-portrait-title',undefined,portraitMeta);
const portraitDeck=append('div','rp-portrait-deck',undefined,stage);
const portraitText=append('p','rp-portrait-text',undefined,portraitDeck);
const portraitSteps=append('nav','rp-portrait-steps',undefined,stage);
const chapterButtons=film&&!reduced?chapterOffsets.map((offset,i)=>{
 const step=append('button','rp-step',String(i+1).padStart(2,'0'),portraitSteps);step.type='button';
 step.onclick=()=>scrollTo({top:yard.getBoundingClientRect().top+scrollY+(yard.offsetHeight-stage.clientHeight)*offset});
 return step;
}):[];
const portraitTags=append('div','rp-tags rp-portrait-tags',undefined,portraitDeck);
const portraitFooter=append('div','rp-portrait-footer',undefined,stage);
const portraitPrompt=append('span','rp-portrait-prompt',undefined,portraitFooter);
const portraitLink=link('', '#fleet',portraitFooter);
portraitLink.classList.add('rp-portrait-cta');portraitLink.addEventListener('click',openRecords);
let lastPortraitState='';
function renderPortrait(){
 renderGate();
 hotspots.localize();
 const chapter=film?(reduced?3:cuts.findIndex((cut,i)=>i<cuts.length-1&&portraitFrame>=cut&&portraitFrame<cuts[i+1])):-1;
 const final=film&&(reduced||portraitFrame>=terminalFrame);
 const state=`${lang}:${chapter}:${final}`;
 if(state===lastPortraitState)return;
 lastPortraitState=state;
 portraitLabel.textContent=L.tag;
 const current=String(Math.max(1,chapter+1)).padStart(2,'0');
 portraitCounter.textContent=film?`${current} / 04`:'';
 portraitSteps.setAttribute('aria-label',lang==='ar'?'فصول الجولة':'Tour chapters');
 chapterButtons.forEach((button,i)=>{button.setAttribute('aria-label',L.parts[i]);if(i===Math.max(0,chapter))button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});
 portraitTitle.textContent=chapter<0?L.intro:L.parts[chapter];
 portraitText.textContent=chapter<0?(film?L.hint:L.noFilm):L.detail[chapter];
 portraitTags.replaceChildren(...(chapter<0?[]:L.fields[chapter].map(text=>node('span','',text))));
 portraitPrompt.textContent=film&&!final?(lang==='ar'?'مرّر لمتابعة الجولة':'Scroll to continue'):'';
 portraitLink.textContent=lang==='ar'?'افتح السجلات ↓':'Open records ↓';
 portraitLink.hidden=film&&!final;
}
const intro=append('div','rp-intro',undefined,stage);const introTitle=append('h1','',L.intro,intro),introCopy=append('p','',film?L.hint:L.noFilm,intro);
const cards=Array.from({length:4},(_,i)=>{const el=append('div','rp-beat',undefined,stage);const tag=append('small','',`0${i+1} / 04 · ${L.tag}`,el), title=append('h2','',L.parts[i],el), copy=append('p','',L.detail[i],el), fields=append('div','rp-tags',undefined,el);return {el,tag,title,copy,fields};});
const rail=append('div','rp-rail',undefined,stage);rail.setAttribute('aria-hidden','true');
const overlay=append('dialog','rp-records-overlay',undefined,root);overlay.id='fleet';overlay.setAttribute('aria-labelledby','rp-fleet-heading');
const data=append('section','rp-data',undefined,overlay);data.append(header);
themeButton(header);const closeButton=append('button','rp-pill rp-close-records','',header);closeButton.type='button';closeButton.onclick=()=>closeRecords();
const account=append('div','rp-account-state',undefined,data);
const signedState=append('span','rp-session-active','',account);signedState.tabIndex=-1;
const signOut=append('button','rp-pill rp-signout','',account);signOut.type='button';
const authStatus=append('p','rp-note rp-auth-status','',data);authStatus.hidden=true;authStatus.setAttribute('role','status');
const source=append('div','rp-kicker',L.source,data);const dataTitle=append('h2','',L.rigs,data);dataTitle.id='rp-fleet-heading';dataTitle.tabIndex=-1;dataTitle.autofocus=true;
const body=append('div','rp-content',undefined,data);body.setAttribute('aria-live','polite');
overlay.addEventListener('cancel',e=>{e.preventDefault();closeRecords();});
const story=mountPostTour(root,overlay,openRecords);const localizeStory=story.localize;
const split=mountSplitSlider(root,overlay,openRecords);split.element.id='rp-platform-workspaces';
const footer=mountWordmarkFooter(root,overlay,(action,event)=>{
 if(action==='records'||action==='account'){
  openRecords(event);if(action==='account')signedState.focus({preventScroll:true});return;
 }
 event.preventDefault();
 if(action==='language'){
  change.click();footer.element?.focus({preventScroll:true});return;
 }
 if(action==='tour'){startFilm();scrollTo({top:0,behavior:'instant'});return;}
 const to=action==='story'?document.querySelector('#rp-platform-story'):split.element;
 to?.scrollIntoView({block:'start',behavior:'instant'});
});
let sliderImages;
function prepareSliderImages(active){
 sliderImages?.disconnect();
 const prepare=async()=>{
  const steps=reduced?[terminalFrame,terminalFrame,terminalFrame]:[terminalFrame,nativeTrack?.starts[2]||194,nativeTrack?.starts[4]||611];
  // Extract bounded-size stills from the approved assets already validated by
  // this document. A separate decoder leaves the active film scrub untouched.
  const work=document.createElement('canvas');work.width=nativeTrack?540:960;work.height=nativeTrack?960:540;
  const ctx=work.getContext('2d',{alpha:false});if(!ctx)return;
  for(const [i,step] of steps.entries()){
   if(active!==loader||active.controller.signal.aborted)return;
   try{
    const ok=active.snapshot?await active.snapshot(step,ctx):active.frame(step,-1,ctx)!==null;
    if(!ok)continue;
    const blob=await new Promise(resolve=>work.toBlob(resolve,'image/webp',.87));
    if(blob&&active===loader&&!active.controller.signal.aborted)split.setImage(i,URL.createObjectURL(blob));
   }catch{/* A preview still failing does not change the verified film or data. */}
  }
 };
 if(!('IntersectionObserver' in window)){void prepare();return;}
 sliderImages=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){sliderImages.disconnect();void prepare();}},{rootMargin:'1000px 0px'});
 sliderImages.observe(split.element);
}
signOut.onclick=async()=>{
 if(!window.confirm(lang==='ar'?'تسجيل الخروج من المعاينة؟':'Sign out of this preview?'))return;
 signOut.disabled=true;authStatus.hidden=true;
 try{
  const csrf=document.querySelector('meta[name=rig-csrf]')?.content;
  if(!csrf)throw Error('Missing native CSRF token');
  const response=await fetch('/api/method/logout',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'X-Frappe-CSRF-Token':csrf,Accept:'application/json'}});
  if(!response.ok)throw Error('Native sign-out failed');
  location.replace(loginLink(lang));
 }catch{authStatus.textContent=lang==='ar'?'تعذر تسجيل الخروج. حدّث الصفحة وحاول مرة أخرى.':'Could not sign out. Refresh and try again.';authStatus.hidden=false;signOut.disabled=false;}
};
const row=(heading,values,parent)=>{const el=append('div','rp-row',undefined,parent);append('strong','',label(heading),el);values.forEach(v=>append('span','',label(v),el));return el;};
function group(parent,title,data,draw,sub=''){
 const g=append('section','rp-panel',undefined,parent);append('h3','',title,g);if(sub)append('p','rp-muted',sub,g);
 if(data.status==='restricted')append('p','rp-muted',L.denied,g);else if(data.status==='unlinked')append('p','rp-muted',rigLabels().noVehicleLink,g);else if(!data.rows.length)append('p','rp-muted',L.empty,g);else data.rows.forEach(x=>draw(x,g));
 if(data.more)append('p','rp-muted',L.limit,g);
 return g;
}
async function fetchData(method,query={},signal){
 const r=await fetch(`${end}${method}?${new URLSearchParams(query)}`,{credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json'},signal});
 if(!r.ok)throw Error('not available');const j=await r.json();if(!j.message)throw Error('not available');return j.message;
}
const workspaceText={
 ar:{overview:'النظرة العامة',fleet:'الإدارة والأسطول',daily:'التقارير اليومية',rigSections:'أقسام الحفارة',rigWorkspace:'ملف الحفارة',selectRig:'اختر حفارة',status:'الحالة',type:'النوع',location:'الموقع',vehicles:'مركبات الحفارة',noVehicleLink:'لا توجد في النظام علاقة مباشرة تربط المركبات بهذه الحفارة.',chooseAfterScene:'الحفارة الظاهرة في الجولة غير مربوطة بسجل. اختر حفارة مسجلة لفتح ملفها.',emptyRigTitle:'لا توجد حفارات مسجلة في المعاينة',emptyRigDetail:'عند توفر سجل حفارة، يظهر ملفها هنا: النظرة العامة والإدارة والأسطول والتقارير اليومية.',options:{Operating:'تعمل','Being prepared':'قيد التجهيز',Idle:'متوقفة',Land:'برية','Jack-up':'منصة رفع',Drillship:'سفينة حفر',Other:'أخرى','Tour 1':'الوردية ١','Tour 2':'الوردية ٢','Tour 3':'الوردية ٣'},reportStatus:{0:'مسودة',1:'معتمد',2:'ملغى'}},
 en:{overview:'Overview',fleet:'Administration & fleet',daily:'Daily reports',rigSections:'Rig sections',rigWorkspace:'Rig workspace',selectRig:'Select a rig',status:'Status',type:'Type',location:'Location',vehicles:'Rig vehicles',noVehicleLink:'This system has no direct link between vehicles and this rig.',chooseAfterScene:'The rig in the film is not linked to a record. Select a registered rig to open its workspace.',emptyRigTitle:'No rigs are registered in this preview',emptyRigDetail:'A registered rig will show its overview, administration and fleet, and daily reports here.',options:{},reportStatus:{0:'Draft',1:'Submitted',2:'Cancelled'}}
};
const rigLabels=()=>workspaceText[lang]||workspaceText.ar;
const demoText=()=>lang==='ar'?'بيانات توضيحية للمعاينة فقط. ليست سجلات معدات أو تشغيل فعلية.':'Sample data for this preview only. These are not actual equipment or operating records.';
const demoName=r=>demo&&r.name.startsWith('PREVIEW-DEMO-')?(r[lang]||r.en):r.rig_name||r.name;
function localize(){
 renderPortrait();localizeStory(lang);split.localize(lang);footer.localize(lang);localizeTheme();
 quick.setAttribute('aria-label',lang==='ar'?'الدخول والحفارات':'Sign in and rigs');
 quickRecords.textContent=lang==='ar'?'عرض الحفارات':'View rigs';
 quickLogin.textContent=lang==='ar'?'الحساب':'Account';
 signedState.textContent=lang==='ar'?'أنت مسجّل الدخول':'You are signed in';
 signOut.textContent=lang==='ar'?'تسجيل الخروج':'Sign out';
 closeButton.textContent=lang==='ar'?'العودة للجولة':'Back to the tour';
 document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';header.setAttribute('aria-label',lang==='ar'?'التنقل في منصة الحفارات':'Rig Platform navigation');platform.action.setAttribute('aria-label',lang==='ar'?'Rig Platform، بداية الجولة':'Rig Platform, back to the tour');records.title.textContent=L.read;language.title.textContent=L.lang;positionBubble();source.textContent=L.source;dataTitle.textContent=L.rigs;introTitle.textContent=L.intro;introCopy.textContent=film?L.hint:L.noFilm;
 cards.forEach((c,i)=>{c.tag.textContent=`0${i+1} / 04 · ${L.tag}`;c.title.textContent=L.parts[i];c.copy.textContent=L.detail[i];c.fields.replaceChildren(...L.fields[i].map(x=>node('span','',x)));});
}
function render(){
 body.replaceChildren();
 if(error){append('p','rp-note',L.failed,body).setAttribute('role','status');return;}
 if(!fleet){append('p','rp-note',L.loading,body).setAttribute('role','status');return;}
 if(fleet.status==='restricted'){append('p','rp-note',L.denied,body);return;}
 const text=rigLabels();
 if(demo)append('p','rp-demo-notice',demoText(),body);
 if(entryFromScene)append('p','rp-origin-note',demo?(lang==='ar'?'اختر حفارة نموذجية. النماذج ليست مرتبطة بالحفارات المصوّرة.':'Choose a sample rig. The demo entries are not linked to the rigs in the film.'):text.chooseAfterScene,body);
 if(!fleet.rows.length){const empty=append('section','rp-rig-empty rig-glass-record',undefined,body);append('h3','',text.emptyRigTitle,empty);append('p','rp-note',L.empty,empty);append('p','rp-muted',text.emptyRigDetail,empty);return;}
 const grid=append('div','rp-grid',undefined,body), sidebar=append('aside','rp-panel rp-rigs',undefined,grid), content=append('div','rp-record rig-glass-record',undefined,grid);
 append('h3','rp-list-heading',text.selectRig,sidebar);
 fleet.rows.forEach(r=>{const button=append('button','rp-pill',demoName(r),sidebar);button.type='button';button.setAttribute('aria-pressed',String(r.name===current));button.onclick=()=>select(r.name);});
 if(fleet.more)append('p','rp-muted',L.limit,sidebar);
 if(!current){append('p','rp-note',L.pick,content);return;}
 if(!detail){append('p','rp-note',L.loading,content).setAttribute('role','status');return;}
 append('div','rp-rig-eyebrow',text.rigWorkspace,content);
 append('h3','rp-rig-title',demoName(detail.rig),content);
 const menu=append('nav','rp-rig-sections',undefined,content);menu.setAttribute('aria-label',text.rigSections);
 for(const key of ['overview','fleet','daily']){
  const control=append('button','rp-rig-section',text[key],menu);control.type='button';control.dataset.section=key;
  control.setAttribute('aria-pressed',String(rigTab===key));
  control.onclick=()=>{rigTab=key;asset=null;render();body.querySelector(`[data-section=${key}]`)?.focus({preventScroll:true});};
 }
 const region=append('div','rp-rig-section-content',undefined,content);region.dataset.sectionContent=rigTab;
 if(rigTab==='overview'){
  const overview=append('section','rp-panel',undefined,region);append('h3','',text.overview,overview);
  row(text.status,[text.options[detail.rig.current_status]||detail.rig.current_status],overview);
  row(text.type,[text.options[detail.rig.rig_type]||detail.rig.rig_type],overview);
  row(text.location,[demo?(detail.rig.site?.[lang]||null):detail.rig.location],overview);
  group(region,L.docs,detail.documents,(x,g)=>row(x.title,[x.doc_kind,x.revision],g));
  group(region,L.stock,detail.spares,(x,g)=>row(x.part_name,[x.part_code,x.quantity_source==='linked_item_unverified'?L.linked:x.on_hand],g));
  return;
 }
 if(rigTab==='daily'){
  group(region,text.daily,detail.daily,(x,g)=>row(x.report_number||x.report_date,[x.report_date,text.options[x.tour]||x.tour,text.reportStatus[x.docstatus]||null],g));
  return;
 }
 const equipment=append('section','rp-panel',undefined,region);append('h3','',L.component,equipment);
 const byAsset=detail.assets.rows;
 if(detail.assets.status==='restricted')append('p','rp-muted',L.denied,equipment);
 else if(!byAsset.length)append('p','rp-muted',L.noAsset,equipment);
 else {
  const list=append('div','rp-equipment-points',undefined,equipment);list.setAttribute('role','group');list.setAttribute('aria-label',L.component);
  byAsset.forEach((item,index)=>{const point=append('button','rp-rig-section',item.asset_name||item.name,list);point.type='button';point.dataset.assetIndex=String(index);point.setAttribute('aria-pressed',String(asset===item.name));point.onclick=()=>{asset=asset===item.name?null:item.name;render();body.querySelector(`[data-asset-index="${index}"]`)?.focus({preventScroll:true});};});
  if(detail.assets.more)append('p','rp-muted',L.limit,equipment);
 }
 if(asset){const linked=byAsset.find(a=>a.name===asset);append('p','rp-muted',L.assetOnly,region);append('h3','rp-selected-asset',linked?.asset_name||asset,region);}
 const scope=s=>asset?{...s,rows:s.rows.filter(x=>x.asset===asset)}:s;
 group(region,L.rules,scope(detail.maintenance),(x,g)=>row(x.equipment,[x.interval_hours,x.last_service_date],g));
 group(region,L.moves,scope(detail.movements),(x,g)=>row(x.item,[x.quantity,x.stock_uom],g),L.notStock);
 group(region,text.vehicles,detail.vehicles,(x,g)=>row([x.make,x.model].filter(Boolean).join(' ')||x.name,[],g));
}
async function select(id){
 entryFromScene=false;rigTab='overview';activeRequest?.abort(); const control=new AbortController();activeRequest=control;current=id;asset=null;detail=null;
 if(demo?.details[id]){detail=demo.details[id];render();return;}
 render();
 try{const v=await fetchData('record',{rig:id},control.signal);if(!control.signal.aborted&&v.rig.name===id){detail=v;render();}}
 catch{if(!control.signal.aborted){const box=body.querySelector('.rp-record');if(box){box.replaceChildren();append('p','rp-note',L.failed,box).setAttribute('role','status');}}}
}
change.onclick=()=>{lang=lang==='ar'?'en':'ar';L=lang==='ar'?ar:en;localize();render();selectBubble(language);};localize();render();
fetchData('fleet').then(async x=>{
 fleet=x;
 // Real records and permission errors always win. Only the temporary Codespace
 // has this opt-in fixture; normal installs do not ship it or make this request.
 const localQA=location.hostname==='127.0.0.1';
 const privatePreview=location.hostname==='rig-platform-private-preview-p7p5xgx4q7wwf75v5-8163.app.github.dev';
 if((privatePreview||localQA)&&x.status==='available'&&Array.isArray(x.rows)&&!x.rows.length){
  try{
   const r=await fetch('/assets/rig_platform/preview-only-rigs.json',{cache:'no-store',credentials:'same-origin',redirect:'error'});
   if(r.ok){const fixture=await r.json();if(fixture.previewOnly===true&&Array.isArray(fixture.rows)&&fixture.rows.every(row=>row.name?.startsWith('PREVIEW-DEMO-')&&fixture.details?.[row.name]?.rig.name===row.name)){demo=fixture;fleet={...x,rows:fixture.rows};}}
  }catch{/* No fixture means the native empty state. */}
 }
 render();
},()=>{error=true;render();});

const ctx=surface?.getContext('2d',{alpha:false});
let top=0,range=1,bottom=0,last=-1,raf=0;
function queue(){if(isReady&&!reduced&&!raf&&scrollY<=bottom)raf=requestAnimationFrame(draw);}
function painted(next){
 if(next===last)return;
 last=portraitFrame=next;
 paintPortrait(surface);
 stage.dataset.frame=String(last);
 hotspots.sync(last,terminalFrame);
}
function display(target){
 const next=loader.frame(target,last,ctx);
 if(next!==null)painted(next);
}
function sourceFailed(){
 if(!isReady||isSkipped)return;
 loader.close();isReady=false;isFailed=playbackRecovered;last=-1;hotspots.sync(-1,terminalFrame);
 stage.classList.add('rp-preparing');gate.hidden=false;
 root.classList.add('rp-loading');document.documentElement.classList.add('rp-story-locked');
 yard.classList.add('rp-preload-height');scrollTo(0,0);renderGate();
 if(!playbackRecovered){playbackRecovered=true;retryTimer=setTimeout(()=>{if(!isSkipped)void prepare(1);},900);}
}
function draw(){
 raf=0;if(!isReady||scrollY>bottom)return;
 const p=unit((scrollY-top)/range);
 const position=p+.50001/range;
 const target=nativeTrack?Math.floor(unit(position/span)*terminalFrame):yardFrameAt(position);
 if(sourceTrack)loader.request(target,last,ctx,painted,sourceFailed);else display(target);

}
function resize(){top=yard.getBoundingClientRect().top+scrollY;const height=yard.offsetHeight;bottom=top+height;range=Math.max(1,height-stage.clientHeight);if(last>=0||stage.dataset.poster==='yes')paintPortrait(surface);hotspots.layout();queue();}
async function prepare(attempt=0){
 if(!film||isReady)return;
 if(isSkipped){history.replaceState(null,'',location.pathname+location.search);scrollTo(0,0);}
 clearTimeout(retryTimer);yard.hidden=false;gate.hidden=false;
 isSkipped=isFailed=false;resetGateProgress();
 root.classList.add('rp-loading');
 if(!reduced)document.documentElement.classList.add('rp-story-locked');
 if(wantsSource&&!sourceTrack){isFailed=true;renderGate();return;}
 const Loader=sourceTrack?SourceScrollFilm:ScrollFilm;
 const active=new Loader(`${end}${sourceTrack?'source_pack':'frame'}?name=`,(loaded,count,name)=>{
  if(active!==loader||isSkipped)return;
  if(!reduced&&name===active.first&&active.frame(0,-1,ctx)===0){
   paintPortrait(surface);stage.dataset.poster='yes';
  }
  if(!sourceTrack)setGateProgress(Math.min(loaded,count-1),count);
 },reduced,sourceTrack||loadTrack,(decoded,count)=>{
  if(active===loader&&!isSkipped)setGateProgress(decoded,count);
 });loader=active;setGateProgress(0,active.progressTotal||active.names.length);renderGate();
 try{
  if(!ctx)throw new Error('Canvas unavailable');
  await active.load();
  if(active!==loader||isSkipped)return;
  setGateProgress(total,total);
  // Complete the same visual meter only once verification succeeds. Yield one
  // paint at 100%, and never unlock a cancelled, skipped, or replaced load.
  await new Promise(resolve=>{
   function settle(){if(active!==loader||isSkipped||displayed===100)requestAnimationFrame(resolve);else requestAnimationFrame(settle);}
   requestAnimationFrame(settle);
  });
  if(active!==loader||isSkipped)return;
  // The poster comes from a frame already decoded for this authorized tour.
  // No private media is requested, copied to disk or added to the source tree.
  const poster=document.createElement('canvas');poster.width=nativeTrack?540:960;poster.height=nativeTrack?960:540;
  if(active.frame(terminalFrame,-1,poster.getContext('2d',{alpha:false}))===terminalFrame){
   poster.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);story.setImage(url);},'image/webp',.82);
  }
  prepareSliderImages(active);
  display(reduced?terminalFrame:0);
  isReady=true;stage.classList.remove('rp-preparing');yard.classList.remove('rp-preload-height');gate.hidden=true;
  root.classList.remove('rp-loading');document.documentElement.classList.remove('rp-story-locked');resize();
 }catch{
  if(active!==loader||isSkipped)return;
  if(attempt===0){retryTimer=setTimeout(()=>{if(active===loader&&!isSkipped)void prepare(1);},900);return;}
  isFailed=true;renderGate();
 }
}
if(film){
 const geometry=new ResizeObserver(resize);geometry.observe(yard);geometry.observe(stage);
 window.addEventListener('scroll',queue,{passive:true});
 scrollTo(0,0);
}

if(enterRecords)openRecords(null,false);else startFilm();
