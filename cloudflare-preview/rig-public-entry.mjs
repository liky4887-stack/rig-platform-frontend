import {mountHotspots} from './animated-rig-hotspots.mjs?v=landing-1';
import {previewCacheReady} from './rig-cache-ready.mjs';
const ui=document.querySelector('[data-guest-entry]');
const dialog=ui.querySelector('dialog'),door=ui.querySelector('[data-open]'),close=dialog.querySelector('[data-close]');
const switcher=ui.querySelector('[data-language]'),gate=ui.querySelector('[data-film-loader]');
const en={eyebrow:'Interface preview',heading:'The rig yard',intro:'Open the caravan to preview the platform.',caravan:'Caravan',brand:'Faiad Bergin',signin:'Preview Rig Platform',use:'Interface preview. Sign-in, records and saving are not connected yet.',erp:'Preview the 12 rig slots',tour:'Original tour',loadBrand:'Faiad Bergin',loadSector:'Oil Services',loading:'Loading the original film'};
const ar=Object.fromEntries([...ui.querySelectorAll('[data-copy]')].map(x=>[x.dataset.copy,x.textContent]));
const video=ui.querySelector('[data-arrival-film]'),canvas=ui.querySelector('[data-arrival-frame]'),ctx=canvas.getContext('2d',{alpha:false});
const scene=ui.querySelector('[data-real-doorway]');
const motion=matchMedia('(prefers-reduced-motion: reduce)'),upright=matchMedia('(orientation: portrait)');
let wanted='',request=0,objectURL,mediaRequest,touch,mode='desktop',swiped=false,progress=0;
const distance=()=>Math.max(1,ui.clientHeight*5);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
let current=new URLSearchParams(location.search).get('_lang')==='en'?'en':'ar';
function paint(){document.documentElement.lang=current;document.documentElement.dir=current==='ar'?'rtl':'ltr';ui.querySelectorAll('[data-copy]').forEach(x=>x.textContent=(current==='ar'?ar:en)[x.dataset.copy]);switcher.textContent=current==='ar'?'English':'العربية';close.setAttribute('aria-label',current==='ar'?'إغلاق':'Close');gate.setAttribute('aria-label',(current==='ar'?ar:en).loading);gate.querySelector('progress').setAttribute('aria-label',(current==='ar'?ar:en).loading);}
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
function setProgress(p){const meter=gate.querySelector('progress');if(p===null){meter.removeAttribute('value');gate.querySelector('[data-film-percent]').textContent='';return;}meter.value=p;gate.querySelector('[data-film-percent]').textContent=`${p}%`;}
function showFrame(direction=0){
 if(!ctx||video.readyState<2||video.seeking)return;
 if(progress<=.001){delete ui.dataset.entryFrame;delete ui.dataset.caravanInShot;points?.sync(-1,0);align();return;}
 const shown=Number(ui.dataset.entryFrame||0),target=targetFrame();
 if(direction&&((video.currentTime-shown)*direction<=0||(target-video.currentTime)*direction<-.042))return;
 const w=video.videoWidth,h=video.videoHeight;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 ctx.drawImage(video,0,0,w,h);
 ui.dataset.entryFrame=video.currentTime.toFixed(4);
 // The supplied film's final portrait and wide shots both contain the caravan.
 const terminal=video.currentTime>=video.duration-.46;
 ui.toggleAttribute('data-caravan-in-shot',terminal);
 const assembled=video.currentTime>=(w<h?6.45:7.0)&&video.currentTime<=(w<h?7.55:8.15);
 points?.sync(terminal?(w<h?852:747):assembled?(w<h?180:195):-1,w<h?852:747,w<h);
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
function finish(ready){
 gate.hidden=true;switcher.inert=door.inert=false;
 if(ready){ui.dataset.entryMotion='active';setProgress(100);seek();}
 else {delete ui.dataset.entryMotion;delete ui.dataset.entryFrame;delete ui.dataset.caravanInShot;points?.sync(-1,0);align();}
}
async function setFilm(){
 const src=`/media/landing-${upright.matches?'portrait':'wide'}-v1.mp4`;
 if(!motion.matches&&wanted===src)return;
 const id=++request;mediaRequest?.abort();
 if(motion.matches){
  video.removeAttribute('src');video.load();wanted='';finish(false);
  if(objectURL)URL.revokeObjectURL(objectURL);objectURL=undefined;return;
 }
 const controller=new AbortController();mediaRequest=controller;wanted=src;
 if(!ui.dataset.entryMotion){gate.hidden=false;switcher.inert=door.inert=true;setProgress(0);}
 const timeout=setTimeout(()=>{if(request===id){controller.abort();wanted='';finish(false);}},28000);
 try{
  await previewCacheReady();if(request!==id||controller.signal.aborted)return;
  const response=await fetch(src,{signal:controller.signal,credentials:'same-origin'});
  if(!response.ok||!/^video\/mp4\b/i.test(response.headers.get('Content-Type')||''))throw Error('Landing film unavailable');
  const total=Number(response.headers.get('Content-Length')),parts=[];
  if(response.body){
   if(!total)setProgress(null);
   const reader=response.body.getReader();let bytes=0;
   for(;;){const {done,value}=await reader.read();if(done)break;parts.push(value);bytes+=value.byteLength;if(total&&request===id)setProgress(Math.min(99,Math.floor(100*bytes/total)));}
  }else parts.push(await response.arrayBuffer());
  if(request!==id||controller.signal.aborted)return;
  const blob=new Blob(parts,{type:'video/mp4'});
  const previous=objectURL;objectURL=URL.createObjectURL(blob);
  try{await new Promise((resolve,reject)=>{
   const complete=e=>{video.removeEventListener('loadeddata',complete);video.removeEventListener('error',complete);controller.signal.removeEventListener('abort',complete);e.type==='loadeddata'?resolve():reject(Error('Film not ready'));};
   video.addEventListener('loadeddata',complete,{once:true});video.addEventListener('error',complete,{once:true});controller.signal.addEventListener('abort',complete,{once:true});
   video.preload='auto';video.src=objectURL;video.load();
  });}finally{if(previous)URL.revokeObjectURL(previous);}
  if(request===id&&!controller.signal.aborted){finish(true);}
 }catch{if(request===id){wanted='';finish(false);}}
 finally{clearTimeout(timeout);}
}
video.addEventListener('seeked',()=>{if(mode==='desktop')seek();});
upright.addEventListener('change',()=>void setFilm());motion.addEventListener('change',()=>void setFilm());
void setFilm();
