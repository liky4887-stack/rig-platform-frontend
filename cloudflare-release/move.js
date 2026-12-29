(async()=>{
const el=(t,p={})=>Object.assign(document.createElement(t),p),sub=location.pathname.startsWith('/sub'),url='/api/rig-records/wh?'+(sub?'sub':'r2r')+'=1',main=document.querySelector('main');
const res=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!res.ok){main.textContent='لا توجد صلاحية أو انتهت الجلسة';return}
const d=await res.json(),out=el('p');main.append(out);
const card=text=>{const a=el('article');a.style.cssText='border:1px solid #DCE0E5;border-radius:8px;padding:8px;margin:8px 0';a.append(el('div',{textContent:text}));main.append(a);return a};
const input=(box,label,type)=>{const l=el('label',{textContent:label}),i=el('input',{type:type||'text'});l.style.display='block';i.style.cssText='display:block;width:100%;padding:8px';l.append(i);box.append(l);return i};
const select=(box,pairs)=>{const s=el('select');s.append(...pairs.map(([v,t])=>new Option(t,v)));s.style.cssText='display:block;width:100%;padding:8px;margin:4px 0';box.append(s);return s};
const button=(box,text,body)=>{const b=el('button',{textContent:text,onclick:async()=>{if(!confirm(text+'؟'))return;b.disabled=true;out.textContent='جارٍ الحفظ…';window.scrollTo(0,0);
 try{const x=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body())}),j=await x.json();out.textContent=x.ok?j.ok:j.error;if(x.ok)setTimeout(()=>location.reload(),1500);else if(x.status===409)b.disabled=false}
 catch{out.textContent='انقطع الاتصال. حدث الصفحة وراجع السجل';b.disabled=false}}});b.style.cssText='padding:9px 12px;margin:4px';box.append(b)};
if(sub){
 if(!d.rows.length)card('لا توجد شحنات واردة لتخصصك ('+d.who+')');
 for(const t of d.rows){const a=card('شحنة '+t.name+' | المستلم: '+d.who),lines=t.lines.map(l=>{a.append(el('div',{textContent:l.label+' | المشحون '+l.sent}));const g=input(a,'سليم','number'),x=input(a,'مكسور / تالف','number');g.value=l.sent;x.value=0;return {line:l.line,g,x}});
  const absent=input(a,'سبب غياب أمين المخزن'),why=input(a,'سبب النقص أو التلف');
  button(a,'تأكيد الاستلام',()=>({transfer:t.name,absent:absent.value,reason:why.value,lines:lines.map(l=>({line:l.line,good:l.g.value,damaged:l.x.value}))}))}
 return}
const role=d.role,wh=role==='013',store=role[0]==='s',AR={suggested:'توصية بانتظار 013',open:'بانتظار التسليم لـ 014',sent:'خرج للنقل',cancelled:'ملغى'};
if(!store){const f=card(wh?'أمر تحويل جديد':'توصية تحويل'),s=select(f,d.stock.map(i=>[i.item,i.label])),info=el('div');f.append(info);
 const show=()=>{const i=d.stock.find(i=>i.item===s.value);info.textContent='الأرصدة: '+(i&&i.rigs.map(x=>x.join(' = ')).join('، ')||'لا يوجد')};s.onchange=show;show();
 const rigs=Array.from({length:12},(_,n)=>'R'+String(n+1).padStart(2,'0')).map(x=>[x,x]);f.append('من');const from=select(f,rigs);f.append('إلى');const to=select(f,rigs),qty=input(f,'الكمية','number'),note=input(f,'السبب');
 button(f,wh?'إصدار الأمر':'رفع التوصية',()=>({action:'r2r-new',item:s.value,from:from.value,to:to.value,qty:qty.value,note:note.value}))}
if(store&&!d.rows.length)card('لا توجد أوامر تسليم');
for(const r of d.rows){const a=card(r.code+' | '+r.label+' × '+r.qty+' | '+(store?'جهزها وسلمها لـ 014 (إلى '+r.to+')':r.from+' ← '+r.to+' | '+AR[r.status]+' | '+r.note));
 if(store)button(a,'سلمت إلى 014',()=>({action:'handover',code:r.code,item:r.item}));
 if(wh&&r.status==='suggested')button(a,'اعتماد التوصية',()=>({action:'r2r-confirm',code:r.code}));
 if(wh&&['suggested','open'].includes(r.status)){const n=input(a,'سبب الإلغاء');button(a,'إلغاء',()=>({action:'r2r-cancel',code:r.code,note:n.value}))}}
})();
