import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {extname,join} from 'node:path';
import {blake3} from 'hash-wasm';

const account=process.env.RIG_ASSETS_ACCOUNT;
const worker='rig';
const pinned='6328636ed194f8a24a52953d9f8d5351f46f8a49';
const expected=process.env.RIG_ASSETS_LIVE_VERSION;
const root='cloudflare-release';
const changed=['animated-rigs.mjs','rig-vesper-optics.js'].map(name=>'/assets/rig_platform/js/'+name);
const site='https://rig.faiad-bergen.workers.dev';
const credential=process.env.CLOUDFLARE_API_TOKEN;
const api=`https://api.cloudflare.com/client/v4/accounts/${account}/workers`;
const run=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const ensure=(condition,reason)=>{if(!condition) throw Error(reason);};
async function provider(path,{method='GET',json,body,token=credential,patch=false}={}){
 const headers={Authorization:`Bearer ${token}`};
 if(json!==undefined){headers['Content-Type']=patch?'application/merge-patch+json':'application/json';body=JSON.stringify(json);}
 const r=await fetch(api+path,{method,headers,body,signal:AbortSignal.timeout(45000)});
 const data=await r.json().catch(()=>({}));
 ensure(r.ok&&data.success===true&&data.result,`${method} ${path.split('?')[0]} failed: HTTP ${r.status}, Cloudflare codes ${JSON.stringify((data.errors||[]).map(x=>x.code))}`);
 return data.result;
}
function files(p=''){
 return readdirSync(join(root,p),{withFileTypes:true}).flatMap(x=>{
  const path=join(p,x.name);if(x.isDirectory())return files(path);
  ensure(x.isFile(),'unexpected asset file kind');
  return ['_headers','_redirects','.assetsignore'].includes(path)?[]:[path];
 });
}
async function digest(path,value){return (await blake3(value.toString('base64')+extname(path).slice(1))).slice(0,32);}
const active=async()=>{const r=await provider(`/scripts/${worker}/deployments`);return r.deployments[0].versions;};
const latestPath=`/workers/${worker}/versions/latest`;
const one=(xs,id)=>xs.length===1&&xs[0].percentage===100&&xs[0].version_id===id;
const settings=v=>JSON.stringify([v.main_module,v.compatibility_date,v.compatibility_flags||[],v.assets?.config,(v.bindings||[]).map(b=>[b.name,b.type,b.entrypoint,b.service]).sort()]);
async function main(){
 ensure(run('rev-parse','HEAD')===pinned,'wrong tested source revision');
 const diffs=run('diff','--name-only','HEAD^','HEAD','--',root).split('\n');
 ensure(JSON.stringify(diffs)===JSON.stringify(changed.map(path=>root+path)),'the approved live asset set changed');
 const manifest={};
 for(const path of files().sort()){
  const value=readFileSync(join(root,path));manifest['/'+path]={size:value.length,hash:await digest(path,value)};
 }
 const verifyBaseline=async()=>{
  for(const path of changed){
   const prev=execFileSync('git',['show','HEAD^:'+root+path]);
   const r=await fetch(site+path,{cache:'no-store',signal:AbortSignal.timeout(8000)});
   ensure(r.ok&&prev.equals(Buffer.from(await r.arrayBuffer())),`live baseline differs: ${path}`);
  }
 };
 if(process.env.RIG_ASSET_DRY_RUN==='1'){
  await verifyBaseline();console.log(`Verified ${Object.keys(manifest).length} paths and both live asset baselines; no provider writes`);return;
 }
 ensure(/^[a-f0-9]{32}$/.test(account||'')&&/^[a-f0-9-]{36}$/.test(expected||''),'missing scoped target settings');
 ensure(credential,'existing Workers Builds token is not available to this scoped command');
 const before=await provider(latestPath);
 ensure(before.id===expected&&one(await active(),expected),'production or latest changed; no asset operation started');
 await verifyBaseline();
 const session=await provider(`/scripts/${worker}/assets-upload-session`,{method:'POST',json:{manifest}});
 const allowed=new Map(changed.map(path=>[manifest[path].hash,path]));
 const pending=Array.isArray(session.buckets)?session.buckets.flat():null;
 ensure(pending&&pending.every(hash=>allowed.has(hash))&&new Set(pending).size===pending.length,'a baseline asset was unexpectedly missing; no version was patched');
 let completion=session.jwt;
 if(pending.length){
  const form=new FormData();
  for(const hash of pending){const asset=readFileSync(root+allowed.get(hash)).toString('base64');form.set(hash,new Blob([asset],{type:'application/javascript; charset=utf-8'}),hash);}
  completion=(await provider('/assets/upload?base64=true',{method:'POST',body:form,token:session.jwt})).jwt;
 }
 ensure(typeof completion==='string'&&completion.length>30,'no completion token');
 ensure((await provider(latestPath)).id===expected&&one(await active(),expected),'production or latest changed during asset preparation');
 const staged=await provider(latestPath,{method:'PATCH',patch:true,json:{assets:{jwt:completion},annotations:{'workers/message':`Assets only: exact scoped Rig identity view ${pinned.slice(0,7)}`}}});
 ensure(staged.id&&staged.id!==expected,'did not create a distinct candidate version');
 const candidate=await provider(latestPath);
 ensure(candidate.id===staged.id&&settings(candidate)===settings(before),'candidate settings differ; do not deploy');
 ensure(one(await active(),expected),'unexpected production change; inspect deployment before proceeding');
 console.log(`RIG_ASSETS_CANDIDATE=${staged.id}; LIVE_UNCHANGED=${expected}; PUBLIC_ASSET_COUNT=${Object.keys(manifest).length}`);
}
main().catch(error=>{console.error(`Asset-only staging stopped: ${error.message}`);process.exitCode=1;});
