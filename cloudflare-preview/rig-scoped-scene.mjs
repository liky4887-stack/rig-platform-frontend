import {pointIds,points,sceneVariants} from './rig-scoped-scene-map.mjs';

const copy = {
 ar:{close:'إغلاق',back:'كل الحفارات',loading:'جاري التحميل…',denied:'هذا القسم غير متاح لهذا الحساب.',empty:'لا توجد بيانات متاحة لهذا القسم.',image:'تعذّر تحميل المشهد المعتمد.',read:'عرض فقط',art:'المشهد التوضيحي المعتمد',noArt:'لا توجد صورة معتمدة لنافذة هذا الحساب.'},
 en:{close:'Close',back:'All rigs',loading:'Loading…',denied:'This panel is unavailable to this account.',empty:'There are no available records for this panel.',image:'Could not load the approved rig scene.',read:'Read only',art:'Approved illustration',noArt:'No image is assigned to this workspace.'},
};
const add = (parent, tag, className, text) => {
 const node=document.createElement(tag);if(className)node.className=className;if(text)node.textContent=text;parent.append(node);return node;
};
const button = (parent, className, text) => {const b=add(parent,'button',className,text);b.type='button';return b;};
const svgNS='http://www.w3.org/2000/svg';

export function mountScopedScene(parent,{slot,allowed,name,language,loadPanel,onClose,hasArt=false}) {
 const ar=language==='ar', words=copy[ar?'ar':'en'], scope=new Set(allowed);
 const path=`/api/rig-records/slots/${slot}`;
 const scene=add(parent,'dialog','rp-secure-scene');scene.setAttribute('aria-label',name);
 const toolbar=add(scene,'header','rp-secure-scene-toolbar');add(toolbar,'b','',name);if(hasArt)add(toolbar,'small','rp-secure-scene-art-note',words.art);
 const back=button(toolbar,'rp-pill',words.back);back.onclick=()=>scene.close();
 const stage=add(scene,'div','rp-secure-scene-stage');
 const status=add(scene,'p','rp-secure-scene-status',words.loading);status.setAttribute('role','status');
 const frame=add(stage,'div','rp-secure-scene-frame');frame.hidden=true;
 const photo=add(frame,'img','');photo.alt=name;photo.draggable=false;
 const guides=document.createElementNS(svgNS,'svg');guides.setAttribute('aria-hidden','true');frame.append(guides);
 const controls=add(frame,'div','rp-secure-scene-points');
 let panel, panelOperation, variant, disposed=false, imageOperation=0;
 const mediaQuery=window.matchMedia('(max-width:700px) and (orientation:portrait)');
 function showPanel(index, trigger) {
  if (panel?.open) return;
  const [type,arabic,english]=points[index], id=pointIds[index];
  const title=ar?arabic:english;
  const currentPanel=add(scene,'dialog','rp-secure-panel');panel=currentPanel;currentPanel.setAttribute('aria-label',title);
  const glass=add(panel,'section','rp-vesper-surface rp-secure-panel-surface');
  const bar=add(glass,'header','rp-secure-panel-heading');add(bar,'div','rp-secure-panel-kicker',type);
  const close=button(bar,'rp-pill',words.close);close.onclick=()=>currentPanel.close();
  add(glass,'h2','',title);
  const text=add(glass,'p','rp-secure-panel-state',words.loading);text.setAttribute('role','status');
  const controller=new AbortController(); panelOperation=controller;
  currentPanel.addEventListener('close',()=>{
   controller.abort();currentPanel.remove();
   if(panel===currentPanel){panel=null;if(trigger.isConnected)trigger.focus();}
  },{once:true});
  currentPanel.showModal();close.focus();
  void loadPanel(`/slots/${slot}/panels/${id}`,undefined,controller.signal).then(({status,data})=>{
   if(controller.signal.aborted||panelOperation!==controller||!currentPanel.open)return;
   if(status!==200||!Array.isArray(data?.fields)){text.textContent=words.denied;return;}
   text.textContent=data.fields.length?words.read:words.empty;
   if(data.fields.length) {
    const facts=add(glass,'dl','rp-secure-panel-fields');
    for(const field of data.fields) {add(facts,'dt','',field.label);add(facts,'dd','',field.value);}
   }
  }).catch(()=>{if(!controller.signal.aborted&&panelOperation===controller)text.textContent=words.denied;});
 }
 function draw() {
  if(disposed)return;
  const key=mediaQuery.matches?'portrait':'wide';if(key===variant)return;variant=key;
  const nextImage=++imageOperation, model=sceneVariants[key], [w,h]=model.size;
  frame.hidden=true;frame.dataset.variant=key;status.hidden=false;status.textContent=words.loading;
  frame.style.setProperty('--rig-scene-ratio',String(w/h));frame.style.setProperty('--rig-scene-inverse',String(h/w));
  guides.replaceChildren();controls.replaceChildren();guides.setAttribute('viewBox',`0 0 ${w} ${h}`);guides.setAttribute('preserveAspectRatio','none');
  const coord=(n,size)=>(n/size*100).toFixed(4)+'%';
  model.anchors.forEach(([x,y,lx,ly],i)=>{
   if(!scope.has(pointIds[i]))return;
   const line=document.createElementNS(svgNS,'line');for(const [a,v] of Object.entries({x1:x,y1:y,x2:lx,y2:ly}))line.setAttribute(a,v);line.dataset.zone=points[i][3];guides.append(line);
   const label=points[i][ar?1:2];
   const anchor=button(controls,'rp-secure-scene-anchor','');anchor.setAttribute('aria-label',label);anchor.setAttribute('aria-haspopup','dialog');
   anchor.dataset.point=pointIds[i];anchor.dataset.zone=points[i][3];anchor.style.left=coord(x,w);anchor.style.top=coord(y,h);anchor.onclick=()=>showPanel(i,anchor);
   const tag=button(controls,'rp-secure-scene-tag',label);tag.dir='auto';tag.tabIndex=-1;tag.setAttribute('aria-hidden','true');tag.style.left=coord(lx,w);tag.style.top=coord(ly,h);tag.onclick=()=>showPanel(i,anchor);
  });
  photo.onload=()=>{if(nextImage===imageOperation&&!disposed){
   if(photo.naturalWidth!==w||photo.naturalHeight!==h){status.textContent=words.image;return;}
   status.hidden=true;frame.hidden=false;
  }};
  photo.onerror=()=>{if(nextImage===imageOperation&&!disposed)status.textContent=words.image;};
  photo.src=`${path}/media/${key}`;
 }
 if(hasArt){mediaQuery.addEventListener('change',draw);draw();}
 else {
  status.textContent=words.noArt;
  const list=add(stage,'div','rp-secure-scene-without-art');
  pointIds.forEach((id,i)=>{if(!scope.has(id))return;const b=button(list,'rp-pill',points[i][ar?1:2]);b.onclick=()=>showPanel(i,b);});
 }
 function close(){
  if(disposed)return;disposed=true;mediaQuery.removeEventListener('change',draw);panelOperation?.abort();
  photo.removeAttribute('src');if(scene.open)scene.close();scene.remove();onClose?.();
 }
 scene.addEventListener('close',close,{once:true});scene.showModal();back.focus();
 return close;
}
