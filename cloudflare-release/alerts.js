(()=>{
const main=document.querySelector('main')||document.body,box=document.createElement('details');box.hidden=true;box.style.cssText='border:2px solid #26384B;border-radius:8px;padding:8px;margin:6px 0';main.prepend(box);
const load=async()=>{try{const r=await fetch('/api/rig-records/wh?alerts=1',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;const {alerts}=await r.json();
 const s=document.createElement('summary');s.textContent='🔔 التنبيهات: '+alerts.length;box.replaceChildren(s,...alerts.map(t=>Object.assign(document.createElement('div'),{textContent:t})));box.hidden=!alerts.length}catch{}};
load();setInterval(()=>{if(!document.hidden)load()},180000);
})();
