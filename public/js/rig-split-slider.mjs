const copy={
 ar:{label:'جولة في ملفات الحفارات',prev:'السابق',next:'التالي',cta:'افتح سجلات الحفارات',slides:[
  ['ملفّ لكل حفّارة','ابدأ بنظرة عامة على حالة الحفّارة ونوعها وموقعها. تجد أيضاً المستندات وقطع الغيار المسجّلة عندما تكون متاحة لحسابك.','ساحة الحفّارات في الجولة'],
  ['المعدّات والصيانة','اختر معدّة مرتبطة بالحفّارة لقراءة قواعد صيانتها الوقائية وكميات أوامر الصيانة. هذه الكميات ليست رصيد المخزون.','مشهد من مراحل تركيب الحفّارة'],
  ['تقارير كل وردية','راجع تقارير الحفّارة المختارة فقط. يعرض النظام رقم التقرير وتاريخه والوردية وحالته بحسب صلاحيات حسابك.','مشهد من موقع الحفّارات']
 ]},
 en:{label:'Explore rig workspaces',prev:'Previous',next:'Next',cta:'Open rig records',slides:[
  ['A file for every rig','Start with the rig’s status, type and location. Recorded documents and spare parts appear when your account can access them.','Rig yard from the tour'],
  ['Equipment and maintenance','Select linked equipment to read preventive maintenance rules and work order quantities. These quantities are not inventory balances.','Rig assembly from the tour'],
  ['Reports by shift','Read reports for the selected rig only. See report number, date, shift and status according to your account permissions.','Another view of the rig site']
 ]}
};
const corners='cubic-bezier(.65,0,.16,1)', ease='cubic-bezier(.16,1,.3,1)';
export function mountSplitSlider(parent,before,onRecords){
 const make=(tag,cls,inside)=>{const el=document.createElement(tag);el.className=cls;if(inside)inside.append(el);return el;};
 const section=make('section','rp-split-section');parent.insertBefore(section,before);section.tabIndex=0;section.setAttribute('aria-roledescription','carousel');
 const photos=make('div','rp-split-photos',section),panel=make('div','rp-split-panel',section),stack=make('div','rp-split-copy',panel);
 const seam=make('div','rp-split-seam',section), controls=make('nav','rp-split-arrows',panel);
 const previous=make('button','rp-split-arrow',controls),next=make('button','rp-split-arrow',controls);
 for(const [button,glyph] of [[previous,'↑'],[next,'↓']]){button.type='button';const icon=make('span','',button);icon.textContent=glyph;icon.setAttribute('aria-hidden','true');}
 const changed=make('span','rp-split-sr',section);changed.setAttribute('aria-live','polite');
 const moved=matchMedia('(prefers-reduced-motion: reduce)');let selected=0,language='ar',stamp=0,animations=[],urls=[];
 const slides=copy.ar.slides.map((_,i)=>{
  const frame=make('div','rp-split-frame',photos), image=make('img','rp-split-image',frame);image.decoding='async';
  const text=make('div','rp-split-block',stack),n=make('div','rp-split-count',text);n.dir='ltr';n.textContent=`0${i+1}  /  03`;n.setAttribute('aria-hidden','true');
  const title=make('h2','rp-split-title',text),desc=make('p','rp-split-desc',text),cta=make('a','rp-split-cta',text);cta.href='#fleet';cta.addEventListener('click',onRecords);
  const dot=make('button','rp-split-dot',seam);dot.type='button';dot.addEventListener('click',()=>go(i));
  const thumb=make('img','rp-split-thumb',dot);thumb.alt='';thumb.decoding='async';
  return {frame,image,text,n,title,desc,cta,dot,thumb};
 });
 const reset=()=>slides.forEach(({frame,text,cta,dot},i)=>{
  const active=i===selected;frame.hidden=text.hidden=!active;frame.setAttribute('aria-hidden',String(!active));text.setAttribute('aria-hidden',String(!active));cta.tabIndex=active?0:-1;dot.setAttribute('aria-current',String(active));
 });
 const motion=(el,keyframes,options)=>{const a=el.animate(keyframes,{fill:'both',...options});animations.push(a);return a;};
 function go(nextIndex,direction=Math.sign(nextIndex-selected)||1){
  const index=(nextIndex+slides.length)%slides.length;if(index===selected)return;
  const old=slides[selected],incoming=slides[index],version=++stamp;
  for(const playing of animations)playing.cancel();animations=[];
  slides.forEach(({frame,text})=>{frame.style.zIndex='';text.style.zIndex='';});
  selected=index;reset();changed.textContent=copy[language].slides[index][0];
  if(moved.matches||typeof incoming.frame.animate!=='function')return;
  old.frame.hidden=old.text.hidden=false;old.frame.style.zIndex='1';incoming.frame.style.zIndex='2';incoming.text.style.zIndex='2';
  motion(incoming.frame,[{transform:`translateY(${-100*direction}%)`},{transform:'translateY(0)'}],{delay:140,duration:810,easing:corners});
  motion(old.frame,[{transform:'translateY(0)'},{transform:`translateY(${42*direction}%)`}],{delay:140,duration:810,easing:corners});
  motion(incoming.image,[{transform:`rotate(${-11*direction}deg) scale(1.34)`},{transform:'rotate(0) scale(1)'}],{delay:155,duration:1030,easing:ease});
  motion(old.image,[{transform:'rotate(0) scale(1)'},{transform:`rotate(${7*direction}deg) scale(1.12)`}],{delay:130,duration:790,easing:corners});
  [old.n,old.title,old.desc,old.cta].forEach((el,i)=>motion(el,[{opacity:1,transform:'translateY(0)'},{opacity:0,transform:`translateY(${-38*direction}px)`}],{delay:30*i,duration:300,easing:corners}));
  [incoming.n,incoming.title,incoming.desc,incoming.cta].forEach((el,i)=>motion(el,[{opacity:0,transform:`translateY(${46*direction}px)`},{opacity:1,transform:'translateY(0)'}],{delay:230+45*i,duration:570,easing:ease}));
  void Promise.allSettled(animations.map(a=>a.finished)).then(()=>{if(version!==stamp)return;reset();for(const playing of animations)playing.cancel();animations=[];});
 }
 previous.addEventListener('click',()=>go(selected-1,-1));next.addEventListener('click',()=>go(selected+1,1));
 section.addEventListener('keydown',e=>{
  const toward=language==='ar'?'ArrowLeft':'ArrowRight',away=language==='ar'?'ArrowRight':'ArrowLeft';
  if(e.key==='ArrowDown'||e.key===toward){e.preventDefault();go(selected+1,1);}
  if(e.key==='ArrowUp'||e.key===away){e.preventDefault();go(selected-1,-1);}
 });
 reset();
 return {
  element:section,
  localize(lang){language=lang==='en'?'en':'ar';panel.dir=language==='ar'?'rtl':'ltr';const text=copy[language];section.setAttribute('aria-label',text.label);seam.setAttribute('aria-label',text.label);controls.setAttribute('aria-label',text.label);previous.setAttribute('aria-label',text.prev);next.setAttribute('aria-label',text.next);slides.forEach((s,i)=>{const [label,desc,alt]=text.slides[i];s.title.textContent=label;s.desc.textContent=desc;s.image.alt=alt;s.cta.textContent=text.cta;s.dot.setAttribute('aria-label',label);});},
  setImage(index,url){const {image,thumb}=slides[index],old=urls[index];urls[index]=url;image.src=url;thumb.src=url;if(old)URL.revokeObjectURL(old);},
 };
}
