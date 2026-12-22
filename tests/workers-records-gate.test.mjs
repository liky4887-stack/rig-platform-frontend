import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {test} from 'node:test';
import worker,{records} from '../worker/rig-records.mjs';
import {readFileSync} from 'node:fs';
const origin='https://rig.faiad-bergen.workers.dev';
const route='/api/rig-records';
const testPassword=randomBytes(20).toString('hex');
const env={RIG_RECORDS_PASSWORD:testPassword,RIG_RECORDS_SESSION_KEY:randomBytes(32).toString('hex'),RIG_RECORDS_RATE:{limit:async()=>({success:true})}};
const req=(suffix='',headers={},host=origin)=>new Request(host+route+suffix,{headers});
const form=(suffix,data,at=origin)=>new Request(origin+route+suffix,{method:'POST',headers:{Origin:at,'Content-Type':'application/json'},body:JSON.stringify(data)});
const auth=()=>records(form('/session',{password:testPassword}),env);
const cookie=r=>r.headers.get('Set-Cookie').split(';')[0];
test('records and each individual preview require server authorization before returning data',async()=>{
 for(const suffix of ['',...Array.from({length:12},(_,i)=>`/slots/${i+1}`)]){
  const r=await records(req(suffix),env);assert.equal(r.status,401);assert.deepEqual(await r.json(),{error:'sign_in_required'});
  assert.match(r.headers.get('Cache-Control'),/no-store/);
 }
 const login=await auth();assert.equal(login.status,200);assert.equal((await login.json()).slots.length,12);
 const raw=login.headers.get('Set-Cookie');for(const attribute of ['Path=/','HttpOnly','Secure','SameSite=Strict','Max-Age=1800'])assert(raw.includes(attribute));
 const token=raw.split(';')[0], list=await records(req('',{Cookie:token}),env);assert.deepEqual((await list.json()).slots,[1,2,3,4,5,6,7,8,9,10,11,12]);
 const slot=await records(req('/slots/12',{Cookie:token}),env);assert.deepEqual(await slot.json(),{slot:12,status:'unlinked'});
 const end=await records(form('/logout',{}),env);assert.equal(end.status,200);assert.match(end.headers.get('Set-Cookie'),/Max-Age=0/);
});
test('missing settings, incorrect password, an expired session, or another origin never grant access',async()=>{
 assert.equal((await records(req(),{})).status,503);
 const wrong=await records(form('/session',{password:'test-invalid'}),env);assert.equal(wrong.status,401);assert.equal(wrong.headers.get('Set-Cookie'),null);
 assert.equal((await records(form('/session',{password:testPassword},'https://example.invalid'),env)).status,403);
 assert.equal((await records(req('',{},'https://example.invalid'),env)).status,503);
 const token=cookie(await auth());
 const changed={...env,RIG_RECORDS_PASSWORD:randomBytes(20).toString('hex')};
 assert.equal((await records(req('',{Cookie:token}),changed)).status,401);
 const original=Date.now;try{Date.now=()=>original()+31*60*1000;assert.equal((await records(req('',{Cookie:token}),env)).status,401);}finally{Date.now=original;}
 assert.equal((await records(req('/slots/13',{Cookie:token}),env)).status,404);
});
test('login attempt limiting and visitor assets are distinct',async()=>{
 const limited={...env,RIG_RECORDS_RATE:{limit:async()=>({success:false})}};
 assert.equal((await records(form('/session',{password:testPassword}),limited)).status,429);
 const served=await worker.fetch(new Request(origin),{ASSETS:{fetch:r=>new Response(new URL(r.url).pathname)}});assert.equal(await served.text(),'/');
 const code=readFileSync(new URL('../cloudflare-release/assets/rig_platform/js/animated-rigs.mjs',import.meta.url),'utf8');
 assert.match(code,/for\(const n of access\.slots\)/);
 assert.match(code,/if\(!granted\)\{/);
 assert.match(code,/await fetchRecords\(`\/slots\/\$\{n\}`/);
 assert.doesNotMatch(code,/RIG_RECORDS_PASSWORD|RIG_RECORDS_SESSION_KEY/);
});

test('an unavailable login allows password typing without enabling submission',()=>{
 const code=readFileSync(new URL('../cloudflare-release/assets/rig_platform/js/animated-rigs.mjs',import.meta.url),'utf8');
 assert.match(code,/field\.disabled=access\.phase==='checking'/);
 assert.match(code,/submit\.disabled=access\.phase!=='locked'/);
 assert.match(code,/event\.preventDefault\(\);if\(access\.phase!=='locked'\|\|!field\.value\)return;/);
});

test('scoped scenes require both records gate and real actor validation, and each point has its own path',async()=>{
 const calls=[];
 const panels={...env,RIG_SCOPED_PANELS:{fetch:async r=>{
  const p=new URL(r.url).pathname;calls.push(p);
  assert.deepEqual([...r.headers.keys()].sort(),['accept','cookie']);
  assert.equal(r.headers.get('Cookie'),'__Host-rig_actor='+'a'.repeat(40));
  if(p.endsWith('/p02'))return Response.json({}, {status:403});
  if(p.endsWith('/p01'))return Response.json({fields:[{label:'Property',value:'Approved fixture'}],extra:'discarded',write:true});
  return Response.json({slot:1,status:'linked',points:['p01'],private:'discarded'});
 }}};
 const actor='__Host-rig_actor='+'a'.repeat(40);
 const share=cookie(await auth());
 const roles={Cookie:`${actor}; ${share}`,Authorization:'browser-not-authoritative','x-rig-role':'administrator'};
 assert.equal((await records(req('/slots/1',{Cookie:actor}),panels)).status,401);
 assert.deepEqual(await (await records(req('/slots/1',{Cookie:share}),panels)).json(),{slot:1,status:'unlinked'});
 assert.equal(calls.length,0);
 assert.deepEqual(await (await records(req('/slots/1',roles),panels)).json(),{slot:1,status:'linked',points:['p01']});
 assert.deepEqual(await (await records(req('/slots/1/panels/p01',roles),panels)).json(),{fields:[{label:'Property',value:'Approved fixture'}],write:false});
 assert.equal((await records(req('/slots/1/panels/p02',roles),panels)).status,404);
 const media=await records(req('/slots/1/media/portrait',roles),panels);
 assert.equal(media.status,404);
 assert.equal((await records(req('/slots/1/panels/p22',roles),panels)).status,404);
 assert.deepEqual(calls,['/v1/slots/1','/v1/slots/1/panels/p01','/v1/slots/1/panels/p02']);
 for(const path of ['/api/resource/Rig','/api/resource/Rig%20ERP%20Reference','/private/files/rig.webp'])
  assert.equal((await worker.fetch(new Request(origin+path,{headers:roles}),panels)).status,404);
});

test('21 point keys and both approved coordinate maps are distinct and contained on image',async()=>{
 const {points,pointIds,sceneVariants}=await import('../cloudflare-release/assets/rig_platform/js/rig-scoped-scene-map.mjs');
 assert.equal(new Set(points.map(x=>x[0])).size,21);
 assert.equal(new Set(pointIds).size,21);
 for(const model of Object.values(sceneVariants)){
  assert.equal(model.anchors.length,21);const [w,h]=model.size;
  for(const [x,y,lx,ly] of model.anchors)assert(x>=0&&y>=0&&lx>=0&&ly>=0&&x<=w&&lx<=w&&y<=h&&ly<=h);
 }
});

test('approved artwork does not depend on record authorization and rejects replacement bytes',async()=>{
 const {approvedArtManifest}=await import('../worker/rig-scoped-panels.mjs');
 const art={head:async key=>Object.values(approvedArtManifest).find(x=>x.key===key),get:async key=>{
  const {size}=Object.values(approvedArtManifest).find(x=>x.key===key);
  return {size,body:new Response(new Uint8Array(size)).body};
 }};
 const deps={...env,RIG_APPROVED_SCENE_MEDIA:art,RIG_SCOPED_PANELS:{fetch:async()=>{throw new Error('unexpected read');}}};
 for(const suffix of ['/slots/1','/slots/1/media/wide','/slots/1/panels/p01'])assert.equal((await records(req(suffix),deps)).status,401);
 const headers={Cookie:cookie(await auth())};
 assert.deepEqual(await (await records(req('/slots/1',headers),deps)).json(),{slot:1,status:'illustration'});
 assert.equal((await records(req('/slots/1/panels/p01',headers),deps)).status,404);
 assert.equal((await records(req('/slots/1/media/wide',headers),deps)).status,502);
});
