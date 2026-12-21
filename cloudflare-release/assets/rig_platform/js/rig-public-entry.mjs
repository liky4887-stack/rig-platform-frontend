import {mountHotspots} from './animated-rig-hotspots.mjs?v=landing-1';
import {previewCacheReady} from './rig-cache-ready.mjs';
const ui=document.querySelector('[data-guest-entry]');
const dialog=ui.querySelector('dialog'),door=ui.querySelector('[data-open]'),close=dialog.querySelector('[data-close]');
const switcher=ui.querySelector('[data-language]'),gate=ui.querySelector('[data-film-loader]');
const retry=gate.querySelector('[data-film-retry]'),status=gate.querySelector('[data-film-status]');
const messages={ar:{loading:'جاري تحميل الفيديو الأصلي',verifying:'جاري تجهيز الفيديو للحركة',error:'الفيديو ما تحمّلش بالكامل. جرّب مرة ثانية.'},en:{loading:'Loading the original film',verifying:'Preparing the film for scrubbing',error:'The film did not finish loading. Try again.'}};
const fullFilm={portrait:{bytes:7140082,atlas:3507612,frames:427,seconds:35.541667,w:720,h:1280},wide:{bytes:6314114,atlas:3135278,frames:386,seconds:32.125,w:1280,h:720}};
let loadState='loading',atlas,last=-1,lastShot='',fullEnd,detailTimer,detailSeq=0;
const en={eyebrow:'Interface preview',heading:'The rig yard',intro:'Open the caravan to preview the platform.',caravan:'Caravan',brand:'Faiad Bergin',signin:'Preview Rig Platform',use:'Interface preview. Sign-in, records and saving are not connected yet.',erp:'Preview the 12 rig slots',tour:'Original tour',loadBrand:'Faiad Bergin',loadSector:'Oil Services',retry:'Try again'};
const ar=Object.fromEntries([...ui.querySelectorAll('[data-copy]')].map(x=>[x.dataset.copy,x.textContent]));
const video=ui.querySelector('[data-arrival-film]'),canvas=ui.querySelector('[data-arrival-frame]'),ctx=canvas.getContext('2d',{alpha:false});
const scene=ui.querySelector('[data-real-doorway]');
const motion=matchMedia('(prefers-reduced-motion: reduce)'),upright=matchMedia('(orientation: portrait)');
let wanted='',request=0,objectURL,mediaRequest,touch,swiped=false,progress=0,viewportHeight=1;
const distance=()=>viewportHeight*3.5;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
let current=new URLSearchParams(location.search).get('_lang')==='en'?'en':'ar';
function paint(){document.documentElement.lang=current;document.documentElement.dir=current==='ar'?'rtl':'ltr';ui.querySelectorAll('[data-copy]').forEach(x=>x.textContent=(current==='ar'?ar:en)[x.dataset.copy]);switcher.textContent=current==='ar'?'English':'العربية';close.setAttribute('aria-label',current==='ar'?'إغلاق':'Close');updateLoadState(loadState);}
function align(){
 points?.layout();
 const {width,height}=ui.getBoundingClientRect();if(!width||!height)return;viewportHeight=height;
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
function clearCanvas(){
 delete ui.dataset.entryFrame;delete ui.dataset.caravanInShot;
 points.sync(-1,0);if(lastShot!=='opening'){lastShot='opening';align();}
}
function showFrame(){
 if(!ctx||!atlas||document.hidden||dialog.open||ui.dataset.entryMotion!=='active')return;
 const frame=clamp(Math.round(progress*(atlas.frames-1)),0,atlas.frames-1);
 if(frame===last)return;last=frame;
 if(!frame){clearCanvas();return;}
 const {w,h,fps,tiles,frames}=atlas,t=frame/fps,vertical=w<h;
 const terminal=frame===frames-1;
 const useOriginal=terminal&&fullEnd;
 const paintW=useOriginal?fullEnd.width:w,paintH=useOriginal?fullEnd.height:h;
 if(canvas.width!==paintW||canvas.height!==paintH){canvas.width=paintW;canvas.height=paintH;}
 if(useOriginal)ctx.drawImage(fullEnd,0,0);
 else{
  const cell=frame%32,source=tiles[Math.floor(frame/32)];
  ctx.drawImage(source,2+(cell%8)*(w+2),2+Math.floor(cell/8)*(h+2),w,h,0,0,w,h);
 }
 ui.dataset.entryFrame=t.toFixed(4);
 const assembled=t>=(vertical?6.45:7.0)&&t<=(vertical?7.55:8.15);
 const shot=terminal?'terminal':assembled?'assembled':'film';
 if(shot!==lastShot){
  lastShot=shot;ui.toggleAttribute('data-caravan-in-shot',terminal);
  points.sync(terminal?(vertical?852:747):assembled?(vertical?180:195):-1,vertical?852:747,vertical);
  align();
 }
}
// Sharpen the same sampled frame after release. Never seek while a finger is
// on the screen; a stale native decode cannot overwrite a later gesture.
function cancelDetail(){clearTimeout(detailTimer);detailSeq++;}
function settleDetail(){
 cancelDetail();
 if(!atlas||last<=0||last===atlas.frames-1||!Number.isFinite(video.duration))return;
 const index=last,time=index/atlas.fps,revision=detailSeq;
 detailTimer=setTimeout(()=>{
  if(touch||last!==index||revision!==detailSeq||document.hidden)return;
  const paint=()=>{
   if(touch||last!==index||revision!==detailSeq||video.readyState<2||Math.abs(video.currentTime-time)>.025)return;
   canvas.width=video.videoWidth;canvas.height=video.videoHeight;ctx.drawImage(video,0,0);
  };
  if(!video.seeking&&Math.abs(video.currentTime-time)<=.008){paint();return;}
  video.addEventListener('seeked',paint,{once:true});video.currentTime=time;
 },90);
}
function changeProgress(dy){progress=clamp(progress+dy/distance(),0,1);ui.dataset.entryProgress=progress.toFixed(5);}
// Pointer deltas change only the cinema's private position. Browser scroll is
// never used, and decoded touch frames can only be shown during a real move.
ui.addEventListener('pointerdown',event=>{
 if(event.pointerType!=='touch'||!event.isPrimary||dialog.open||event.target.closest('.rp-point-panel')||ui.dataset.entryMotion!=='active')return;
 cancelDetail();swiped=false;
 touch={id:event.pointerId,previous:event.clientY,start:event.clientY};
});
window.addEventListener('pointermove',event=>{
 if(event.pointerId!==touch?.id||dialog.open)return;
 const dy=touch.previous-event.clientY;
 if(!dy||(!swiped&&Math.abs(touch.start-event.clientY)<5))return;
 touch.previous=event.clientY;
 swiped=true;changeProgress(dy);showFrame();
});
const stop=event=>{if(event.pointerId===touch?.id){touch=undefined;settleDetail();}};
window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop);
ui.addEventListener('click',event=>{if(swiped&&event.pointerType==='touch'){swiped=false;event.preventDefault();event.stopImmediatePropagation();}},{capture:true});
window.addEventListener('wheel',event=>{
 if(event.ctrlKey||dialog.open||event.target.closest?.('.rp-point-panel')||ui.dataset.entryMotion!=='active')return;
 event.preventDefault();changeProgress(event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?viewportHeight:1));showFrame();settleDetail();
},{passive:false});
window.addEventListener('keydown',event=>{
 if(event.defaultPrevented||event.altKey||event.metaKey||event.ctrlKey||dialog.open||event.target.closest?.('button,a,input,.rp-point-panel')||ui.dataset.entryMotion!=='active')return;
 const amount={ArrowUp:-40,ArrowDown:40,PageUp:-viewportHeight,PageDown:viewportHeight,Home:-Infinity,End:Infinity,' ':viewportHeight}[event.key];
 if(amount===undefined)return;event.preventDefault();changeProgress(event.shiftKey&&event.key===' '?-amount:amount);showFrame();settleDetail();
});
function clearFrames(){atlas?.tiles.forEach(tile=>tile.close?.());atlas=undefined;last=-1;lastShot='';if(fullEnd){fullEnd.width=fullEnd.height=0;fullEnd=undefined;}}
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
async function parseAtlas(blob,expected,signal,progressPaint){
 const buffer=await blob.arrayBuffer(),v=new DataView(buffer);
 if(v.getUint32(0)!==0x52494753||v.getUint32(4)!==0x43524231)throw Error('Unexpected scrub pack');
 const [w,h,frames,fps,pages]=Array.from({length:5},(_,i)=>v.getUint32(8+4*i,true));
 if(w!==expected.w/4||h!==expected.h/4||frames!==expected.frames||fps!==12||pages!==Math.ceil(frames/32))throw Error('Unexpected scrub geometry');
 const tiles=[];let n=28;
 try{
  for(let i=0;i<pages;i++){
   if(signal.aborted||n+4>buffer.byteLength)throw Error('Scrub pack incomplete');
   const size=v.getUint32(n,true);n+=4;if(size<20||n+size>buffer.byteLength)throw Error('Scrub page incomplete');
   const page=new Blob([new Uint8Array(buffer,n,size)],{type:'image/webp'});n+=size;
   const image=await createImageBitmap(page);tiles.push(image);
   if(image.width!==8*(w+2)+2||image.height!==4*(h+2)+2)throw Error('Unexpected scrub page dimensions');
   progressPaint(i+1,pages);
  }
  if(n!==buffer.byteLength)throw Error('Unexpected scrub pack data');
  return {w,h,frames,fps,tiles};
 }catch(error){tiles.forEach(image=>image.close());throw error;}
}
async function setFilm(){
 const track=upright.matches?'portrait':'wide',expected=fullFilm[track];
 const src=`/media/landing-${track}-v2.mp4`,slides=`/media/landing-${track}-scrub-v1.pack`;
 if(!motion.matches&&wanted===src)return;
 const id=++request;mediaRequest?.abort();touch=undefined;cancelDetail();
 clearFrames();emptyScene();
 if(objectURL){video.removeAttribute('src');video.load();URL.revokeObjectURL(objectURL);objectURL=undefined;}
 if(motion.matches){wanted='';gate.hidden=true;switcher.inert=door.inert=false;return;}
 const controller=new AbortController(),signal=controller.signal;mediaRequest=controller;wanted=src;
 gate.hidden=false;switcher.inert=door.inert=true;setProgress(0);updateLoadState('loading');
 let timeout;const read=[0,0];
 function waitForActivity(){clearTimeout(timeout);timeout=setTimeout(()=>controller.abort(),45000);}
 async function receive(path,target,mime,index){
  const response=await fetch(path,{signal,credentials:'same-origin',redirect:'error'});
  if(response.status!==200||(response.headers.get('Content-Type')||'').split(';')[0]!==mime)throw Error('Full landing media unavailable');
  const total=Number(response.headers.get('Content-Length'));
  if(total&&total!==target)throw Error('Unexpected landing media size');
  const parts=[];let bytes=0;
  if(response.body){
   const reader=response.body.getReader();
   for(;;){const {done,value}=await reader.read();if(done)break;
    if(request!==id||signal.aborted)throw Error('Film load cancelled');waitForActivity();bytes+=value.byteLength;
    if(bytes>target){void reader.cancel();throw Error('Unexpected landing media size');}
    parts.push(value);read[index]=bytes;
    setProgress(Math.min(94,Math.floor(94*(read[0]+read[1])/(expected.bytes+expected.atlas))));
   }
  }else{const buffer=await response.arrayBuffer();bytes=buffer.byteLength;parts.push(buffer);}
  if(bytes!==target||signal.aborted)throw Error('Incomplete landing media');
  return new Blob(parts,{type:mime});
 }
 let decoded;
 try{
  waitForActivity();await previewCacheReady();if(request!==id||signal.aborted)throw Error('Film load cancelled');
  const [movie,pack]=await Promise.all([receive(src,expected.bytes,'video/mp4',0),receive(slides,expected.atlas,'application/octet-stream',1)]);
  if(request!==id||signal.aborted)throw Error('Film load cancelled');
  updateLoadState('verifying');setProgress(94);waitForActivity();
  const mediaURL=URL.createObjectURL(movie);objectURL=mediaURL;
  await nextVideoEvent('loadeddata',signal,()=>{video.preload='auto';video.src=mediaURL;video.load();});
  if(video.videoWidth!==expected.w||video.videoHeight!==expected.h||Math.abs(video.duration-expected.seconds)>.08)throw Error('Unexpected film metadata');
  await inspectSeek((expected.frames-1)/12,signal);waitForActivity();
  const end=document.createElement('canvas');end.width=expected.w;end.height=expected.h;end.getContext('2d',{alpha:false}).drawImage(video,0,0);
  decoded=await parseAtlas(pack,expected,signal,(ready,count)=>{waitForActivity();if(request===id)setProgress(94+Math.floor(5*ready/count));});
  if(request!==id||signal.aborted)throw Error('Film load cancelled');
  atlas=decoded;decoded=undefined;fullEnd=end;setProgress(100);ui.dataset.entryMotion='active';showFrame();gate.hidden=true;switcher.inert=door.inert=false;
 }catch{
  controller.abort();decoded?.tiles.forEach(image=>image.close());
  if(request===id){wanted='';emptyScene();updateLoadState('error');}
 }finally{clearTimeout(timeout);}
}
retry.addEventListener('click',()=>void setFilm());
upright.addEventListener('change',()=>void setFilm());motion.addEventListener('change',()=>void setFilm());
void setFilm();
