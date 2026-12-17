import test from 'node:test';
import assert from 'node:assert/strict';
import {ScrollFilm} from '../apps/rig_platform/rig_platform/public/js/animated-scroll-preload.mjs';

const directory='https://rig.test/api/frame?name=';
function stub(t, options={}) {
 const requests=[],closed=[];
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  const name=url.slice(directory.length);
  assert.equal(init.cache,'no-store');assert.equal(init.credentials,'same-origin');assert.equal(init.redirect,'error');
  requests.push(name);
  if(options.fail===name)return {ok:false};
  return {ok:true,headers:new Headers({'content-type':name.endsWith('.png')?'image/png':'image/webp'}),blob:async()=>name};
 });
 t.mock.method(globalThis,'createImageBitmap',async(name)=>{
  if(name==='terminal.png')await options.terminal;
  return {name,width:name.startsWith('scroll')?960:1280,height:name.startsWith('scroll')?1350:720,close(){closed.push(name);}};
 });
 return {requests,closed};
}
if(!('createImageBitmap' in globalThis))globalThis.createImageBitmap=()=>{};
const fakeCanvas=()=>({calls:[],canvas:{width:1280,height:720},drawImage(...args){this.calls.push(args);}});

test('readiness waits for every real decode, including the final still',async t=>{
 let release, loaded=0, done=false;
 const {requests,closed}=stub(t,{terminal:new Promise(resolve=>{release=resolve;})});
 const f=new ScrollFilm(directory,(count,total)=>{loaded=count;assert.equal(total,21);});
 const ready=f.load().then(()=>{done=true;});
 while(loaded<20)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(done,false);assert.equal(new Set(requests).size,21);
 assert.equal(f.frame(747,0,fakeCanvas()),null);
 release();await ready;assert.equal(loaded,21);
 const drawing=fakeCanvas();
 for(const frame of [0,49,194,338,611,747,611,0])assert.equal(f.frame(frame,-1,drawing),frame);
 assert.equal(drawing.calls[0][0].name,'first.webp');assert.equal(drawing.calls[5][0].name,'terminal.png');
 assert.equal(f.frame(747,747,drawing),null);
 f.close();assert.equal(closed.length,21);
});

test('one rejected asset leaves no playable partial film',async t=>{
 const {closed}=stub(t,{fail:'scroll05.webp'});
 const f=new ScrollFilm(directory,()=>{});
 await assert.rejects(f.load(),/Film unavailable/);
 assert.equal(f.media.size,0);assert.equal(f.controller.signal.aborted,true);
 assert.ok(closed.length>0);
});

test('reduced motion needs just the terminal still',async t=>{
 const {requests}=stub(t);
 const f=new ScrollFilm(directory,(count,total)=>assert.deepEqual([count,total],[1,1]),true);
 await f.load();assert.deepEqual(requests,['terminal.png']);assert.equal(f.frame(747,-1,fakeCanvas()),747);f.close();
});
