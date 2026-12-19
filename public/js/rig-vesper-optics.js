// Decorative adaptation of the supplied Vesper glass optics. No form or data hooks.
(() => {
 const svgNS='http://www.w3.org/2000/svg';
 const nodes=new Map();let serial=0;
 const reflectionArt=()=>`/assets/rig_platform/images/rig-vesper-reflections${document.documentElement.dataset.rigTheme==='dark'?'-dark':''}.svg?v=warm-1`;
 window.addEventListener('rig-theme-change',()=>{for(const s of nodes.values())for(const img of [s.glare,s.distortion])img.setAttribute('href',reflectionArt());});
 const selector='.rig-glass-login[data-path=login] .for-login .page-card,.rp-point-panel.rig-glass-detail,.rp-vesper-surface';
 const add=(parent,tag,attrs={})=>{const elem=document.createElementNS(svgNS,tag);for(const [name,value] of Object.entries(attrs))elem.setAttribute(name,value);parent.append(elem);return elem;};
 const set=(elem,attrs)=>{for(const [name,value] of Object.entries(attrs))elem.setAttribute(name,value);};
 function lens(w,h,cut,inset=1){
  const x=w-inset,y=h-inset,r=Math.max(4,25-inset),b=7,n=cut+inset*(Math.SQRT2-1);
  return `M${n+b} ${inset}H${x-r}Q${x} ${inset} ${x} ${inset+r}V${h-n-b}Q${x} ${h-n} ${x-b} ${h-n+b}L${w-n+b} ${y-b}Q${w-n} ${y} ${w-n-b} ${y}H${inset+r}Q${inset} ${y} ${inset} ${y-r}V${n+b}Q${inset} ${n} ${inset+b} ${n-b}L${n-b} ${inset+b}Q${n} ${inset} ${n+b} ${inset}Z`;
 }
 const shard='M17 2H47Q56 2 49 9L10 48Q2 56 2 46V18Q2 2 17 2Z';
 const shardGlint='M6 35V18Q6 6 18 6H34';
 const gradient=(defs,id,stops)=>{const g=add(defs,'linearGradient',{id,x1:0,y1:0,x2:.89,y2:1});for(const [offset,color,opacity] of stops)add(g,'stop',{offset,'stop-color':color,'stop-opacity':opacity});};
 function make(card){
  const id=`rp-vesper-${++serial}`,url=suffix=>`url(#${id}-${suffix})`;
  const diffuser=document.createElement('i');diffuser.className='rp-vesper-diffuser';diffuser.setAttribute('aria-hidden','true');card.prepend(diffuser);
  const svg=add(card,'svg',{class:'rp-vesper-optics','aria-hidden':'true',focusable:'false',preserveAspectRatio:'none'});
  const defs=add(svg,'defs');
  const clip=add(add(defs,'clipPath',{id:`${id}-face`}), 'path');
  const rimClip=add(add(defs,'clipPath',{id:`${id}-bevel`}), 'path',{'clip-rule':'evenodd'});
  gradient(defs,`${id}-surface`,[[0,'var(--rig-muted)',.89],[.38,'var(--rig-card)',.90],[.7,'var(--rig-accent)',.90],[1,'var(--rig-sand)',.86]]);
  gradient(defs,`${id}-rim`,[[0,'var(--rig-glint)',.9],[.15,'var(--rig-sand)',.69],[.36,'var(--rig-coffee-soft)',.26],[.52,'var(--rig-glint)',.65],[.68,'var(--rig-gold)',.22],[.88,'var(--rig-sand)',.72],[1,'var(--rig-glint)',.92]]);
  gradient(defs,`${id}-gem`,[[0,'var(--rig-glint)',.38],[.22,'var(--rig-sand)',.24],[.45,'var(--rig-accent)',.26],[.73,'var(--rig-sand)',.25],[.86,'var(--rig-glint)',.6],[1,'var(--rig-glint)',.36]]);
  const displace=add(defs,'filter',{id:`${id}-bend`,x:'-12%',y:'-12%',width:'124%',height:'124%','color-interpolation-filters':'sRGB'});
  add(displace,'feTurbulence',{type:'fractalNoise',baseFrequency:'.011 .016',numOctaves:2,seed:7,result:'surface'});
  add(displace,'feDisplacementMap',{in:'SourceGraphic',in2:'surface',scale:30,xChannelSelector:'R',yChannelSelector:'G'});
  const shell=add(svg,'path',{fill:url('surface'),stroke:'var(--rig-border)','stroke-width':3});
  const glare=add(svg,'image',{href:reflectionArt(),'clip-path':url('face'),preserveAspectRatio:'none'});
  const bevel=add(svg,'path',{fill:url('gem'),'fill-rule':'evenodd',opacity:.72});
  const distortion=add(svg,'image',{href:reflectionArt(),'clip-path':url('bevel'),filter:url('bend'),preserveAspectRatio:'none',opacity:.76});
  const highlight=add(svg,'path',{fill:'none',stroke:url('rim'),opacity:.45,class:'rp-vesper-rim-glint'});
  const edge=add(svg,'path',{fill:'none',stroke:url('rim'),'stroke-width':1.65});
  const inside=add(svg,'path',{fill:'none',stroke:url('rim'),'stroke-width':.85,opacity:.49});
  const shards=['tl','br'].map(corner=>{const group=add(svg,'g',{'data-glass-fragment':corner});add(group,'path',{d:shard,fill:url('gem'),stroke:url('rim'),'stroke-width':1.35});add(group,'path',{d:shardGlint,fill:'none',stroke:'var(--rig-glint)','stroke-opacity':.37,'stroke-width':.75});return group;});
  const shapes={svg,diffuser,clip,rimClip,shell,glare,bevel,distortion,edge,inside,highlight,shards};
  nodes.set(card,shapes);resize.observe(card);
 }
 const resize=new ResizeObserver(changes=>{
  for(const {target,contentRect} of changes){
   const s=nodes.get(target);if(!s||!contentRect.width||!contentRect.height)continue;
   const w=target.clientWidth,h=target.clientHeight;
   const cut=Math.min(69,w*.155,h*.29),inset=Math.min(14,w*.029), fragment=Math.max(25,cut-6)/56;
   const outside=lens(w,h,cut),inside=lens(w,h,cut,inset),ring=`${outside} ${inside}`;
   set(s.svg,{viewBox:`0 0 ${w} ${h}`});set(s.clip,{d:outside});set(s.rimClip,{d:ring});set(s.shell,{d:outside});set(s.edge,{d:outside});set(s.inside,{d:inside});set(s.bevel,{d:ring});
   s.diffuser.style.clipPath=`path("${inside}")`;set(s.highlight,{d:lens(w,h,cut,inset*.34),'stroke-width':inset*.26});
   for(const art of [s.glare,s.distortion])set(art,{width:w,height:h});
   set(s.shards[0],{transform:`scale(${fragment})`});set(s.shards[1],{transform:`translate(${w} ${h}) rotate(180) scale(${fragment})`});
   target.classList.add('rp-vesper-ready');
  }
 });
 function refresh(){
  for(const card of nodes.keys())if(!card.isConnected){resize.unobserve(card);nodes.delete(card);}
  for(const card of document.querySelectorAll(selector))if(!nodes.has(card))make(card);
 }
 refresh();new MutationObserver(changes=>{
  if(changes.some(c=>[...c.addedNodes,...c.removedNodes].some(node=>node.nodeType===1)))refresh();
 }).observe(document.body,{childList:true,subtree:true});
})();
