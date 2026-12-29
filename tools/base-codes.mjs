// Creates BASE-MECH / BASE-ELEC codes locally (if missing) and uploads only their hashes.
import fs from 'node:fs';import os from 'node:os';
import {createHash,randomInt} from 'node:crypto';import {spawnSync} from 'node:child_process';
const file=os.homedir()+'/rig-codes/codes.csv';
if(!fs.existsSync(file)){console.log('STOP: codes.csv not found');process.exit(1);}
const rows=fs.readFileSync(file,'utf8').trim().split('\n'),abc='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
let added=0;
const hashes=[['BASE-MECH','MECH','007'],['BASE-ELEC','ELEC','008']].map(([id,role,old])=>{
 let row=rows.find(r=>r.split(',')[0]===id);
 if(!row){row=[id,'00',role,old,Array.from({length:24},()=>abc[randomInt(abc.length)]).join('')].join(',');rows.push(row);added++;}
 return createHash('sha256').update(row.split(',')[4].trim()).digest('hex').slice(0,32);
});
if(added){fs.copyFileSync(file,file+'.bak-base');fs.chmodSync(file+'.bak-base',0o600);fs.writeFileSync(file,rows.join('\n')+'\n',{mode:0o600});}
console.log('CODES added='+added);
const r=spawnSync('npx',['--yes','wrangler@4.177.0','secret','put','RIG_BASE_HASHES','--name','rig'],{input:hashes.join(','),stdio:['pipe','inherit','inherit']});
console.log(r.status===0?'SECRET OK':'SECRET FAILED');process.exit(r.status??1);
