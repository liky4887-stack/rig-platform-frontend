import {previewCacheReady} from "./rig-cache-ready.mjs";
const ui=document.querySelector('[data-guest-entry]');
const dialog=ui.querySelector('dialog'),door=ui.querySelector('[data-open]'),close=dialog.querySelector('[data-close]');

const switcher=ui.querySelector('[data-language]');
const en={eyebrow:'Interface preview',heading:'The rig yard',intro:'Open the caravan to preview the platform.',caravan:'Caravan · Preview',brand:'Faiad Bergin',signin:'Preview Rig Platform',use:'Interface preview. Sign-in, records and saving are not connected yet.',erp:'Preview the 12 rig slots',tour:'Original tour'};
const ar=Object.fromEntries([...ui.querySelectorAll('[data-copy]')].map(x=>[x.dataset.copy,x.textContent]));
const video=ui.querySelector('[data-arrival-film]'),toggle=ui.querySelector('[data-film-toggle]');
const motion=matchMedia('(prefers-reduced-motion: reduce)'),upright=matchMedia('(orientation: portrait)');
let held=motion.matches,wanted='',request=0;
let current=new URLSearchParams(location.search).get('_lang')==='en'?'en':'ar';
function paint(){document.documentElement.lang=current;document.documentElement.dir=current==='ar'?'rtl':'ltr';ui.querySelectorAll('[data-copy]').forEach(x=>x.textContent=(current==='ar'?ar:en)[x.dataset.copy]);switcher.textContent=current==='ar'?'English':'العربية';close.setAttribute('aria-label',current==='ar'?'إغلاق':'Close');paintControl();}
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

function paintControl(){toggle.textContent=video.paused?(current==='ar'?'تشغيل الفيديو':'Play film'):(current==='ar'?'إيقاف حركة الفيديو':'Pause film');}
async function playFilm(){
 if(held||document.hidden||dialog.open)return;
 const src=`/media/landing-${upright.matches?'portrait':'wide'}-v1.mp4`;
 const id=++request;
 if(wanted!==src){
  await previewCacheReady();
  if(id!==request||held||document.hidden||dialog.open)return;
  wanted=src;video.src=src;video.defaultMuted=true;video.muted=true;
 }
 try{await video.play();}catch{/* A device may block autoplay; the Play control remains available. */}
 paintControl();
}
video.addEventListener('loadeddata',()=>{ui.dataset.entryMotion='active';});
video.addEventListener('error',()=>{delete ui.dataset.entryMotion;wanted='';paintControl();});
video.addEventListener('play',paintControl);video.addEventListener('pause',paintControl);
toggle.hidden=false;toggle.addEventListener('click',()=>{
 if(!video.paused){held=true;video.pause();}else{held=false;void playFilm();}
});
const sync=()=>{if(document.hidden||dialog.open||held)video.pause();else void playFilm();};
document.addEventListener('visibilitychange',sync);
const observer=new MutationObserver(sync);observer.observe(dialog,{attributes:true,attributeFilter:['open']});
upright.addEventListener('change',sync);
motion.addEventListener('change',()=>{held=motion.matches;sync();});
paintControl();void playFilm();
