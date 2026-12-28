const api=(o)=>fetch('/api/rig-records/wh',{credentials:'same-origin',cache:'no-store',...o});
const msg=document.getElementById('msg'),list=document.getElementById('list');
api().then(async r=>{const j=await r.json();if(!r.ok||!j.requests){msg.textContent=r.status===401?'انتهت الجلسة':'لا توجد صلاحية';return}msg.textContent=j.requests.length?'':'لا توجد طلبات';
 for(const q of j.requests){const d=document.createElement('p');d.textContent=q.rig+' | '+q.by+' | '+q.reason+' ';
  for(const [t,ok] of [['اعتماد',true],['رفض',false]]){const b=document.createElement('button');b.textContent=t;b.onclick=async()=>{if(!confirm(t+'؟'))return;b.disabled=true;const x=await api({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({transfer:q.name,ok})}),y=await x.json();d.textContent=x.ok?y.ok:y.error};d.append(b,' ')}
  list.append(d)}}).catch(()=>{msg.textContent='تعذر الاتصال'});