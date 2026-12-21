const ui=document.querySelector('[data-guest-entry]');
const dialog=ui.querySelector('dialog'),door=ui.querySelector('[data-open]'),close=dialog.querySelector('[data-close]');

const switcher=ui.querySelector('[data-language]');
const en={eyebrow:'Interface preview',heading:'The rig yard',intro:'Tap the caravan door.',caravan:'Caravan · Preview',brand:'Faiad Bergin',signin:'Preview Rig Platform',use:'Interface preview. Sign-in, records and saving are not connected yet.',erp:'Preview the 12 rig slots',tour:'Original tour'};
const ar=Object.fromEntries([...ui.querySelectorAll('[data-copy]')].map(x=>[x.dataset.copy,x.textContent]));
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
