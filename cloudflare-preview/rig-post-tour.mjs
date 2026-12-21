const storyCopy={
 ar:{label:'ما بعد الجولة',open:'افتح سجلات الحفارات',chapters:[
  ['من الجولة إلى السجلات','كل حفارة لها ملف','الجولة تعرض أجزاء الحفارة بصرياً. أما السجلات فتُعرض في ملف الحفارة المسجّلة، بحسب صلاحيات حسابك.',['جولة ميدانية','ملفات الحفارات']],
  ['النظرة العامة','حالة الحفارة ومعدّاتها','تبدأ النظرة العامة بحالة الحفارة ونوعها وموقعها، ثم تعرض المستندات وقطع الغيار المسجلة لها عند توفرها.',['الحالة والموقع','المستندات','قطع الغيار']],
  ['الإدارة والأسطول','تابع المعدّات المرتبطة','اختر معدّة مرتبطة بالحفارة لعرض قواعد الصيانة الوقائية وكميات أوامر الصيانة الخاصة بها. كميات الأوامر ليست رصيد المخزون.',['المعدات المرتبطة','الصيانة الوقائية','أوامر الصيانة']],
  ['التقارير اليومية','اطّلع على تقارير الورديات','يفتح كل ملف التقارير اليومية لتلك الحفارة فقط. يعرض رقم التقرير وتاريخه والوردية وحالته إذا كانت متاحة لحسابك.',['رقم التقرير','التاريخ والوردية','حالة التقرير']],
  ['سجلات الحفارات','اختر الحفارة وافتح ملفها','من القائمة تختار الحفارة، ثم تتنقل بين النظرة العامة والإدارة والأسطول والتقارير اليومية من داخل ملفها.',['حسب صلاحيات حسابك','عرض للقراءة فقط']]
 ]},
 en:{label:'Beyond the tour',open:'Open rig records',chapters:[
  ['From tour to records','A workspace for each rig','The tour shows the parts of a rig. Records are available in the workspace for a registered rig, according to your account permissions.',['Field tour','Rig workspaces']],
  ['Overview','Rig status and records','The overview shows a rig’s status, type, and location, followed by its recorded documents and spare parts when available.',['Status and location','Documents','Spare parts']],
  ['Administration and fleet','See linked equipment','Select equipment linked to a rig to see its preventive maintenance rules and maintenance order quantities. Order quantities are not stock on hand.',['Linked equipment','Preventive maintenance','Maintenance orders']],
  ['Daily reports','Browse reports by shift','Each workspace shows only reports for that rig. See the report number, date, shift, and status when your account can access them.',['Report number','Date and shift','Report status']],
  ['Rig records','Choose a rig and open its workspace','Pick a rig, then move between Overview, Administration & fleet, and Daily reports without leaving its workspace.',['Subject to your account permissions','Read-only view']]
 ]}
};
export function mountPostTour(parent,before,onRecords){
 const main=document.createElement('section');main.className='rp-story';main.id='rp-platform-story';parent.insertBefore(main,before);
 const item=(tag,cls,node)=>{const el=document.createElement(tag);if(cls)el.className=cls;node.append(el);return el;};
 const scenery=item('div','rp-story-scenery',main);scenery.setAttribute('aria-hidden','true');item('div','rp-story-still',scenery);
 const parts=storyCopy.ar.chapters.map((_,i)=>{
  const section=item('section','rp-story-scene',main);section.style.setProperty('--rp-story-layer',String(i+1));if(i) section.classList.add('rp-story-incoming');
  const shell=item('div','rp-story-shell',section),top=item('div','rp-story-top',shell),mark=item('div','rp-story-count',top);mark.textContent=`0${i+1} / 05`;mark.dir='ltr';
  const words=item('div','rp-story-words',shell),title=item('h2','rp-story-title',words),body=item('p','rp-story-copy',words);
  title.id=`rig-story-heading-${i+1}`;section.setAttribute('aria-labelledby',title.id);
  const dots=item('div','rp-story-index',shell);dots.setAttribute('aria-hidden','true');for(let j=0;j<5;j++){const dot=item('span',j===i?'rp-story-current':'',dots);}
  const cta=i===4?item('a','rp-story-cta',words):null;
  if(cta){cta.href='#fleet';cta.addEventListener('click',onRecords);}
  return {section,shell,title,body,cta};
 });
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let raf=0,measureRaf=0,height=0,geometry=[],visible=null,animation;
 function update(){
  raf=0;if(motion.matches||!geometry.length||!height)return;
  const y=window.scrollY;
  // Activate a chapter as it enters the viewport; animate its own content
  // upward without moving the background or changing the scroll position.
  const nearest=geometry.findLast(point=>y+height*.28>=point.y);
  if(nearest&&visible!==nearest.shell){
   visible?.removeAttribute('data-story-visible');animation?.cancel();
   visible=nearest.shell;visible.setAttribute('data-story-visible','');
   main.dataset.storyStep=String(nearest.step);
   const rise=Math.round(Math.min(136,Math.max(58,height*.16)));
   animation=visible.animate([{transform:`translateY(${rise}px)`,opacity:.24},{transform:'translateY(0)',opacity:1}],{duration:580,easing:'cubic-bezier(.2,.7,.25,1)'});
  }else if(!nearest&&visible){
   visible.removeAttribute('data-story-visible');animation?.cancel();visible=null;delete main.dataset.storyStep;
  }
  main.setAttribute('data-story-ready','');
 }
 function queue(){if(!raf&&geometry.length)raf=requestAnimationFrame(update);}
 function measure(){
  measureRaf=0;if(motion.matches){geometry=[];animation?.cancel();visible?.removeAttribute('data-story-visible');visible=null;main.removeAttribute('data-story-ready');delete main.dataset.storyStep;return;}
  const y=window.scrollY,base=main.getBoundingClientRect().top+y;
  height=document.documentElement.clientHeight||innerHeight;
  // Sticky elements' live rectangles are clamped after pinning. The normal-flow
  // positions are the sum of scene heights, since the scenes abut without gaps.
  let offset=base;
  geometry=parts.map(({section,shell},i)=>{const point={y:offset,shell,step:i+1};offset+=section.offsetHeight;return point;});
  queue();
 }
 function queueMeasure(){if(!measureRaf)measureRaf=requestAnimationFrame(measure);}
 window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queueMeasure,{passive:true});
 window.visualViewport?.addEventListener('resize',queueMeasure,{passive:true});motion.addEventListener('change',queueMeasure);
 const observer=new ResizeObserver(queueMeasure);observer.observe(parent);for(const {section} of parts)observer.observe(section);queueMeasure();
 let image;
 return {
  setImage(url){if(image)URL.revokeObjectURL(image);image=url;main.style.setProperty('--rp-story-image',`url("${url}")`);},
  localize(lang){
   const copy=storyCopy[lang]||storyCopy.ar;main.setAttribute('aria-label',copy.label);
   parts.forEach((part,i)=>{const [,title,description]=copy.chapters[i];part.title.textContent=title;part.body.textContent=description;if(part.cta)part.cta.textContent=copy.open;});queueMeasure();
  }
 };
}
