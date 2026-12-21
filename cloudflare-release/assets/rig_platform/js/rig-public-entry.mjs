import {previewCacheReady} from "./rig-cache-ready.mjs";
const ui=document.querySelector('[data-guest-entry]');
const dialog=ui.querySelector('dialog'),door=ui.querySelector('[data-open]'),close=dialog.querySelector('[data-close]');

const switcher=ui.querySelector('[data-language]');
const en={eyebrow:'Interface preview',heading:'The rig yard',intro:'Open the caravan to preview the platform.',caravan:'Caravan · Preview',brand:'Faiad Bergin',signin:'Preview Rig Platform',use:'Interface preview. Sign-in, records and saving are not connected yet.',erp:'Preview the 12 rig slots',tour:'Original tour',scroll:'Scroll to move the film'};
const ar=Object.fromEntries([...ui.querySelectorAll('[data-copy]')].map(x=>[x.dataset.copy,x.textContent]));
const video=ui.querySelector('[data-arrival-film]'),surface=ui.closest('.arrival-scroll');
const motion=matchMedia('(prefers-reduced-motion: reduce)'),upright=matchMedia('(orientation: portrait)');
let wanted='',request=0,raf=0,objectURL,mediaRequest;
let current=new URLSearchParams(location.search).get('_lang')==='en'?'en':'ar';
function paint(){document.documentElement.lang=current;document.documentElement.dir=current==='ar'?'rtl':'ltr';ui.querySelectorAll('[data-copy]').forEach(x=>x.textContent=(current==='ar'?ar:en)[x.dataset.copy]);switcher.textContent=current==='ar'?'English':'العربية';close.setAttribute('aria-label',current==='ar'?'إغلاق':'Close');}
const scene=ui.querySelector('[data-real-doorway]');
if(scene){
 const align=()=>{
  if(!scene.complete||!scene.naturalWidth)return;
  const {width,height}=scene.getBoundingClientRect();if(!width||!height)return;
  const scale=Math.max(width/1280,height/720);
  ui.style.setProperty('--door-x',`${Math.round(1280*.118*scale)}px`);
  ui.style.setProperty('--door-y',`${Math.round((height-720*scale)/2+720*.594*scale)}px`);
 };
 scene.addEventListener('load',align);scene.addEventListener('error',()=>{scene.hidden=true;ui.style.removeProperty('--door-x');ui.style.removeProperty('--door-y');});
 new ResizeObserver(align).observe(ui);align();
}
paint();switcher.addEventListener('click',()=>{current=current==='ar'?'en':'ar';paint();});
door.addEventListener('click',()=>{dialog.showModal();close.focus()});close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>door.focus());

// Normal browser scroll is the only clock. At rest the HTML video stays paused;
// no playback, loop, forced scroll, or gesture capture is used.
function syncFrame(){
 raf=0;if(motion.matches||document.hidden||dialog.open||video.seeking||!Number.isFinite(video.duration))return;
 const range=Math.max(1,surface.offsetHeight-ui.offsetHeight);
 const distance=-surface.getBoundingClientRect().top;
 const progress=Math.max(0,Math.min(1,distance/range));
 const target=progress*Math.max(0,video.duration-1/24);
 if(Math.abs(video.currentTime-target)>.035)video.currentTime=target;
}
function queue(){if(!raf)raf=requestAnimationFrame(syncFrame);}
async function setFilm(){
 const src=`/media/landing-${upright.matches?'portrait':'wide'}-v1.mp4`;
 if(!motion.matches&&wanted===src){queue();return;}
 const id=++request;mediaRequest?.abort();
 if(motion.matches){
  video.removeAttribute('src');video.load();wanted='';delete ui.dataset.entryMotion;
  if(objectURL)URL.revokeObjectURL(objectURL);objectURL=undefined;return;
 }
 const controller=new AbortController();mediaRequest=controller;wanted=src;
 try{
  await previewCacheReady();if(request!==id||motion.matches)return;
  // A complete local blob is seekable on browsers that cannot seek paused
  // network media. The source stays same-origin and the device cache is reused.
  const response=await fetch(src,{signal:controller.signal,credentials:'same-origin'});
  if(!response.ok||!/^video\/mp4\b/i.test(response.headers.get('Content-Type')||''))throw Error('Landing film unavailable');
  const blob=await response.blob();if(request!==id||motion.matches)return;
  const previous=objectURL;objectURL=URL.createObjectURL(blob);
  video.preload='auto';video.src=objectURL;video.load();
  if(previous)URL.revokeObjectURL(previous);
 }catch{if(request===id){wanted='';delete ui.dataset.entryMotion;}}
}
video.addEventListener('loadeddata',()=>{ui.dataset.entryMotion='active';queue();});
video.addEventListener('seeked',queue);
video.addEventListener('error',()=>{delete ui.dataset.entryMotion;});
window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue,{passive:true});
document.addEventListener('visibilitychange',queue);
new MutationObserver(queue).observe(dialog,{attributes:true,attributeFilter:['open']});
upright.addEventListener('change',()=>void setFilm());motion.addEventListener('change',()=>void setFilm());
void setFilm();
