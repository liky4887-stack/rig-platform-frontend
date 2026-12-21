import {pageTurn,paperFaces} from "./rig-page-turn.mjs";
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
  const fold=item('div','rp-story-fold',shell);fold.setAttribute('aria-hidden','true');
  return {section,shell,title,body,cta,fold};
 });
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let raf=0,measureRaf=0,height=0,starts=[],previous,frameY,visible=new Set();
 function clearShell({shell,fold}){
  if(!shell.dataset.paperFace)return;
  shell.style.removeProperty('transform');shell.style.removeProperty('opacity');fold.style.removeProperty('opacity');
  delete shell.dataset.paperFace;delete shell.dataset.paperEdge;
 }
 function face({shell,fold},values,side){
  if(shell.dataset.paperFace!==side)shell.dataset.paperFace=side;
  if(shell.dataset.paperEdge!==values.edge)shell.dataset.paperEdge=values.edge;
  shell.style.transform=`perspective(1250px) translateY(${values.rise.toFixed(2)}px) rotateY(${values.angle.toFixed(2)}deg)`;
  shell.style.opacity=values.alpha.toFixed(4);fold.style.opacity=values.fold.toFixed(4);
 }
 function update(){
  raf=0;if(motion.matches||!starts.length||!height)return;
  const y=window.scrollY;if(y===frameY)return;frameY=y;
  const last=previous,state=pageTurn(y,height,starts,last);previous={...state,y};
  if(!last||last.active!==state.active||last.turn?.to!==state.turn?.to){
   const show=new Set(state.active<0?[]:[state.active]);
   if(state.turn){show.add(state.turn.to);if(state.turn.to>0)show.add(state.turn.to-1);}
   for(const index of visible)if(!show.has(index)){
    const part=parts[index];part.shell.removeAttribute('data-story-visible');clearShell(part);
   }
   for(const index of show)if(!visible.has(index))parts[index].shell.setAttribute('data-story-visible','');
   visible=show;
  }
  if(state.turn){
   const {to,edge,progress}=state.turn;const faces=paperFaces(state.turn,height);
   face(parts[to],faces.in,'incoming');if(to>0)face(parts[to-1],faces.out,'outgoing');
   if(main.dataset.turnEdge!==edge)main.dataset.turnEdge=edge;
   main.dataset.turnProgress=progress.toFixed(4);
  }else if(last?.turn){
   if(state.active>=0)clearShell(parts[state.active]);
   delete main.dataset.turnEdge;delete main.dataset.turnProgress;
  }
  if(!last||last.active!==state.active){
   if(state.active>=0)main.dataset.storyStep=String(state.active+1);else delete main.dataset.storyStep;
  }
  if(!main.hasAttribute('data-story-ready'))main.setAttribute('data-story-ready','');
 }
 function queue(){
  if(raf||!starts.length)return;
  if(previous?.active===-1&&scrollY<starts[0]-height*.9)return;
  raf=requestAnimationFrame(update);
 }
 function measure(){
  measureRaf=0;frameY=undefined;
  if(motion.matches){starts=[];previous=undefined;visible.clear();for(const part of parts){clearShell(part);part.shell.removeAttribute('data-story-visible');}main.removeAttribute('data-story-ready');delete main.dataset.storyStep;delete main.dataset.turnEdge;delete main.dataset.turnProgress;return;}
  const y=window.scrollY,base=main.getBoundingClientRect().top+y;
  height=document.documentElement.clientHeight||innerHeight;
  // Sticky elements' live rectangles are clamped after pinning. The normal-flow
  // positions are the sum of scene heights, since the scenes abut without gaps.
  let offset=base;
  starts=parts.map(({section})=>{const start=offset;offset+=section.offsetHeight;return start;});
  queue();
 }
 function queueMeasure(){if(!measureRaf)measureRaf=requestAnimationFrame(measure);}
 window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queueMeasure,{passive:true});
 motion.addEventListener('change',queueMeasure);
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
