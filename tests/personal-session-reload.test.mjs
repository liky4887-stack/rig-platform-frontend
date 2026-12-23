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

const slotFlow=deployed.slice(deployed.indexOf('async function showSlot('),deployed.indexOf('function render(){',deployed.indexOf('async function showSlot(')));
const exactSlot={status:200,data:{slot:12,status:'linked',points:['p01']}};
const exactRecord={status:200,data:{write:false,fields:[{label:'rig name',value:'Rig 12'},{label:'current status',value:'Unspecified'}]}};

async function clickSlot(responses,{personal=true,lang='en'}={}){
 const calls=[],details=[],operation=new AbortController(),overlay={open:true},card={isConnected:true};
 let cleared=false;
 const runtime={begin:()=>operation,pendingAccess:operation,access:{personal},lang,overlay,
  clearAccess(){cleared=true;},openSlotDetail(name,workspace,button,message,fields=[]){details.push({name,message,fields});},
  async fetchRecords(path,data,signal){calls.push(path);assert.equal(data,undefined);assert.equal(signal,operation.signal);return responses.shift();}};
 await runInNewContext(slotFlow+';showSlot',runtime)(12,'Rig 12',{},card);
 return {calls,details,cleared,disabled:card.disabled};
}

test('authorized personal card loads the exact live identity panel read-only',async()=>{
 assert(preview.includes(slotFlow));
 const x=await clickSlot([exactSlot,exactRecord]);
 assert.deepEqual(x.calls,['/slots/12','/slots/12/panels/p01']);assert.equal(x.details[0].message,'Rig identity · Read only');
 assert.deepEqual(x.details[0].fields,exactRecord.data.fields);assert.equal(x.disabled,false);
});

test('a denied, unlinked, out-of-scope or write-enabled response cannot display any record',async()=>{
 for(const input of [
  [{status:200,data:{slot:11,status:'linked',points:['p01']}},exactRecord],
  [{status:200,data:{slot:12,status:'linked',points:['p02']}},exactRecord],
  [{status:200,data:{slot:12,status:'pending_real'}},exactRecord],
  [exactSlot,{status:404,data:{}}], [exactSlot,{...exactRecord,data:{...exactRecord.data,write:true}}],
 ]){const x=await clickSlot(input);assert(x.calls.length<=2);assert.equal(x.details[0].fields.length,0);}
 const expired=await clickSlot([exactSlot,{status:401}]);assert(expired.cleared);assert.equal(expired.details.length,0);
 const legacy=await clickSlot([exactSlot,exactRecord],{personal:false});assert.deepEqual(legacy.calls,['/slots/12']);assert.equal(legacy.details[0].fields.length,0);
});

test('the global legacy capture yields on a personal records click only',()=>{
 const legacy=readFileSync(new URL('../cloudflare-release/assets/rig_platform/js/rig-vesper-optics.js',import.meta.url),'utf8');
 const start=legacy.indexOf("document.addEventListener('click', async function (e)");
 const capture=legacy.slice(start,legacy.indexOf('function init()',start));
 let callback,intercepts=0;
 runInNewContext(capture,{document:{addEventListener(type,listener,useCapture){assert.equal(type,'click');assert(useCapture);callback=listener;}},findSlot:()=>12,showRigDialog:()=>{intercepts++;}});
 const action=()=>{throw new Error('legacy should not cancel the scoped click');};
 callback({target:{closest:s=>s.includes('[data-rig-personal-records]')},stopImmediatePropagation:action,preventDefault:action});
 callback({target:{closest:()=>false},stopImmediatePropagation(){},preventDefault(){}});
 assert.equal(intercepts,1);
});
