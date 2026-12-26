// Server-side view rules per employee code. Everything is read-only.
import {actorCookie} from './rig-scoped-panels.mjs';
const SAFETY='p01 p14 p16',BASE='p01';
const VIEW={'001':'p01 p18','002':'p01 p02 p03 p04 p05 p06 p07 p08 p09 p11 p12 p14 p15 p16 p18',
 '003':SAFETY,'004':SAFETY,'005':BASE,'006':BASE,'007':BASE,'008':BASE,'009':'p01 p03 p04 p05',
 '010':BASE,'011':BASE,'012':'p01 p11','013':BASE,'014':BASE,'015':BASE,'016':BASE,'017':BASE};
// Codes limited to their own rig. Fill RIG, e.g. {'004':[3],'009':[7]}. Unassigned sees nothing.
const OWN=['004','007','008','009','010','011','012','017'];
export const RIG={};
const secret=(env,id)=>env['RIG_EMPLOYEE_CODE_'+id];
async function sign(key,text){
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const b=await crypto.subtle.sign('HMAC',k,new TextEncoder().encode(text));
 return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export async function roleCookie(env,code,token,age){
 const id=Object.keys(VIEW).find(i=>secret(env,i)===code);
 if(!id)return null;
 return `__Host-rig_role=${id}.${await sign(code,token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
}
export async function guard(request,env,reply,next){
 const actor=actorCookie(request),m=new URL(request.url).pathname.match(/\/slots\/(\d+)(\/panels\/(p\d\d))?$/);
 if(!secret(env,'001')||!actor||!m)return next();
 const c=(request.headers.get('Cookie')||'').match(/__Host-rig_role=(0\d\d)\.([0-9a-f]{64})/);
 if(!c||!VIEW[c[1]]||!secret(env,c[1])||await sign(secret(env,c[1]),actor.split('=')[1])!==c[2])return reply({error:'relogin'},403);
 const [,id]=c,slot=Number(m[1]),points=OWN.includes(id)&&!(RIG[id]||[]).includes(slot)?[]:VIEW[id].split(' ');
 if(m[3])return points.includes(m[3])?next():reply({error:'not_found'},404);
 const r=await next();
 if(r.status!==200)return r;
 const j=await r.json();
 if(Array.isArray(j.points))j.points=j.points.filter(p=>points.includes(p));
 return reply(j,200);
}
