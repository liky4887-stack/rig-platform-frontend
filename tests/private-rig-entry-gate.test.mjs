import {test} from 'node:test';
import assert from 'node:assert/strict';
import {records} from '../worker/rig-records.mjs';
const origin='https://rig.faiad-bergen.workers.dev';
const root=origin+'/api/rig-records';
const send=(value,env)=>records(new Request(root+'/session',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({password:value})}),env);
test('personal gate stays off by default and relays only when explicitly enabled',async()=>{
 const code='SyntheticFixtureCode1234';let calls=0;const environment={RIG_RECORDS_RATE:{limit:async()=>({success:true})},RIG_SCOPED_PANELS:{fetch:async()=>{calls++;return Response.json({opaqueSession:'a'.repeat(43),private:'not sent'});}}};
 assert.equal((await send(code,environment)).status,503);assert.equal(calls,0);
 assert.equal((await send(code,{...environment,RIG_APP_CODE_GATE:'1',RIG_SCOPED_PANELS:undefined})).status,503);assert.equal(calls,0);
 const response=await send(code,{...environment,RIG_APP_CODE_GATE:'1'});assert.equal(response.status,200,await response.clone().text());
 assert.deepEqual(await response.json(),{refresh:true});assert.match(response.headers.get('Set-Cookie'),/HttpOnly; Secure; SameSite=Strict/);assert.equal(calls,1);
});
test('private records do not follow redirects to an external site',async()=>{
 const r=await send('SyntheticFixtureCode1234',{RIG_APP_CODE_GATE:'1',RIG_RECORDS_RATE:{limit:async()=>({success:true})},RIG_SCOPED_PANELS:{fetch:async q=>{assert.equal(q.redirect,'manual');return Response.redirect('https://fixtures.invalid/unsafe',302);}}});
 assert.equal(r.status,503);
});
