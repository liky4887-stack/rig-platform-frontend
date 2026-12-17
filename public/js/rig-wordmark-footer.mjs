const footerCopy={
 ar:{desc:'من الجولة الميدانية إلى ملف الحفّارة. استعرض المعدّات المرتبطة والصيانة والتقارير اليومية بحسب صلاحيات حسابك.',status:'معاينة خاصة',nav:'روابط أسفل الصفحة',preview:'نسخة معاينة للقراءة فقط',columns:[
  ['استكشف',[['الجولة الميدانية','tour'],['ما بعد الجولة','story'],['عرض ملفات الحفّارات','slider']]],
  ['الحفّارات',[['افتح سجلات الحفّارات','records'],['الحساب','account']]],
  ['اللغة',[['English','language']]]
 ]},
 en:{desc:'From the field tour to each rig workspace. View linked equipment, maintenance and daily reports according to your account permissions.',status:'Private preview',nav:'Footer links',preview:'Read-only preview',columns:[
  ['Explore',[['Field tour','tour'],['Beyond the tour','story'],['Rig workspace preview','slider']]],
  ['Rigs',[['Open rig records','records'],['Account','account']]],
  ['Language',[['العربية','language']]]
 ]}
};
const actionURL={tour:'#rig-animated',story:'#rp-platform-story',slider:'#rp-platform-workspaces',records:'#fleet',account:'#fleet',language:'#rp-change-language'};
const svg='http://www.w3.org/2000/svg';
function plus(){const node=document.createElementNS(svg,'svg'),path=document.createElementNS(svg,'path');node.setAttribute('viewBox','0 0 24 24');node.setAttribute('aria-hidden','true');path.setAttribute('d','M5 12h14M12 5v14');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.6');path.setAttribute('stroke-linecap','round');node.append(path);return node;}
export function mountWordmarkFooter(parent,before,act){
 const make=(tag,cls,wrap)=>{const el=document.createElement(tag);el.className=cls;if(wrap)wrap.append(el);return el;};
 const footer=make('footer','rp-wordmark-footer');footer.id='rp-platform-footer';footer.tabIndex=-1;parent.insertBefore(footer,before);
 const body=make('div','rp-wordmark-body',footer),brand=make('div','rp-wordmark-brand',body),name=make('a','rp-wordmark-name',brand);name.textContent='Rig Platform';name.dir='ltr';name.href=actionURL.tour;name.addEventListener('click',e=>act('tour',e));
 const desc=make('p','rp-wordmark-description',brand),status=make('span','rp-wordmark-status',brand);
 const wide=make('nav','rp-wordmark-nav-wide',body),narrow=make('nav','rp-wordmark-nav-narrow',body);
 const bottom=make('div','rp-wordmark-bottom',footer),copyright=make('p','rp-wordmark-copyright',bottom),note=make('p','rp-wordmark-note',bottom);
 copyright.textContent=`© ${new Date().getUTCFullYear()} Rig Platform`;copyright.dir='ltr';
 const word=make('p','rp-wordmark-echo',footer);word.setAttribute('aria-hidden','true');word.dir='ltr';word.textContent='Rig Platform';
 function fillNav(nav,columns,mobile){
  const previous=mobile?[...nav.querySelectorAll('details')].map(d=>d.open):[];nav.replaceChildren();
  for(const [i,[title,links]] of columns.entries()){
   const group=make(mobile?'details':'section','rp-wordmark-column',nav),heading=make(mobile?'summary':'h2','rp-wordmark-heading',group);heading.textContent=title;
   if(mobile){group.open=Boolean(previous[i]);heading.append(plus());}
   const list=make('ul','rp-wordmark-links',group);
   for(const [label,action] of links){const li=make('li','',list),a=make('a','',li);a.href=actionURL[action];a.textContent=label;a.dataset.action=action;a.addEventListener('click',e=>act(action,e));}
  }
 }
 return {element:footer,localize(lang){const x=footerCopy[lang]||footerCopy.ar;footer.dir=lang==='en'?'ltr':'rtl';desc.textContent=x.desc;status.textContent=x.status;note.textContent=x.preview;
  for(const [nav,mobile] of [[wide,false],[narrow,true]]){nav.setAttribute('aria-label',x.nav);fillNav(nav,x.columns,mobile);}
 }};
}
