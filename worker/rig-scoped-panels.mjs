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
 if (!response.body || Number(response.headers?.get('Content-Length'))>max) throw new Error('invalid body');
 const reader=response.body.getReader();const pieces=[];let total=0;
 try {
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;
   if(total>max){await reader.cancel();throw new Error('too large');}pieces.push(value);}
 } finally {reader.releaseLock();}
 const bytes=new Uint8Array(total);let offset=0;
 for(const p of pieces){bytes.set(p,offset);offset+=p.length;}
 return bytes;
}

const artwork = Object.freeze({
 wide:{key:'rig-approved/v1/rig-landscape.webp',sha256:'ffdeb6937bd122557853de41673f42127af0f520c53776abddc6e8e4f5bfd07d',size:151342},
 portrait:{key:'rig-approved/v1/rig-portrait.webp',sha256:'11f73faedda767e8a1080524a9a0556cd513da2f7d67458233cbb7f127af8c20',size:225984},
});
const artHeaders = Object.freeze({'Content-Type':'image/webp','Cache-Control':'no-store, private','Vary':'Cookie',
 'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'});
export const approvedArtManifest = artwork;

async function artReady(store) {
 if (typeof store?.head!=='function'||typeof store?.get!=='function') return false;
 try { return (await Promise.all(Object.values(artwork).map(async art => (await store.head(art.key))?.size===art.size))).every(Boolean); }
 catch { return false; }
}
async function readArtwork(store,variant,reply) {
 const art=artwork[variant];
 if (!art||!store?.get) return reply({error:'not_found'},404);
 try {
  const object=await store.get(art.key);
  if (!object?.body||object.size!==art.size) return reply({error:'not_found'},404);
  const bytes=await cappedBytes(object,art.size);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if (digest!==art.sha256) return reply({error:'artwork_unavailable'},502);
  return new Response(bytes,{headers:artHeaders});
 } catch { return reply({error:'artwork_unavailable'},502); }
}

export async function scopedRigRoute(request, env, reply) {
 const url = new URL(request.url), suffix = url.pathname.slice(root.length), [id, kind, variant] = suffix.split('/');
 if (!isScopedRigRoute(url.pathname) || url.search) return reply({error:'not_found'},404);
 const art=env.RIG_APPROVED_SCENE_MEDIA;
 if (kind==='media') return readArtwork(art,variant,reply);
 const unlinked = async () => kind ? reply({error:'not_found'},404) :
  reply({slot:Number(id),status:(await artReady(art))?'illustration':'unlinked'});
 const actor = actorCookie(request);
 if (!actor || !env.RIG_SCOPED_PANELS?.fetch) return unlinked();
 try {
  const response = await env.RIG_SCOPED_PANELS.fetch(new Request(`https://rig-panels.internal/v1/slots/${suffix}`, {
   headers:{Cookie:actor,Accept:'application/json'},redirect:'error',
  }));
  if ([401,403,404].includes(response.status)) return unlinked();
  if (!response.ok||!/^application\/json(?:\s*;|$)/i.test(response.headers.get('Content-Type')||'')) return reply({error:'panel_unavailable'},502);
  const data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await cappedBytes(response,150000)));
  if (kind==='panels') return panel(data,reply);
  if (data?.slot!==Number(id) || data.status!=='linked' || !Array.isArray(data.points) || data.points.length>21 ||
      new Set(data.points).size!==data.points.length || !data.points.every(x=>typeof x==='string'&&point.test(x))) return unlinked();
  return reply({slot:Number(id),status:'linked',points:data.points});
 } catch { return reply({error:'panel_unavailable'},502); }
}
