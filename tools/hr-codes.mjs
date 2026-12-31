// Creates the HR-018 code locally (if missing) and uploads only its hash. Prints no secret.
import fs from 'node:fs';import os from 'node:os';
import {createHash,randomInt} from 'node:crypto';import {spawnSync} from 'node:child_process';
const file=os.homedir()+'/rig-codes/codes.csv';
if(!fs.existsSync(file)){console.log('STOP: codes.csv not found');process.exit(1);}
const rows=fs.readFileSync(file,'utf8').trim().split('\n'),abc='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
let row=rows.find(r=>r.split(',')[0]==='HR-018'),added=0;
if(!row){row=['HR-018','00','HR','018',Array.from({length:24},()=>abc[randomInt(abc.length)]).join('')].join(',');rows.push(row);added=1;
 fs.copyFileSync(file,file+'.bak-hr');fs.chmodSync(file+'.bak-hr',0o600);fs.writeFileSync(file,rows.join('\n')+'\n',{mode:0o600});}
console.log('CODES added='+added);
const hash=createHash('sha256').update(row.split(',')[4].trim()).digest('hex').slice(0,32);
const r=spawnSync('npx',['--yes','wrangler@4.177.0','secret','put','RIG_HR_HASHES','--name','rig'],{input:hash,stdio:['pipe','inherit','inherit']});
console.log(r.status===0?'SECRET OK':'SECRET FAILED');process.exit(r.status??1);
