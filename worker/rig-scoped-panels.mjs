// The records/password gate is additional to the individual actor session.
// This Worker does not accept browser-selected roles or ERP credentials.
const root = '/api/rig-records/slots/';
const patterns = /^\/api\/rig-records\/slots\/(?:[1-9]|1[0-2])(?:\/(?:media\/(?:portrait|wide)|panels\/p(?:0[1-9]|1[0-9]|2[01])))?$/;
const point = /^p(?:0[1-9]|1[0-9]|2[01])$/;
export const isScopedRigRoute = path => patterns.test(path);

function actorCookie(request) {
 const parts = (request.headers.get('Cookie') || '').split(';').map(x => x.trim()).filter(x => x.startsWith('__Host-rig_actor='));
 if (parts.length !== 1) return null;
 return /^__Host-rig_actor=[a-zA-Z0-9_-]{32,512}$/.test(parts[0]) ? parts[0] : null;
}
function panel(r, reply) {
 if (!Array.isArray(r?.fields) || r.fields.length > 20) return reply({error:'panel_unavailable'},502);
 if (!r.fields.every(x => x && typeof x.label === 'string' && x.label.trim() && x.label.length <= 80 &&
   typeof x.value === 'string' && x.value.length <= 1500)) return reply({error:'panel_unavailable'},502);
 return reply({fields:r.fields.map(({label,value})=>({label,value})),write:false});
}

async function cappedBytes(response,max) {
 if (!response.body || Number(response.headers.get('Content-Length'))>max) throw new Error('invalid body');
 const reader=response.body.getReader();const pieces=[];let total=0;
 try {
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;
   if(total>max){await reader.cancel();throw new Error('too large');}pieces.push(value);}
 } finally {reader.releaseLock();}
 const bytes=new Uint8Array(total);let offset=0;
 for(const p of pieces){bytes.set(p,offset);offset+=p.length;}
 return bytes;
}

export async function scopedRigRoute(request, env, reply) {
 const url = new URL(request.url), suffix = url.pathname.slice(root.length), [id, kind] = suffix.split('/');
 if (!isScopedRigRoute(url.pathname) || url.search) return reply({error:'not_found'},404);
 const unlinked = () => kind ? reply({error:'not_found'},404) : reply({slot:Number(id),status:'unlinked'});
 const actor = actorCookie(request);
 if (!actor || !env.RIG_SCOPED_PANELS?.fetch) return unlinked();
 try {
  const response = await env.RIG_SCOPED_PANELS.fetch(new Request(`https://rig-panels.internal/v1/slots/${suffix}`, {
   headers:{Cookie:actor,Accept:kind==='media'?'image/webp':'application/json'},redirect:'error',
  }));
  if ([401,403,404].includes(response.status)) return unlinked();
  if (!response.ok) return reply({error:'panel_unavailable'},502);
  if (kind==='media') {
   if (response.headers.get('Content-Type')!=='image/webp') return reply({error:'panel_unavailable'},502);
   const bytes=await cappedBytes(response,6291456);
   if (!bytes.byteLength) return reply({error:'panel_unavailable'},502);
   return new Response(bytes,{headers:{'Content-Type':'image/webp','Cache-Control':'no-store, private','Vary':'Cookie',
    'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'}});
  }
  if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('Content-Type')||'')) return reply({error:'panel_unavailable'},502);
  const data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await cappedBytes(response,150000)));
  if (kind==='panels') return panel(data,reply);
  if (data?.slot!==Number(id) || data.status!=='linked' || !Array.isArray(data.points) || data.points.length>21 ||
      new Set(data.points).size!==data.points.length || !data.points.every(x=>typeof x==='string'&&point.test(x))) return unlinked();
  return reply({slot:Number(id),status:'linked',points:data.points});
 } catch { return reply({error:'panel_unavailable'},502); }
}
