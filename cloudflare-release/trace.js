(()=>{
const next=window.fetch.bind(window);
const el=(t,p={})=>Object.assign(document.createElement(t),p);
const ask=n=>new Promise(done=>{
 const d=el('dialog'),f=el('div');f.append(el('h3',{textContent:n.message}));
 let batch,boxes=[];
 if(n.batch){batch=el('select');batch.append(...n.batch.map((p,i)=>new Option((i?'ثم ':'FEFO: ')+p.batch+' | '+p.exp+' | '+p.n,p.batch)));batch.style.cssText='width:100%;padding:8px';f.append(batch)}
 for(const s of n.serials||[]){const l=el('label',{textContent:' '+s}),c=el('input',{type:'checkbox',value:s});l.prepend(c);l.style.cssText='display:block;padding:6px';f.append(l);boxes.push(c)}
 const end=v=>{d.close();d.remove();done(v)};
 f.append(el('button',{textContent:'تأكيد',onclick:()=>end({batch:batch?.value,serials:boxes.filter(c=>c.checked).map(c=>c.value)})}),el('button',{textContent:'إلغاء',onclick:()=>end(null)}));
 d.oncancel=()=>done(null);d.append(f);document.body.append(d);d.showModal();
});
window.fetch=async(u,o)=>{
 let r=await next(u,o),extra={};
 while(o?.method==='POST'&&r.status===409&&String(u).startsWith('/api/rig-records/wh')){
  const j=await r.clone().json().catch(()=>({}));if(!String(j.error).startsWith('TRACE:'))break;
  const answer=await ask(JSON.parse(j.error.slice(6)));
  if(!answer)return new Response(JSON.stringify({error:'ألغي الصرف'}),{status:409});
  extra=answer;r=await next(u,{...o,body:JSON.stringify({...JSON.parse(o.body),...extra})});
 }
 return r;
};
})();
