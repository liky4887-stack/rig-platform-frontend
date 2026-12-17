/* One warm theme preference shared by the native login and both pages. */
(() => {
 if(window.RigTheme)return;
 const key='rig-platform-theme';
 const hint=()=>window.matchMedia?.('(prefers-color-scheme: dark)').matches?'dark':'light';
 let theme;try{theme=localStorage.getItem(key);}catch{}
 if(theme!=='light'&&theme!=='dark')theme=hint();
 function apply(){document.documentElement.dataset.rigTheme=theme;}
 apply();
 window.RigTheme={get:()=>theme,toggle(){theme=theme==='dark'?'light':'dark';apply();try{localStorage.setItem(key,theme);}catch{}window.dispatchEvent(new Event('rig-theme-change'));return theme;}};
 window.addEventListener('storage',event=>{if(event.key===key&&(event.newValue==='dark'||event.newValue==='light')){theme=event.newValue;apply();window.dispatchEvent(new Event('rig-theme-change'));}});
})();
