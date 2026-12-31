// Server-side view rules per employee code. Everything is read-only.
import {actorCookie} from './rig-scoped-panels.mjs';
// Every code sees all 12 rigs; panels depend on the specialty.
const range=Array.from({length:21},(_,i)=>'p'+String(i+1).padStart(2,'0')).join(' ');
const SAFETY='p01 p14 p16',MAINT='p01 p07 p08 p09',DRILL='p01 p03 p04 p05',STORE='p01 p11',BASE='p01';
const VIEW={'001':range,'002':'p01 p02 p03 p04 p05 p06 p07 p08 p09 p11 p12 p14 p15 p16 p18',
 '003':SAFETY,'004':SAFETY,'005':MAINT,'006':MAINT,'007':MAINT,'008':MAINT,'009':DRILL,'010':DRILL,
 '011':'p01 p03 p04','012':STORE,'013':STORE,'014':BASE,'015':BASE,'016':BASE,'017':BASE};
const secret=(env,id)=>env['RIG_EMPLOYEE_CODE_'+id];
async function sign(key,text){
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const b=await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(text));
 return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export async function roleCookie(env,code,token,age){
 const id=Object.keys(VIEW).find(i=>secret(env,i)===code);
 if(!id){
  const x=secret(env,'001')?String(env.RIG_BASE_HASHES||'').split(',').map(v=>v.trim()).indexOf(await crewHash(code)):-1;
  // 018 (HR): its own hash secret; the cookie is signed like the base codes and opens HR only
  if(secret(env,'001')&&String(env.RIG_HR_HASHES||'').split(',').map(v=>v.trim()).includes(await crewHash(code)))return '__Host-rig_role=018.'+await sign(secret(env,'001'),'018:'+token)+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
  if(x===0||x===1){const u='x'+'me'[x];return '__Host-rig_role='+u+'.'+await sign(secret(env,'001'),u+':'+token)+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;}
  if(!secret(env,'001')||!String(env.RIG_CREW_HASHES||'').split(',').includes(await crewHash(code)))return null;
  const n=String(env.RIG_STORE_HASHES||'').split(',').indexOf(await crewHash(code))+1;
  if(n){const s='s'+String(n).padStart(2,'0');return `__Host-rig_role=${s}.${await sign(secret(env,'001'),s+':'+token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;}
  const h=String(env.RIG_HES_HASHES||'').split(',').indexOf(await crewHash(code));
  if(h>=0){const u='b'+String(h+1).padStart(2,'0')+'h';return `__Host-rig_role=${u}.${await sign(secret(env,'001'),u+':'+token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;}
  const r=String(env.RIG_DRL_HASHES||'').split(',').indexOf(await crewHash(code));
  if(r>=0){const u='b'+String(r+1).padStart(2,'0')+'d';return `__Host-rig_role=${u}.${await sign(secret(env,'001'),u+':'+token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;}
  const k=String(env.RIG_SUB_HASHES||'').split(',').indexOf(await crewHash(code));
  if(k>=0){const u='b'+String(Math.floor(k/5)+1).padStart(2,'0')+'mectn'[k%5];return `__Host-rig_role=${u}.${await sign(secret(env,'001'),u+':'+token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;}
  return `__Host-rig_role=crew.${await sign(secret(env,'001'),'crew:'+token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
 }
 return `__Host-rig_role=${id}.${await sign(code,token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
}
export async function guard(request,env,reply,next){
 const actor=actorCookie(request),m=new URL(request.url).pathname.match(/\/slots\/(\d+)(\/panels\/(p\d\d))?$/);
 if(!secret(env,'001')||!actor||!m)return next();
 const c=(request.headers.get('Cookie')||'').match(/__Host-rig_role=(0\d\d|crew|s\d\d|b\d\d[mectnhd]|x[me])\.([0-9a-f]{64})/);
 // 018 has no rig data: 403 on every rig route (the home page then forwards to /desk, which forwards to /hr)
 if(c&&c[1]==='018')return reply({error:await sign(secret(env,'001'),'018:'+actor.split('=')[1])===c[2]?'not_allowed':'relogin'},403);
 if(c&&c[1][0]==='x')return await sign(secret(env,'001'),c[1]+':'+actor.split('=')[1])===c[2]?reply({error:'not_found'},404):reply({error:'relogin'},403);
 if(c&&(c[1]==='crew'||c[1][0]==='s'||c[1][0]==='b'))return await sign(secret(env,'001'),c[1]+':'+actor.split('=')[1])===c[2]?next():reply({error:'relogin'},403);
 if(!c||!VIEW[c[1]]||!secret(env,c[1])||await sign(secret(env,c[1]),actor.split('=')[1])!==c[2])return reply({error:'relogin'},403);
 const [,id]=c,points=VIEW[id].split(' ');
 if(m[3])return points.includes(m[3])?next():reply({error:'not_found'},404);
 const r=await next();
 if(r.status!==200)return r;
 const j=await r.json();
 if(Array.isArray(j.points))j.points=j.points.filter(p=>points.includes(p));
 return reply(j,200);
}

async function crewHash(code){
 const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
 return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,32);
}
