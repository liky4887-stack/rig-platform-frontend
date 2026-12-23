// Upload an inactive release to one of two pre-existing private services only.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
const account='7cfb0c9afd16be4f860ef2ecec25a503';
const reviewed='2fba793554500c89f5bd0d48efc32da66c5957f2';
const registry='rig-private-auth-registry',receiver='rig-private-receiver';
let [worker,expected,verifyID]=process.argv.slice(2);
const stage=process.env.RIG_WORKER_STAGE_MODE==='stage';
const token=process.env.CLOUDFLARE_API_TOKEN;
const api=`https://api.cloudflare.com/client/v4/accounts/${account}/workers`;
const check=(x,message)=>{if(!x)throw Error(message);};
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const eq=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const sort=a=>[...a].sort((x,y)=>x.name.localeCompare(y.name));
const isID=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
async function cf(path,form){
 const method=form?'POST':'GET';
 const r=await fetch(api+path,{method,body:form,headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(45000)});
 const data=await r.json().catch(()=>({}));
 check(r.ok&&data.success===true&&data.result,`${method} ${path.split('?')[0]}: HTTP ${r.status}, codes ${(data.errors||[]).map(x=>x.code).join(',')}`);
 return data.result;
}
async function main(){
 check(worker===registry||worker===receiver,'unknown private target');
 check(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()===reviewed,'not the exact tested checkout');
 const entry='deploy/rig-private-cloudflare/'+(worker===registry?'registry-worker.mjs':'receiver.mjs');
 const bundled=(await build({entryPoints:[entry],bundle:true,format:'esm',platform:'neutral',external:['cloudflare:*','node:*'],target:'es2022',write:false,logLevel:'silent'})).outputFiles;
 check(bundled.length===1,'incorrect bundled module count');
 const code=bundled[0].contents,hash=createHash('sha256').update(code).digest('hex');
 if(process.env.RIG_WORKER_STAGE_MODE==='validate'){console.log(`BUNDLE ${worker} ${code.length} SHA256=${hash}`);return;}
 const verify=process.env.RIG_WORKER_STAGE_MODE==='verify';
 check(token&&(stage||verify),'missing existing build privilege or mode');
 if(verify){
  check(worker===receiver&&expected==='8320b244'&&verifyID==='de9866ce-8621-42c5-9296-8ba0fc981da8','not the reviewed receiver versions');
  const current=(await cf(`/scripts/${worker}/deployments`)).deployments[0].versions;
  check(current.length===1&&current[0].percentage===100&&isID(current[0].version_id)&&current[0].version_id.startsWith(expected+'-'),'live rollback baseline changed');
  expected=current[0].version_id;
  check((await cf(`/workers/${worker}/versions/latest`)).id===verifyID,'latest inactive candidate changed');
 }
 check(isID(expected),'missing verified active baseline');
 const latest=`/workers/${worker}/versions/latest`;
 const active=async()=>{const xs=(await cf(`/scripts/${worker}/deployments`)).deployments[0].versions;return xs.length===1&&xs[0].percentage===100&&xs[0].version_id===expected;};
 const b=await cf(verify?`/workers/${worker}/versions/${expected}`:latest);check(b.id===expected&&await active(),'live does not match the pinned rollback baseline');
 check(!b.assets&&Array.isArray(b.bindings)&&new Set(b.bindings.map(x=>x.name)).size===b.bindings.length,'unexpected private version structure');
 const expect=(name,p)=>check(b.bindings.some(x=>x.name===name&&Object.entries(p).every(([k,v])=>x[k]===v)),`unexpected baseline binding ${name}`);
 const extras=[];
 if(worker===registry){
  expect('RIG_AUTH_SQLITE',{type:'durable_object_namespace',class_name:'RigAuthSqliteObject'});
  check(b.bindings.some(x=>x.name==='RIG_REGISTRY_TENANT'&&['secret_text','plain_text'].includes(x.type)),'tenant binding missing');
 }else{
  expect('RIG_EMPLOYEE_RUNTIME',{type:'service',service:registry,entrypoint:'RigAuthRuntime'});
  expect('RIG_PRIVATE_002_ENROLLMENT',{type:'service',service:registry,entrypoint:'RigAuthEnrollment'});
  expect('RIG_NATIVE_EXACT_CONNECTOR',{type:'service',service:'rig-private-native-connector',entrypoint:'RigNativeIdentityConnector'});
  expect('RIG_ARCHIVE_PILOT_SLOTS',{type:'plain_text',text:'6,9,11'});
  expect('RIG_EMPLOYEE_CODE_002',{type:'secret_text'});
  expect('RIG_EMPLOYEE_CODE_001',{type:'secret_text'});
  extras.push({name:'RIG_PRIVATE_001_ENROLLMENT',type:'service',service:registry,entrypoint:'RigAuthIssued001Enrollment'},
              {name:'RIG_ISSUED_001_FIRST_USE',type:'plain_text',text:'1'});
  check(extras.every(x=>!b.bindings.some(v=>v.name===x.name)),'001 is already configured; no overwrite');
 }
 const keep=['compatibility_date','compatibility_flags','limits','placement','usage_model','logpush','observability','tail_consumers','streaming_tail_consumers'];
 const settings=Object.fromEntries(keep.filter(k=>b[k]!=null).map(k=>[k,b[k]]));
 const module='main.mjs';
 if(verify){
  check(worker===receiver&&isID(verifyID)&&verifyID!==expected,'invalid existing inactive receiver candidate');
  const a=await cf(`/workers/${worker}/versions/${verifyID}`);
  check(a.id===verifyID&&a.main_module===module&&Array.isArray(a.bindings)&&new Set(a.bindings.map(x=>x.name)).size===a.bindings.length,'unexpected inactive receiver metadata');
  const before=new Map(b.bindings.concat(extras).map(x=>[x.name,x])), after=new Map(a.bindings.map(x=>[x.name,x]));
  const keysDiff=(left,right)=>[...new Set(Object.keys(left).concat(Object.keys(right)))].filter(k=>!eq(left[k],right[k]));
  const discrepancies=[...new Set([...before.keys(),...after.keys()])].flatMap(n=>{
   const l=before.get(n),r=after.get(n);if(!l||!r)return [{binding:n,missing:!r,unexpected:!l}];
   const fields=keysDiff(l,r);if(!fields.length)return [];
   const knownMetadata=n==='RIG_PRIVATE_001_ENROLLMENT'&&fields.length===1&&fields[0]==='environment'&&r.environment==='production';
   if(knownMetadata){console.log('Provider explicitly returned the expected production environment for the fixed-role binding.');return [];}
   const safe=(x)=>Object.fromEntries(['type','service','entrypoint','environment'].filter(k=>typeof x[k]==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x[k])).map(k=>[k,x[k]]));
   return [{binding:n,fields,...(extras.some(x=>x.name===n)?{expected:safe(l),actual:safe(r)}:{})}];
  });
  const settings=keep.filter(k=>!eq(a[k]??null,b[k]??null));
  check(!discrepancies.length&&!settings.length,`inactive verification mismatch: ${JSON.stringify({discrepancies,settings})}`);
  check(await active(),'live receiver changed during read-only check');
  console.log(`VERIFIED_INACTIVE_RIG_001 ${worker} CANDIDATE=${verifyID} LIVE_UNCHANGED=${expected} CODE_SHA256=${hash}`);
  return;
 }

 const metadata={main_module:module,...settings,bindings:b.bindings.map(x=>({type:'inherit',name:x.name,version_id:'latest'})).concat(extras),annotations:{'workers/message':`Private Rig 001 candidate ${reviewed.slice(0,8)}`}};
 const form=new FormData();form.set('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');
 form.set(module,new Blob([code],{type:'application/javascript+module'}),module);
 check((await cf(latest)).id===expected&&await active(),'production changed before stage');
 const candidate=await cf(`/scripts/${worker}/versions?bindings_inherit=strict`,form);
 check(isID(candidate.id)&&candidate.id!==expected,'inactive upload did not return a new version');
 const a=await cf(`/workers/${worker}/versions/${candidate.id}`);
 check(a.id===candidate.id&&a.main_module===module&&eq(sort(a.bindings),sort(b.bindings.concat(extras))),`inactive binding difference; leave ${candidate.id} inactive`);
 check(keep.every(k=>eq(a[k]??null,b[k]??null))&&await active(),`settings or live traffic changed while staging ${candidate.id}; stop`);
 console.log(`INACTIVE_RIG_001 ${worker} CANDIDATE=${candidate.id} LIVE_UNCHANGED=${expected} CODE_SHA256=${hash}`);
}
main().catch(e=>{console.error(`001 staging stopped: ${e.message}`);process.exitCode=1;});
