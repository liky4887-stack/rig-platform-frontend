const ui=document.querySelector('[data-guest-entry]');
const dialog=ui.querySelector('dialog'),door=ui.querySelector('[data-open]'),close=dialog.querySelector('[data-close]');
const form=dialog.querySelector('form'),error=form.querySelector('[data-error]'),submit=form.querySelector('[type=submit]');
const switcher=ui.querySelector('[data-language]');
const lang={ar:{eyebrow:'الموقع الخاص',heading:'ساحة الحفارات',intro:'المس الكرفان لتسجيل الدخول.',caravan:'الكرفان · دخول',office:'مكتب الموقع',signin:'تسجيل الدخول',use:'استخدم حساب Rig Platform الحالي.',username:'البريد الإلكتروني أو اسم المستخدم',password:'كلمة السر',submit:'دخول إلى النظام',close:'إغلاق',pending:'جاري تسجيل الدخول…',bad:'لم يتم تسجيل الدخول. تأكد من بيانات الحساب وحاول مرة ثانية.',required:'الحساب يحتاج خطوة تحقق من صفحة الدخول الأصلية.',network:'تعذر الاتصال بالنظام. حاول مرة ثانية.'},en:{eyebrow:'Private site',heading:'The rig yard',intro:'Tap the caravan to sign in.',caravan:'Caravan · Sign in',office:'Site office',signin:'Sign in',use:'Use your existing Rig Platform account.',username:'Email or username',password:'Password',submit:'Open rig records',close:'Close',pending:'Signing in…',bad:'Sign-in failed. Check your account details and try again.',required:'This account needs verification on the native sign-in page.',network:'Could not reach the system. Try again.'}};
let current=new URLSearchParams(location.search).get('_lang')==='en'?'en':'ar',status='',busy=false;
function paint(){
 document.documentElement.lang=current;document.documentElement.dir=current==='ar'?'rtl':'ltr';
 ui.querySelectorAll('[data-copy]').forEach(el=>el.textContent=lang[current][el.dataset.copy]);
 switcher.textContent=current==='ar'?'English':'العربية';switcher.lang=current==='ar'?'en':'ar';close.setAttribute('aria-label',lang[current].close);
 error.hidden=!status;error.textContent=status?lang[current][status]:'';if(busy)submit.textContent=lang[current].pending;
}
function dismiss(){dialog.close();}
function result(key){status=key;paint();}
const scene=ui.querySelector('[data-real-doorway]');
if(scene){
 const align=()=>{
  if(!scene.complete||!scene.naturalWidth)return;
  const {width,height}=scene.getBoundingClientRect();if(!width||!height)return;
  const scale=Math.max(width/1280,height/720);
  ui.style.setProperty('--door-x',`${Math.round(1280*.118*scale)}px`);
  ui.style.setProperty('--door-y',`${Math.round((height-720*scale)/2+720*.594*scale)}px`);
 };
 scene.addEventListener('load',align);scene.addEventListener('error',()=>{scene.hidden=true;ui.style.removeProperty('--door-x');ui.style.removeProperty('--door-y');});
 new ResizeObserver(align).observe(ui);align();
}
paint();switcher.addEventListener('click',()=>{current=current==='ar'?'en':'ar';paint()});
door.addEventListener('click',()=>{result('');dialog.showModal();form.elements.usr.focus();});
close.addEventListener('click',dismiss);
dialog.addEventListener('close',()=>{form.elements.pwd.value='';door.focus()});
form.addEventListener('submit',async event=>{
 event.preventDefault();if(busy)return;
 busy=true;submit.disabled=true;result('');
 const params=new URLSearchParams(new FormData(form));form.elements.pwd.value='';
 try{
  const response=await fetch('/api/method/login',{method:'POST',body:params,credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json'}});
  const payload=await response.json().catch(()=>null);
  if(payload?.verification||payload?.tmp_id||payload?.message==='Password Reset'){result('required');return;}
  if(!response.ok||!payload){result('bad');return;}
  const session=await fetch('/api/method/frappe.auth.get_logged_user',{credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json'}});
  const user=session.ok?(await session.json()).message:null;
  if(typeof user!=='string'||!user||user==='Guest'){result('bad');return;}
  location.assign('/rig-platform-animated?quality=source&entry=records');
 }catch{result('network');}finally{busy=false;submit.disabled=false;paint();}
});
