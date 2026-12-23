import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const preview=readFileSync(new URL('../cloudflare-preview/animated-rigs.mjs',import.meta.url),'utf8');
const deployed=readFileSync(new URL('../cloudflare-release/assets/rig_platform/js/animated-rigs.mjs',import.meta.url),'utf8');
const flow=deployed.slice(deployed.indexOf('function accept(reply)'),deployed.indexOf('async function endSession()'));
const scope={status:200,data:{slots:[1,2,3],expiresAt:Math.floor(Date.now()/1000)+900}};
const refresh={status:200,data:{refresh:true}};
const rejection={status:401,data:{error:'incorrect_password'}};
const code='CodeFixtureForTestsOnly1';

function setup(responses){
 const calls=[],states=[],operation=new AbortController(),overlay={open:true};
 const runtime={overlay,pendingAccess:operation,begin:()=>operation,expiryTimer:0,clearAccess(){},clearTimeout(){},setTimeout(){},
  state(phase,message='',slots=[]){states.push([phase,message,Array.from(slots)]);},
  async fetchRecords(path,data,signal){
   calls.push([path,data?.password,signal]);
   const response=responses.shift();assert(response,'unexpected duplicate records request');
   return typeof response==='function'?response():response;
  }};
 const request=runInNewContext(flow+';requestRecords',runtime);
 return {calls,states,request,operation,overlay};
}

test('public client variants follow the same sign-in flow',()=>{
 assert(preview.includes(flow));
});

test('a successful personal-code response reloads the authenticated roster without another code or a false error',async()=>{
 const x=setup([refresh,scope]);await x.request(code);
 assert.deepEqual(x.calls,[['/session',code,x.operation.signal],['',undefined,x.operation.signal]]);
 assert.deepEqual(x.states,[['checking','checking',[]],['unlocked','',[1,2,3]]]);
});

test('a denied code never causes a roster reload and retains incorrect-code feedback',async()=>{
 const x=setup([rejection]);await x.request(code);
 assert.equal(x.calls.length,1);assert.deepEqual(x.states.at(-1),['locked','incorrect',[]]);
});

test('an unverified or canceled follow-up cannot unlock slots',async()=>{
 const denied=setup([refresh,{status:401,data:{error:'sign_in_required'}}]);await denied.request(code);
 assert.equal(denied.calls.length,2);assert(!denied.states.some(([phase])=>phase==='unlocked'));
 const stopped=setup([refresh,()=>{stopped.overlay.open=false;return scope;}]);await stopped.request(code);
 assert.deepEqual(stopped.states,[['checking','checking',[]]]);
});
