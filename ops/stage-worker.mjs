// Restricted to known Worker names on the connected account, and creates an inactive version only.
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {extname,join} from 'node:path';
import {build} from 'esbuild';
import {blake3} from 'hash-wasm';
const plan={
 rig:{entry:'worker/rig-records.mjs',assets:'cloudflare-release',newEnv:{},must:{RIG_SCOPED_PANELS:{type:'service',service:'rig-private-receiver',entrypoint:'RigPrivateStaffReceiver'},RIG_APP_CODE_GATE:{type:'plain_text',text:'1'}}},
 'rig-private-receiver':{entry:'deploy/rig-private-cloudflare/receiver.mjs',newEnv:{RIG_ARCHIVE_PILOT_SLOTS:'6,9,11'},must:{RIG_EMPLOYEE_RUNTIME:{type:'service',service:'rig-private-auth-registry',entrypoint:'RigAuthRuntime'},RIG_PRIVATE_002_ENROLLMENT:{type:'service',service:'rig-private-auth-registry',entrypoint:'RigAuthEnrollment'},RIG_NATIVE_EXACT_CONNECTOR:{type:'service',service:'rig-private-native-connector',entrypoint:'RigNativeIdentityConnector'}}},
 'rig-private-native-connector':{entry:'deploy/rig-private-cloudflare/native-connector.mjs',newEnv:{RIG_NATIVE_ARCHIVE_ENABLE:'1'},must:{RIG_PRIVATE_ORIGIN_KEY:{type:'secret_text'},RIG_PRIVATE_BACKEND_ORIGIN:{type:'plain_text',text:'https://hosting.bot-keep.xyz'}}},
};
const [worker,account,pinned,expected,previousStaged=expected]=process.argv.slice(2), p=Object.hasOwn(plan,worker)?plan[worker]:null, token=process.env.CLOUDFLARE_API_TOKEN;
const api=`https://api.cloudflare.com/client/v4/accounts/${account}/workers`;
const valid=(v,re)=>typeof v==='string'&&re.test(v);
const ensure=(x,m)=>{if(!x)throw Error(m);};
function git(...args){return execFileSync('git',args,{encoding:'utf8'}).trim();}
async function cf(path,{method='GET',json,form,auth=token}={}){
 const headers={Authorization:`Bearer ${auth}`};
 if(json!==undefined)headers['Content-Type']='application/json';
 const res=await fetch(api+path,{headers,method,body:json!==undefined?JSON.stringify(json):form,signal:AbortSignal.timeout(45000)});
 const data=await res.json().catch(()=>({}));ensure(res.ok&&data.success===true&&data.result,`${method} ${path.split('?')[0]} HTTP ${res.status} codes ${(data.errors||[]).map(e=>e.code).join(',')}`);return data.result;
}
const module='main.mjs';
const fileOrder=(a,b)=>a.name.localeCompare(b.name);
const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])):value;
const equal=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const metaFields=['compatibility_date','compatibility_flags','limits','placement','usage_model','logpush','observability','tail_consumers','streaming_tail_consumers'];
function all(root,dir=''){
 return readdirSync(join(root,dir),{withFileTypes:true}).flatMap(x=>{
  const f=join(dir,x.name);if(x.isDirectory())return all(root,f);
  ensure(x.isFile(),'unexpected asset type');return ['_headers','_redirects','.assetsignore'].includes(f)?[]:[f];
 });
}
async function uploadAssets(root,baseConfig){
 ensure(baseConfig&&typeof baseConfig==='object','baseline assets routing not available');
 const newAllowed=new Set(['/assets/rig_platform/js/animated-rigs.mjs','/assets/rig_platform/js/source-scroll-film.mjs','/assets/rig_platform/css/animated-rigs.css']);
 const mime={'.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
 const manifest={}, byHash=new Map();
 for(const path of all(root).sort()){
  const value=readFileSync(join(root,path));const hash=(await blake3(value.toString('base64')+extname(path).slice(1))).slice(0,32);
  manifest['/'+path]={size:value.length,hash};byHash.set(hash,'/'+path);
 }
 const s=await cf(`/scripts/${worker}/assets-upload-session`,{method:'POST',json:{manifest}});
 ensure(Array.isArray(s.buckets)&&s.buckets.every(x=>Array.isArray(x))&&s.buckets.flat().every(hash=>newAllowed.has(byHash.get(hash))),'Cloudflare asks for an asset outside the reviewed three files');
 let jwt=s.jwt;
 for(const bucket of s.buckets){
  const form=new FormData();for(const hash of bucket){const f=byHash.get(hash);form.set(hash,new Blob([readFileSync(root+f).toString('base64')],{type:mime[extname(f)]}),hash);}
  jwt=(await cf('/assets/upload?base64=true',{method:'POST',form,auth:s.jwt})).jwt;
 }
 ensure(valid(jwt,/^.{30,}$/),'invalid asset completion');return {jwt,config:baseConfig};
}
async function main(){
 ensure(p&&valid(account,/^[a-f0-9]{32}$/)&&valid(pinned,/^[a-f0-9]{40}$/)&&valid(expected,/^[a-f0-9-]{36}$/)&&valid(previousStaged,/^[a-f0-9-]{36}$/),'invalid release arguments');
 ensure(git('rev-parse','HEAD')===pinned,'checkout not pinned to the tested role source');
 const out=await build({entryPoints:[p.entry],bundle:true,format:'esm',platform:'neutral',external:['cloudflare:*','node:*'],target:'es2022',write:false,logLevel:'silent'});
 ensure(out.outputFiles.length===1,'unexpected module bundle');
 const bundle=out.outputFiles[0].contents;
 const hash=createHash('sha256').update(bundle).digest('hex');
 if(process.env.RIG_WORKER_STAGE_MODE==='validate'){console.log(`Local bundle ${worker} ${bundle.length} bytes sha256=${hash}`);return;}
 ensure(token&&process.env.RIG_WORKER_STAGE_MODE==='stage','no authorized staging token/mode');
 const latest=`/workers/${worker}/versions/latest`;
 const active=async()=> (await cf(`/scripts/${worker}/deployments`)).deployments[0].versions;
 const isExpected=xs=>xs.length===1&&xs[0].percentage===100&&xs[0].version_id===expected;
 const before=await cf(latest);ensure(before.id===previousStaged&&isExpected(await active()),'existing deployed or latest version differs from the reviewed baseline');
 if(previousStaged!==expected){
  const deployed=await cf(`/workers/${worker}/versions/${expected}`);
  ensure(deployed.id===expected&&Array.isArray(deployed.bindings)&&Array.isArray(before.bindings)&&equal(deployed.bindings.slice().sort(fileOrder),before.bindings.slice().sort(fileOrder))&&metaFields.every(k=>equal(deployed[k]??null,before[k]??null))&&equal(deployed.assets?.config,before.assets?.config),'reviewed inactive version has different binding or routing metadata');
 }
 ensure(Array.isArray(before.bindings)&&new Set(before.bindings.map(x=>x.name)).size===before.bindings.length,'missing baseline bindings');
 for(const [name,props] of Object.entries(p.must)){
  const b=before.bindings.find(x=>x.name===name);ensure(b&&Object.entries(props).every(([k,v])=>b[k]===v),`unexpected baseline binding ${name}`);
 }
 for(const name of Object.keys(p.newEnv))ensure(!before.bindings.some(b=>b.name===name),'new pilot setting already present; stop for review');
 const assets=p.assets?await uploadAssets(p.assets,before.assets?.config):undefined;
 const settings=Object.fromEntries(metaFields.filter(k=>before[k]!==undefined&&before[k]!==null).map(k=>[k,before[k]]));
 const extras=Object.entries(p.newEnv).map(([name,text])=>({type:'plain_text',name,text}));
 const metadata={main_module:module,...settings,bindings:before.bindings.map(b=>({type:'inherit',name:b.name,version_id:'latest'})).concat(extras),...(assets?{assets}:{})};
 Object.assign(metadata,{annotations:{'workers/message':`Rig mobile original entry candidate ${pinned.slice(0,8)}`}});
 ensure((await cf(latest)).id===previousStaged&&isExpected(await active()),'provider changed during preparation; stop before staging');
 const form=new FormData();form.set('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');form.set(module,new Blob([bundle],{type:'application/javascript+module'}),module);
 const candidate=await cf(`/scripts/${worker}/versions?bindings_inherit=strict`,{method:'POST',form});
 ensure(candidate.id&&candidate.id!==expected,'no distinct inactive candidate');
 const after=await cf(`/workers/${worker}/versions/${candidate.id}`);
 ensure(after.id===candidate.id&&after.main_module===module&&equal(after.bindings.slice().sort(fileOrder),before.bindings.concat(extras).sort(fileOrder)),'inactive candidate binding metadata does not match');
 ensure(metaFields.every(k=>equal(after[k]??null,before[k]??null))&&(!assets||equal(after.assets?.config,before.assets?.config)),'inactive candidate deployment settings changed');
 ensure(isExpected(await active()),'production version changed while staging; inspect now');
 console.log(`RIG_WORKER=${worker}; INACTIVE_ARCHIVE_CANDIDATE=${after.id}; LIVE_UNCHANGED=${expected}; CODE_SHA256=${hash}`);
}
main().catch(e=>{console.error(`Archive staging stopped: ${e.message}`);process.exitCode=1;});
