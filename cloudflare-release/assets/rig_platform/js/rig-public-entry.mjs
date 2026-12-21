import {mountHotspots} from './animated-rig-hotspots.mjs?v=landing-1';
import {previewCacheReady} from './rig-cache-ready.mjs';
const ui=document.querySelector('[data-guest-entry]');
const dialog=ui.querySelector('dialog'),door=ui.querySelector('[data-open]'),close=dialog.querySelector('[data-close]');
const switcher=ui.querySelector('[data-language]'),gate=ui.querySelector('[data-film-loader]');
const retry=gate.querySelector('[data-film-retry]'),status=gate.querySelector('[data-film-status]');
const messages={ar:{loading:'جاري تحميل الفيديو الأصلي',verifying:'جاري تجهيز الفيديو للحركة',error:'الفيديو ما تحمّلش بالكامل. جرّب مرة ثانية.'},en:{loading:'Loading the original film',verifying:'Preparing the film for scrubbing',error:'The film did not finish loading. Try again.'}};
const fullFilm={portrait:{bytes:7140082,seconds:35.541667,w:720,h:1280},wide:{bytes:6314114,seconds:32.125,w:1280,h:720}};
let loadState='loading',warm=[];
const en={eyebrow:'Interface preview',heading:'The rig yard',intro:'Open the caravan to preview the platform.',caravan:'Caravan',brand:'Faiad Bergin',signin:'Preview Rig Platform',use:'Interface preview. Sign-in, records and saving are not connected yet.',erp:'Preview the 12 rig slots',tour:'Original tour',loadBrand:'Faiad Bergin',loadSector:'Oil Services',retry:'Try again'};
const ar=Object.fromEntries([...ui.querySelectorAll('[data-copy]')].map(x=>[x.dataset.copy,x.textContent]));
const video=ui.querySelector('[data-arrival-film]'),canvas=ui.querySelector('[data-arrival-frame]'),ctx=canvas.getContext('2d',{alpha:false});
const scene=ui.querySelector('[data-real-doorway]');
const motion=matchMedia('(prefers-reduced-motion: reduce)'),upright=matchMedia('(orientation: portrait)');
let wanted='',request=0,objectURL,mediaRequest,touch,mode='desktop',swiped=false,progress=0;
const distance=()=>Math.max(1,ui.clientHeight*3.5);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
let current=new URLSearchParams(location.search).get('_lang')==='en'?'en':'ar';
function paint(){document.documentElement.lang=current;document.documentElement.dir=current==='ar'?'rtl':'ltr';ui.querySelectorAll('[data-copy]').forEach(x=>x.textContent=(current==='ar'?ar:en)[x.dataset.copy]);switcher.textContent=current==='ar'?'English':'العربية';close.setAttribute('aria-label',current==='ar'?'إغلاق':'Close');updateLoadState(loadState);}
function align(){
 points?.layout();
 const {width,height}=ui.getBoundingClientRect();if(!width||!height)return;
 const shot=ui.hasAttribute('data-caravan-in-shot');
 const w=shot?video.videoWidth:1280,h=shot?video.videoHeight:720;
 const scale=Math.max(width/w,height/h);
 const x=shot?(w<h?.270:.231):.118,y=shot?(w<h?.560:.642):.594;
 ui.style.setProperty('--door-x',`${Math.round((shot?(width-w*scale)/2:0)+w*x*scale)}px`);
 ui.style.setProperty('--door-y',`${Math.round((height-h*scale)/2+h*y*scale)}px`);
}
const points=mountHotspots(ui,canvas,false,()=>current,null,{arrival:true});
scene.addEventListener('load',align);new ResizeObserver(align).observe(ui);align();
paint();switcher.addEventListener('click',()=>{current=current==='ar'?'en':'ar';paint();points?.localize();});
door.setAttribute('aria-expanded','false');
door.addEventListener('click',()=>{points?.close();door.setAttribute('aria-expanded','true');dialog.showModal();close.focus({preventScroll:true});});close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{door.setAttribute('aria-expanded','false');door.focus({preventScroll:true});});
function updateLoadState(state){
 loadState=state;status.textContent=messages[current][state];gate.toggleAttribute('data-film-error',state==='error');
 retry.hidden=state!=='error';gate.setAttribute('aria-label',status.textContent);gate.querySelector('progress').setAttribute('aria-label',messages[current].loading);
}
function setProgress(p){
 const meter=gate.querySelector('progress');if(meter.value===p)return;meter.value=p;gate.querySelector('[data-film-percent]').textContent=`${p}%`;
 gate.querySelector('[data-film-liquid]').setAttribute('transform',`translate(0 ${160-1.6*p})`);
}
function showFrame(direction=0){
 if(!ctx)return;
 if(progress<=.001){delete ui.dataset.entryFrame;delete ui.dataset.caravanInShot;points.sync(-1,0);align();return;}
 const shown=Number(ui.dataset.entryFrame||0),target=targetFrame();
 const fits=t=>!direction||((t-shown)*direction>.001&&(target-t)*direction>=-.042);
 let source,t;
 if(video.readyState>=2&&!video.seeking&&fits(video.currentTime)){source=video;t=video.currentTime;}
 if(direction){for(const f of warm){if(fits(f.t)&&(!source||Math.abs(f.t-target)<Math.abs(t-target))){source=f.canvas;t=f.t;}}}
 if(!source)return;
 const w=source.videoWidth||source.width,h=source.videoHeight||source.height;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 ctx.drawImage(source,0,0,w,h);
 ui.dataset.entryFrame=t.toFixed(4);
 // The supplied film's final portrait and wide shots both contain the caravan.
 const terminal=t>=video.duration-.46;
 ui.toggleAttribute('data-caravan-in-shot',terminal);
 const assembled=t>=(w<h?6.45:7.0)&&t<=(w<h?7.55:8.15);
 points.sync(terminal?(w<h?852:747):assembled?(w<h?180:195):-1,w<h?852:747,w<h);
 align();
}
function targetFrame(){return progress*Math.max(0,video.duration-1/24);}
function seek(){
 if(motion.matches||document.hidden||dialog.open||video.seeking||!Number.isFinite(video.duration)||ui.dataset.entryMotion!=='active')return;
 const target=targetFrame();
 if(Math.abs(video.currentTime-target)>.035)video.currentTime=target;
 else if(mode==='desktop')showFrame();
}
function changeProgress(dy){progress=clamp(progress+dy/distance(),0,1);ui.dataset.entryProgress=progress.toFixed(5);}
function fromVisible(){progress=Number(ui.dataset.entryFrame||0)/Math.max(1,video.duration-1/24);}
// Pointer deltas change only the cinema's private position. Browser scroll is
// never used, and decoded touch frames can only be shown during a real move.
ui.addEventListener('pointerdown',event=>{
 if(event.pointerType!=='touch'||!event.isPrimary||dialog.open||event.target.closest('.rp-point-panel')||ui.dataset.entryMotion!=='active')return;
 mode='touch';swiped=false;
 touch={id:event.pointerId,previous:event.clientY,start:event.clientY};
});
window.addEventListener('pointermove',event=>{
 if(event.pointerId!==touch?.id||dialog.open)return;
 const dy=touch.previous-event.clientY;
 if(!dy||(!swiped&&Math.abs(touch.start-event.clientY)<5))return;
 touch.previous=event.clientY;
 const direction=Math.sign(dy);
 if(touch.direction!==direction){fromVisible();touch.direction=direction;}
 swiped=true;changeProgress(dy);showFrame(direction);seek();
});
const stop=event=>{if(event.pointerId===touch?.id)touch=undefined;};
window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop);
ui.addEventListener('click',event=>{if(swiped&&event.pointerType==='touch'){swiped=false;event.preventDefault();event.stopImmediatePropagation();}},{capture:true});
window.addEventListener('wheel',event=>{
 if(event.ctrlKey||dialog.open||event.target.closest?.('.rp-point-panel')||ui.dataset.entryMotion!=='active')return;
 event.preventDefault();mode='desktop';changeProgress(event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?ui.clientHeight:1));seek();
},{passive:false});
window.addEventListener('keydown',event=>{
 if(event.defaultPrevented||event.altKey||event.metaKey||event.ctrlKey||dialog.open||event.target.closest?.('button,a,input,.rp-point-panel')||ui.dataset.entryMotion!=='active')return;
 const amount={ArrowUp:-40,ArrowDown:40,PageUp:-ui.clientHeight,PageDown:ui.clientHeight,Home:-Infinity,End:Infinity,' ':ui.clientHeight}[event.key];
 if(amount===undefined)return;event.preventDefault();mode='desktop';changeProgress(event.shiftKey&&event.key===' '?-amount:amount);seek();
});
function clearFrames(){warm.forEach(f=>{f.canvas.width=f.canvas.height=0;});warm=[];}
function emptyScene(){
 delete ui.dataset.entryMotion;delete ui.dataset.entryFrame;delete ui.dataset.caravanInShot;
 points.sync(-1,0);align();
}
function nextVideoEvent(type,signal,start){
 return new Promise((resolve,reject)=>{
  const done=event=>{video.removeEventListener(type,done);video.removeEventListener('error',done);signal.removeEventListener('abort',done);event.type===type?resolve():reject(Error('Film not ready'));};
  if(signal.aborted){reject(Error('Film load cancelled'));return;}
  video.addEventListener(type,done,{once:true});video.addEventListener('error',done,{once:true});signal.addEventListener('abort',done,{once:true});
  start();
 });
}
async function inspectSeek(time,signal){
 if(Math.abs(video.currentTime-time)>.003||video.seeking)await nextVideoEvent('seeked',signal,()=>{video.currentTime=time;});
 if(video.readyState<2||Math.abs(video.currentTime-time)>.12)throw Error('Film frame unavailable');
}
async function setFilm(){
 const track=upright.matches?'portrait':'wide',expected=fullFilm[track];
 const src=`/media/landing-${track}-v2.mp4`;
 if(!motion.matches&&wanted===src)return;
 const id=++request;mediaRequest?.abort();touch=undefined;mode='desktop';
 clearFrames();emptyScene();
 if(objectURL){video.removeAttribute('src');video.load();URL.revokeObjectURL(objectURL);objectURL=undefined;}
 if(motion.matches){wanted='';gate.hidden=true;switcher.inert=door.inert=false;return;}
 const controller=new AbortController(),signal=controller.signal;mediaRequest=controller;wanted=src;
 gate.hidden=false;switcher.inert=door.inert=true;setProgress(0);updateLoadState('loading');
 let timeout;
 function waitForActivity(){clearTimeout(timeout);timeout=setTimeout(()=>controller.abort(),45000);}
 try{
  waitForActivity();await previewCacheReady();
  if(request!==id)return;
  if(signal.aborted)throw Error('Film load cancelled');
  const response=await fetch(src,{signal,credentials:'same-origin',redirect:'error'});
  if(response.status!==200||!/^video\/mp4\b/i.test(response.headers.get('Content-Type')||''))throw Error('Full landing film unavailable');
  const total=Number(response.headers.get('Content-Length'));
  if(total&&total!==expected.bytes)throw Error('Unexpected film size');
  const parts=[];let bytes=0;
  if(response.body){
   const reader=response.body.getReader();
   for(;;){const {done,value}=await reader.read();if(done)break;
    if(request!==id)return;waitForActivity();bytes+=value.byteLength;
    if(bytes>expected.bytes){void reader.cancel();throw Error('Unexpected film size');}
    parts.push(value);setProgress(Math.min(96,Math.floor(96*bytes/expected.bytes)));
   }
  }else{const buffer=await response.arrayBuffer();bytes=buffer.byteLength;parts.push(buffer);}
  if(request!==id)return;
  if(bytes!==expected.bytes||signal.aborted)throw Error('Incomplete landing film');
  const blob=new Blob(parts,{type:'video/mp4'});parts.length=0;
  updateLoadState('verifying');setProgress(96);waitForActivity();
  const mediaURL=URL.createObjectURL(blob);objectURL=mediaURL;
  await nextVideoEvent('loadeddata',signal,()=>{video.preload='auto';video.src=mediaURL;video.load();});
  if(video.videoWidth!==expected.w||video.videoHeight!==expected.h||Math.abs(video.duration-expected.seconds)>.08)throw Error('Unexpected film metadata');
  // Exercise the far end as well as the opening. The first swipe also has
  // decoded frames ready immediately, without waiting for another seek.
  await inspectSeek(video.duration-.10,signal);setProgress(97);waitForActivity();
  const warmed=[];
  for(const t of [.083333,.166667,.333333,.5,.666667]){
   await inspectSeek(t,signal);waitForActivity();
   if(request!==id||signal.aborted)return;
   const frame=document.createElement('canvas');frame.width=expected.w;frame.height=expected.h;
   frame.getContext('2d',{alpha:false}).drawImage(video,0,0);warmed.push({t:video.currentTime,canvas:frame});
  }
  setProgress(99);await inspectSeek(0,signal);
  if(request!==id||signal.aborted)return;
  warm=warmed;setProgress(100);ui.dataset.entryMotion='active';seek();gate.hidden=true;switcher.inert=door.inert=false;
 }catch{
  if(request===id){wanted='';emptyScene();updateLoadState('error');}
 }finally{clearTimeout(timeout);}
}
video.addEventListener('seeked',()=>{seek();});
retry.addEventListener('click',()=>void setFilm());
upright.addEventListener('change',()=>void setFilm());motion.addEventListener('change',()=>void setFilm());
void setFilm();
