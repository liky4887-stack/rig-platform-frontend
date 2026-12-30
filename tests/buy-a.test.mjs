// buy-a: purchasing controls, on a mock ERP.
import test from 'node:test';
import assert from 'node:assert';
import {buy} from '../worker/rig-buy.mjs';
import {guard,opFailed} from '../worker/rig-ops.mjs';
const items=['A','B','C','D'].map(c=>({name:c,item_code:c,name_ar:c,discipline:'MECH',has_serial:0,has_batch:0,bin:''}));
const docs=new Map(),moves=[],transfers=new Map();let fail=null,seq=0;
globalThis.fetch=async(u,o)=>{
 const x=new URL(u),[type,name]=x.pathname.split('/api/resource/')[1].split('/').map(decodeURIComponent),b=o.body&&JSON.parse(o.body),ok=data=>new Response(JSON.stringify({data}));
 if(fail?.(o.method,type,b))return new Response('',{status:500});
 const table=type==='WH Doc'?docs:type==='WH Transfer'?transfers:null;
 if(o.method==='POST'){if(type==='WH Stock Move'){moves.push({name:'M'+(++seq),...b});return ok(moves.at(-1));}if(docs.has(b.code))return new Response('',{status:409});docs.set(b.code,{...b,modified:++seq});return ok(b);}
 if(o.method==='PUT'){const d=table?.get(name);if(d)Object.assign(d,b,{modified:++seq});return ok(d||{});}
 if(name){const d=table?.get(name);return d?ok({...d}):new Response('',{status:404});}
 const f=JSON.parse(x.searchParams.get('filters')||'[]'),rows=type==='WH Item'?items:type==='WH Stock Move'?moves:[...(table?.values()||[])];
 return ok(rows.filter(d=>f.every(([k,op,v])=>op==='in'?v.includes(d[k]):d[k]===v)));
};
const env={RIG_WH_KEY:'x',RIG_WH_WRITE_KEY:'x'},reply=(j,s)=>({j,s,status:s});
const post=async(id,body,status=200,op)=>{await new Promise(r=>setTimeout(r,3));const r=await buy(new Request('https://x/a?buy=1',{method:'POST',headers:op?{'X-Op-Id':op}:{},body:JSON.stringify(body)}),env,reply,id);assert.equal(r.s,status,JSON.stringify(body)+JSON.stringify(r.j));return r.j;};
const pr=code=>({...JSON.parse(docs.get(code).data),status:docs.get(code).status});
const last=()=>[...docs.keys()].filter(k=>k.startsWith('PR-')).at(-1);
const price=(c,p)=>docs.set('P-'+c,{code:'P-'+c,kind:'price',status:'open',data:JSON.stringify({price:p})});
// buy-b: PO needs a registered supplier; above the ceiling these tests use an approved RFQ waiver
const po=(code,unit,status)=>{docs.set('SUP-T',{code:'SUP-T',kind:'supplier',data:JSON.stringify({name:'S',cat:'mech',status:'active'})});const d=docs.get(code);d.data=JSON.stringify({...JSON.parse(d.data),waiver:{ok:true,approvals:[]}});return post('015',{action:'pr-po',code,sid:'SUP-T',price:unit,date:'2027-02-01'},status);};
const approve=async code=>{await post('001',{action:'pr-approve',code});await post('002',{action:'pr-approve',code});};

test('PO above the approved total needs new approvals',async()=>{
 price('A',1000);await post('013',{action:'pr-new',item:'A',qty:20,note:'n'});const code=last();
 await approve(code);await po(code,1500);
 assert.equal(pr(code).status,'approval');assert.deepEqual(pr(code).approvals,[]);
 await approve(code);assert.equal(pr(code).status,'ordered');assert.equal(pr(code).approved,30000);
});
test('cancel returns the backorder, and a repeated PR is not created',async()=>{
 price('B',1);transfers.set('T1',{name:'T1',rig:'R01',state:'Closed',modified:1,lines:[{item:'B',qty_requested:5,qty_sent:2,remainder:'Purchase'}]});
 await post('013',{action:'pr-new',transfer:'T1',note:'n'});const code=last();
 assert.equal(transfers.get('T1').lines[0].remainder,'Closed');
 await post('013',{action:'pr-cancel',code,note:'x'});
 assert.equal(transfers.get('T1').lines[0].remainder,'Purchase');assert.equal(pr(code).status,'cancelled');
});
test('splitting inside 7 days needs both approvals',async()=>{
 price('C',1000);await post('013',{action:'pr-new',item:'C',qty:6,note:'n'});assert.equal(pr(last()).status,'open');
 await post('013',{action:'pr-new',item:'C',qty:6,note:'n'});assert.equal(pr(last()).status,'approval');assert.match(pr(last()).note,/تجزئة/);
});
test('GRN that fails halfway resumes without receiving twice',async()=>{
 price('D',10);await post('013',{action:'pr-new',item:'D',qty:10,note:'n'});const code=last();await po(code,10);
 const grn={action:'pr-grn',code,good:4,defect:1,note:'bad'},got=()=>moves.filter(m=>m.ref_doc===code).length;
 fail=(m,t,b)=>m==='POST'&&t==='WH Stock Move'&&String(b.reason).startsWith('GRN|');
 await post('013',grn,503,'op-grn-0001');assert.equal(got(),1);
 await post('013',{...grn,good:3},409,'op-grn-0001');
 await post('013',grn,409,'op-grn-other');
 await post('015',{action:'pr-close',code,note:'x'},409);
 fail=null;await post('013',grn,200,'op-grn-0001');
 assert.equal(got(),2);assert.equal(pr(code).received,4);assert.equal(pr(code).defective,1);assert.equal(pr(code).grn,undefined);
});
test('a failed GRN releases its operation id',async()=>{
 const req=()=>new Request('https://x/a?buy=1',{method:'POST',headers:{'X-Op-Id':'op-guard-0001'},body:JSON.stringify({action:'pr-grn'})});
 assert.ok((await guard(req(),env,reply,'013')).request);assert.equal((await guard(req(),env,reply,'013')).res.s,423);
 await opFailed(env,req(),'013');assert.ok((await guard(req(),env,reply,'013')).request);
});
