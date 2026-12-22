import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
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
 const login=await auth();assert.equal(login.status,200);assert.deepEqual((await login.json()).slots,[]);
 const raw=login.headers.get('Set-Cookie');for(const attribute of ['Path=/','HttpOnly','Secure','SameSite=Strict','Max-Age=1800'])assert(raw.includes(attribute));
 const token=raw.split(';')[0], list=await records(req('',{Cookie:token}),env);assert.deepEqual((await list.json()).slots,[]);
 const slot=await records(req('/slots/12',{Cookie:token}),env);assert.equal(slot.status,404);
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
  if(p==='/v1/slots')return Response.json({slots:[1]});
  if(p.endsWith('/media/portrait'))return Response.json({}, {status:404});
  if(p.endsWith('/p02'))return Response.json({}, {status:403});
  if(p.endsWith('/p01'))return Response.json({fields:[{label:'Property',value:'Approved fixture'}],extra:'discarded',write:true});
  return Response.json({slot:1,status:'linked',points:['p01'],hasArt:false,private:'discarded'});
 }}};
 const actor='__Host-rig_actor='+'a'.repeat(40);
 const share=cookie(await auth());
 const roles={Cookie:`${actor}; ${share}`,Authorization:'browser-not-authoritative','x-rig-role':'administrator'};
 assert.equal((await records(req('/slots/1',{Cookie:actor}),panels)).status,401);
 assert.equal((await records(req('/slots/1',{Cookie:share}),panels)).status,404);
 assert.equal(calls.length,0);
 assert.deepEqual((await (await records(req('',roles),panels)).json()).slots,[1]);
 assert.deepEqual(await (await records(req('/slots/1',roles),panels)).json(),{slot:1,status:'linked',points:['p01'],hasArt:false});
 assert.deepEqual(await (await records(req('/slots/1/panels/p01',roles),panels)).json(),{fields:[{label:'Property',value:'Approved fixture'}],write:false});
 assert.equal((await records(req('/slots/1/panels/p02',roles),panels)).status,404);
 const media=await records(req('/slots/1/media/portrait',roles),panels);
 assert.equal(media.status,404);
 assert.equal((await records(req('/slots/1/panels/p22',roles),panels)).status,404);
 assert.deepEqual(calls,['/v1/slots','/v1/slots/1','/v1/slots/1/panels/p01','/v1/slots/1/panels/p02','/v1/slots/1/media/portrait']);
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

test('same records password yields distinct individual windows and images; replacement bytes fail closed',async()=>{
 const actor=(symbol)=>'__Host-rig_actor='+symbol.repeat(40);
 const images=Object.fromEntries(['a','b'].map(x=>[x,Buffer.from(`art fixture ${x}`)]));
 const configs=Object.fromEntries(['a','b'].map(x=>[x,{key:`rig-private/fixture-${x}/wide.webp`,size:images[x].length,sha256:createHash('sha256').update(images[x]).digest('hex')} ]));
 let corrupt=false;const gets=[];
 const deps={...env,RIG_APPROVED_SCENE_MEDIA:{async get(key){gets.push(key);const x=['a','b'].find(x=>configs[x].key===key);const bytes=corrupt?Buffer.alloc(images[x].length):images[x];return {size:bytes.length,body:new Response(bytes).body};}},
 RIG_SCOPED_PANELS:{fetch:async r=>{
  const x=['a','b'].find(x=>r.headers.get('Cookie')===actor(x));const p=new URL(r.url).pathname;
  const slot=x==='a'?1:2;if(!x)return Response.json({}, {status:401});
  if(p==='/v1/slots')return Response.json({slots:[slot]});
  if(p===`/v1/slots/${slot}/media/wide`)return Response.json({asset:configs[x]});
  return Response.json({}, {status:404});
 }}};
 const share=cookie(await auth()), headers=x=>({Cookie:`${share}; ${actor(x)}`});
 assert.equal((await records(req('/slots/1/media/wide'),deps)).status,401);
 assert.equal((await records(req('/slots/1/media/wide',{Cookie:share}),deps)).status,404);
 assert.equal((await records(req('/slots/2/media/wide',headers('a')),deps)).status,404);
 assert.equal(gets.length,0);
 assert.deepEqual((await (await records(req('',headers('a')),deps)).json()).slots,[1]);
 assert.deepEqual((await (await records(req('',headers('b')),deps)).json()).slots,[2]);
 for(const [x,slot] of [['a',1],['b',2]]){
  const res=await records(req(`/slots/${slot}/media/wide`,headers(x)),deps);
  assert.equal(await res.text(),`art fixture ${x}`);assert.match(res.headers.get('Cache-Control'),/no-store/);
 }
 corrupt=true;assert.equal((await records(req('/slots/1/media/wide',headers('a')),deps)).status,502);
});

test('optional app code flow creates only the matching opaque actor cookie and never falls back to the shared records password',async()=>{
 const token='e'.repeat(43),code='FixtureAlphaCode12345678';const calls=[];let live=false,canRevoke=false;
 const deps={...env,RIG_APP_CODE_GATE:'1',RIG_SCOPED_PANELS:{fetch:async r=>{
  const p=new URL(r.url).pathname;calls.push(p);
  if(p==='/v1/session/code'){
   assert.deepEqual(await r.json(),{code});assert.equal(r.headers.get('Cookie'),null);
   live=true;return Response.json({opaqueSession:token,private_metadata:'not forwarded'},{headers:{'X-Dummy':'not forwarded'}});
  }
  if(r.headers.get('Cookie')!==`__Host-rig_actor=${token}`||!live)return Response.json({}, {status:401});
  if(p==='/v1/session/logout'){
   if(!canRevoke)return Response.json({}, {status:503});
   live=false;return Response.json({ok:true});
  }
  if(p==='/v1/slots')return Response.json({slots:[3],expiresAt:Math.floor(Date.now()/1000)+800});
  return Response.json({}, {status:404});
 }}};
 const stage=await records(req(''),deps);assert.equal(stage.status,401);assert.equal(stage.headers.get('X-Rig-Records-Mode'),'personal_code');
 const old=cookie(await auth());assert.equal((await records(req('',{Cookie:old}),deps)).status,401);
 const wrong=await records(form('/session',{password:'wrong'}),deps);
 assert.equal(wrong.status,401);assert.equal(calls.length,0);
 const login=await records(form('/session',{password:code}),deps);
 assert.equal(login.status,200);assert.deepEqual(await login.json(),{refresh:true});assert.equal(login.headers.get('X-Dummy'),null);
 const set=login.headers.get('Set-Cookie');assert.match(set,/^__Host-rig_actor=e{43}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=900$/);
 const personal={Cookie:set.split(';')[0]};assert.deepEqual((await (await records(req('',personal),deps)).json()).slots,[3]);
 assert.equal((await records(req('/slots/2/media/wide',personal),deps)).status,404);
 const logout=()=>records(new Request(origin+route+'/logout',{method:'POST',headers:{Origin:origin,...personal}}),deps);
 const notConfirmed=await logout();assert.equal(notConfirmed.status,503);assert.equal(notConfirmed.headers.get('Set-Cookie'),null);
 canRevoke=true;assert.equal((await logout()).status,200);assert.equal((await records(req('',personal),deps)).status,401);
});
