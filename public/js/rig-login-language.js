// Toggle only the language of the native preview sign-in. It does not handle credentials.
(() => {
 const card=document.querySelector('body.rig-glass-login[data-path=login] .for-login .page-card-head');
 if(!card)return;
 const english=document.documentElement.lang==='en';
 const submit=card.closest('.for-login')?.querySelector('button[type=submit]');
 if(submit)submit.textContent=english?'Sign in':'تسجيل الدخول';
 const logo=card.querySelector('.app-logo');
 if(logo){
  const brand=document.createElement('div');brand.className='rp-login-brand';
  const wordmark=document.createElement('span');wordmark.textContent=english?'Faiad Bergin':'فياض برقن';
  logo.alt='';brand.append(logo,wordmark);card.prepend(brand);
 }
 const url=new URL(window.location.href);url.searchParams.set('_lang',english?'ar':'en');
 const link=document.createElement('a');link.className='rp-login-language';
 link.href=url.pathname+url.search;link.lang=english?'ar':'en';link.textContent=english?'العربية':'English';
 card.append(link);
 const theme=document.createElement('button');theme.type='button';theme.className='rp-login-theme rp-theme-toggle';
 function setTheme(){const dark=window.RigTheme?.get()==='dark';theme.textContent=english?(dark?'Light mode':'Dark mode'):(dark?'الوضع الفاتح':'الوضع الداكن');theme.setAttribute('aria-pressed',String(dark));}
 theme.addEventListener('click',()=>window.RigTheme?.toggle());window.addEventListener('rig-theme-change',setTheme);setTheme();card.append(theme);
})();
