import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRoleWorkspace, ROLE_KEYS } from '../cloudflare-release/assets/rig_platform/js/rig-role-workspace.mjs';
const w=(role,key,state='not_connected',rows=[])=>({version:1,role,views:[{key,state,rows}]});
test('all seventeen known roles get independently defined workspaces',()=>{
 assert.equal(ROLE_KEYS.length,17);assert.equal(new Set(ROLE_KEYS).size,17);
 for(const role of ROLE_KEYS)assert.equal(readRoleWorkspace({version:1,role,views:[]})?.role,role);
});
test('a workspace does not accept another role’s work section, an inferred role or unverified metrics',()=>{
 assert.equal(readRoleWorkspace(w('rig-camp-supervisor','vehicles')),null);
 assert.equal(readRoleWorkspace(w('mechanic','incidents')),null);
 assert.equal(readRoleWorkspace(w('unknown','overview')),null);
 assert.equal(readRoleWorkspace(w('superintendent','maintenance','empty',[{title:'not actually empty'}])),null);
 assert.equal(readRoleWorkspace(w('superintendent','maintenance','ready',[])),null);
});
test('an actual empty data result differs from not-yet-connected and unassigned',()=>{
 for(const s of ['empty','not_connected','unassigned','unavailable'])assert.equal(readRoleWorkspace(w('operation-manager','tasks',s)).views[0].state,s);
 assert.equal(readRoleWorkspace(w('superintendent','maintenance','ready',[{title:'Repair history',detail:'Scoped summary',date:'2025-01-17'}])).views[0].rows.length,1);
});
test('projected rows with omitted optional fields can be accepted again by the renderer',()=>{
 const input=w('superintendent','fleet','ready',[{title:'Rig 01'}]);
 const validated=readRoleWorkspace(input);
 assert.deepEqual(validated.views[0].rows,[{title:'Rig 01'}]);
 assert.deepEqual(readRoleWorkspace({version:1,...validated}),validated);
});
test('same-origin relay returns only a validated workspace projection from the protected receiver',async()=>{
 const {scopedRigSlots}=await import('../worker/rig-scoped-panels.mjs');
 const request=new Request('https://app.example/api/rig-records',{headers:{Cookie:'__Host-rig_actor='+'x'.repeat(43), 'X-Rig-Role':'mechanic'}});
 const roster={slots:[1],expiresAt:1234,workspace:{...w('superintendent','fleet','ready',[{title:'Rig 01',unapproved:true}]),internal:'not browser data'}};
 const env={RIG_SCOPED_PANELS:{fetch:async x=>{assert.equal(x.headers.get('X-Rig-Role'),null);return Response.json(roster);}}};
 assert.deepEqual(await scopedRigSlots(request,env),{slots:[1],expiresAt:1234,individualAccess:'verified',workspace:w('superintendent','fleet','ready',[{title:'Rig 01'}])});
 roster.workspace=w('mechanic','incidents');
 assert.deepEqual(await scopedRigSlots(request,env),{slots:[],individualAccess:'unavailable'});
});
