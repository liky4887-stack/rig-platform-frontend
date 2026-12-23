import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {extname,join} from 'node:path';
import {blake3} from 'hash-wasm';

const account=process.env.RIG_ASSETS_ACCOUNT;
const worker='rig'; // Refuse other Worker names for this one-asset operation.
const pinned='e59cf0ba2dc6257d0f2d8297bbddb7a5633e75cf';
const expected=process.env.RIG_ASSETS_LIVE_VERSION;
const root='cloudflare-release';
const changed='/assets/rig_platform/js/animated-rigs.mjs';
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
 ensure(diffs.length===1&&diffs[0]===root+changed,'more than the approved live asset changed');
 const manifest={};
 for(const path of files().sort()){
  const value=readFileSync(join(root,path));manifest['/'+path]={size:value.length,hash:await digest(path,value)};
 }
 const prev=execFileSync('git',['show','HEAD^:'+root+changed]);
 ensure(await digest(changed,prev)===process.env.RIG_ASSETS_OLD_HASH,'asset hash algorithm did not match the observed current asset');
 if(process.env.RIG_ASSET_DRY_RUN==='1'){
  console.log(`Verified ${Object.keys(manifest).length} paths and the old asset hash; no provider actions`);return;
 }
 ensure(/^[a-f0-9]{32}$/.test(account||'')&&/^[a-f0-9-]{36}$/.test(expected||''),'missing scoped target settings');
 ensure(credential,'existing Workers Builds token is not available to this scoped command');
 const before=await provider(latestPath);
 ensure(before.id===expected&&one(await active(),expected),'production or latest changed; no asset operation started');
 const session=await provider(`/scripts/${worker}/assets-upload-session`,{method:'POST',json:{manifest}});
 const asset=manifest[changed];
 ensure(Array.isArray(session.buckets)&&session.buckets.flat().every(x=>x===asset.hash)&&session.buckets.flat().length<=1,'a baseline asset was unexpectedly missing; no version was patched');
 let completion=session.jwt;
 if(session.buckets.flat().length){
  const b64=readFileSync(root+changed).toString('base64');
  const form=new FormData();form.set(asset.hash,new Blob([b64],{type:'application/javascript; charset=utf-8'}),asset.hash);
  completion=(await provider('/assets/upload?base64=true',{method:'POST',body:form,token:session.jwt})).jwt;
 }
 ensure(typeof completion==='string'&&completion.length>30,'no completion token');
 ensure((await provider(latestPath)).id===expected&&one(await active(),expected),'production or latest changed during asset preparation');
 const staged=await provider(latestPath,{method:'PATCH',patch:true,json:{assets:{jwt:completion},annotations:{'workers/message':`Assets only: verified records sign-in refresh ${pinned.slice(0,7)}`}}});
 ensure(staged.id&&staged.id!==expected,'did not create a distinct candidate version');
 const candidate=await provider(latestPath);
 ensure(candidate.id===staged.id&&settings(candidate)===settings(before),'candidate settings differ; do not deploy');
 ensure(one(await active(),expected),'unexpected production change; inspect deployment before proceeding');
 console.log(`RIG_ASSETS_CANDIDATE=${staged.id}; LIVE_UNCHANGED=${expected}; PUBLIC_ASSET_COUNT=${Object.keys(manifest).length}`);
}
main().catch(error=>{console.error(`Asset-only staging stopped: ${error.message}`);process.exitCode=1;});
