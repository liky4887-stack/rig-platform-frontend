// Decorative adaptation of the supplied Vesper glass optics. No form or data hooks.
(() => {
 const svgNS='http://www.w3.org/2000/svg';
 const nodes=new Map();let serial=0,reflections;
 const artURL='/assets/rig_platform/images/rig-vesper-reflections.svg';
 async function bake(card,s,w,h){
  const dpr=Math.min(2,window.devicePixelRatio||1),key=`${w}/${h}/${dpr}`;
  if(s.bakeKey===key)return;s.bakeKey=key;
  reflections??=fetch(artURL).then(r=>{if(!r.ok)throw Error('Vesper reflections unavailable');return r.blob();}).then(blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);})).catch(()=>null);
  const embedded=await reflections;
  if(!embedded||s.bakeKey!==key||!card.isConnected)return;
  const svg=s.svg.cloneNode(true);svg.setAttribute('xmlns',svgNS);svg.setAttribute('width',w);svg.setAttribute('height',h);
  for(const image of svg.querySelectorAll('image'))image.setAttribute('href',embedded);
  svg.querySelector('.rp-vesper-rim-glint').style.filter='blur(.85px)';
  const source=new XMLSerializer().serializeToString(svg);
  const image=new Image();image.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  try{await image.decode();if(s.bakeKey!==key||!card.isConnected)return;
   const pad=96,canvas=s.canvas;
   canvas.width=Math.ceil((w+2*pad)*dpr);canvas.height=Math.ceil((h+2*pad)*dpr);
   canvas.style.cssText=`left:-${pad}px;top:-${pad}px;width:${w+2*pad}px;height:${h+2*pad}px`;
   const ctx=canvas.getContext('2d');
   // Draw the original optics at their exact CSS dimensions. Put the shadow in
   // the same static texture so rotations don't rerun SVG filters or shadows.
   if('filter' in ctx)ctx.filter=`drop-shadow(0 ${20*dpr}px ${26*dpr}px #050a15b3)`;
   else {ctx.shadowColor='#050a15b3';ctx.shadowBlur=52*dpr;ctx.shadowOffsetY=20*dpr;}
   ctx.drawImage(image,pad*dpr,pad*dpr,w*dpr,h*dpr);card.classList.add('rp-vesper-baked');
  }catch{/* Leave the lightweight static plate in place on render failure. */}
 }

 const selector='.rig-glass-login[data-path=login] .for-login .page-card,.rp-point-panel.rig-glass-detail,.rig-glass-record,.rp-story-card';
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
  gradient(defs,`${id}-surface`,[[0,'#213a57',.89],[.38,'#0b172a',.90],[.7,'#0f1e34',.90],[1,'#263a56',.86]]);
  gradient(defs,`${id}-rim`,[[0,'#e2f3ff',.9],[.15,'#c1d6ee',.69],[.36,'#8598b0',.26],[.52,'#d4ebff',.65],[.68,'#597185',.22],[.88,'#abc7eb',.72],[1,'#ddf0ff',.92]]);
  gradient(defs,`${id}-gem`,[[0,'#e1f2ff',.38],[.22,'#b6d4f9',.24],[.45,'#253f67',.26],[.73,'#779bd1',.25],[.86,'#d1e1f6',.6],[1,'#d9eeff',.36]]);
  const displace=add(defs,'filter',{id:`${id}-bend`,x:'-12%',y:'-12%',width:'124%',height:'124%','color-interpolation-filters':'sRGB'});
  add(displace,'feTurbulence',{type:'fractalNoise',baseFrequency:'.011 .016',numOctaves:2,seed:7,result:'surface'});
  add(displace,'feDisplacementMap',{in:'SourceGraphic',in2:'surface',scale:30,xChannelSelector:'R',yChannelSelector:'G'});
  const shell=add(svg,'path',{fill:url('surface'),stroke:'#091831','stroke-width':3});
  const glare=add(svg,'image',{href:'/assets/rig_platform/images/rig-vesper-reflections.svg','clip-path':url('face'),preserveAspectRatio:'none'});
  const bevel=add(svg,'path',{fill:url('gem'),'fill-rule':'evenodd',opacity:.72});
  const distortion=add(svg,'image',{href:'/assets/rig_platform/images/rig-vesper-reflections.svg','clip-path':url('bevel'),filter:url('bend'),preserveAspectRatio:'none',opacity:.76});
  const highlight=add(svg,'path',{fill:'none',stroke:url('rim'),opacity:.45,class:'rp-vesper-rim-glint'});
  const edge=add(svg,'path',{fill:'none',stroke:url('rim'),'stroke-width':1.65});
  const inside=add(svg,'path',{fill:'none',stroke:url('rim'),'stroke-width':.85,opacity:.49});
  const shards=['tl','br'].map(corner=>{const group=add(svg,'g',{'data-glass-fragment':corner});add(group,'path',{d:shard,fill:url('gem'),stroke:url('rim'),'stroke-width':1.35});add(group,'path',{d:shardGlint,fill:'none',stroke:'#e5f5ff','stroke-opacity':.37,'stroke-width':.75});return group;});
  const canvas=card.classList.contains('rp-story-card')?document.createElement('canvas'):null;
  if(canvas){canvas.className='rp-vesper-baked-art';canvas.setAttribute('aria-hidden','true');card.append(canvas);}
  const shapes={svg,diffuser,clip,rimClip,shell,glare,bevel,distortion,edge,inside,highlight,shards,canvas};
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
   if(s.canvas)void bake(target,s,w,h);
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
