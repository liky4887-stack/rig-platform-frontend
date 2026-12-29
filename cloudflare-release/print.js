(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),main=document.querySelector('main');
const get=async q=>{const r=await fetch('/api/rig-records/wh?print=1'+q,{credentials:'same-origin',cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.error);return j};
const show=async()=>{main.textContent='جارٍ التحميل…';try{
 const key=decodeURIComponent(location.hash.slice(1));
 if(!key){const {keys}=await get('');main.replaceChildren(...keys.map(([k,t])=>{const a=el('a',{href:'#'+encodeURIComponent(k),textContent:t});a.style.cssText='display:block;padding:10px 0;border-bottom:1px solid #DCE0E5';return a}));if(!keys.length)main.textContent='لا توجد مستندات';return}
 const {doc}=await get('&key='+encodeURIComponent(key)),f=el('div',{id:'form'}),head=el('div');head.style.cssText='display:flex;justify-content:space-between;gap:12px';
 const info=el('div');info.append(el('b',{textContent:'فياض برقن'}),el('h1',{textContent:doc.title}),el('div',{textContent:'رقم: '+doc.no+' | التاريخ: '+doc.date}));
 const qr=qrcode(0,'M');qr.addData(location.href);qr.make();const img=el('img',{src:qr.createDataURL(4,0),alt:'QR'});img.style.cssText='width:110px;height:110px';head.append(info,img);f.append(head);
 for(const [k,v] of doc.meta)if(v)f.append(el('div',{textContent:k+': '+v}));
 const tb=el('table');for(const [i,row] of [doc.columns,...doc.rows].entries()){const tr=el('tr');tr.append(...row.map(c=>el(i?'td':'th',{textContent:c})));tb.append(tr)}f.append(tb);
 const s=el('div',{className:'signs'});s.append(...doc.signs.map(t=>el('div',{textContent:t})));f.append(s);
 const b=el('button',{className:'noprint',textContent:'طباعة / حفظ PDF',onclick:()=>window.print()}),back=el('a',{className:'noprint',href:'#',textContent:' كل المستندات'});b.style.cssText='padding:10px 14px;margin:6px';main.replaceChildren(b,back,f);
}catch(e){main.textContent=e.message||'تعذر التحميل'}};
window.onhashchange=show;show();
})();
