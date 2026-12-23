// Upload an inactive release to one of two pre-existing private services only.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
const account='7cfb0c9afd16be4f860ef2ecec25a503';
const reviewed='2fba793554500c89f5bd0d48efc32da66c5957f2';
const registry='rig-private-auth-registry',receiver='rig-private-receiver';
const [worker,expected]=process.argv.slice(2),stage=process.env.RIG_WORKER_STAGE_MODE==='stage';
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
 check(stage&&isID(expected)&&token,'missing verified active baseline or the existing build privilege');
 const latest=`/workers/${worker}/versions/latest`;
 const active=async()=>{const xs=(await cf(`/scripts/${worker}/deployments`)).deployments[0].versions;return xs.length===1&&xs[0].percentage===100&&xs[0].version_id===expected;};
 const b=await cf(latest);check(b.id===expected&&await active(),'latest and live do not match the pinned rollback baseline');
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
