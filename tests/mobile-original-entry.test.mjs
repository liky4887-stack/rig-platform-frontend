import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {SourceScrollFilm} from '../cloudflare-release/assets/rig_platform/js/source-scroll-film.mjs';

const source=new URL('../cloudflare-release/assets/rig_platform/js/animated-rigs.mjs',import.meta.url);
const media=new URL('../cloudflare-release/media/sp00.pack',import.meta.url);

test('the root splash sign-in opens the existing records dialog independently of the tour',async()=>{
 const js=await readFile(source,'utf8');
 assert.match(js,/const gateEntry=append\('nav','rp-original-entry',undefined,root\)/);
 assert.match(js,/const gateLogin=link\('', '#fleet',gateEntry\);gateLogin.setAttribute\('aria-haspopup','dialog'\);/);
 assert.match(js,/gateLogin\.addEventListener\('click',openRecords\)/);
 assert.match(js,/gateLogin\.textContent=arabic\?'تسجيل الدخول':'Sign in'/);
 assert.doesNotMatch(js,/gateEntry\.hidden/);
});

test('not having a pack content type cannot block authentic WebP frames, but explicit invalid types and malformed frames still fail',async t=>{
 const source=await readFile(media),frames=2;let pos=0;
 for(let i=0;i<frames;i++)pos+=4+source.readUInt32LE(pos);
 const pack=source.subarray(0,pos),make=()=>new SourceScrollFilm('/media/',()=>{},false,{samples:[],terminal:1,kind:'portrait'});
 const original=globalThis.createImageBitmap;
 try{
  globalThis.createImageBitmap=async()=>({width:720,height:1280,close(){}});
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(pack));
  const accepted=make();await accepted.load();assert.equal(accepted.parts.size,2);accepted.close();
  fetch.mock.mockImplementation(async()=>new Response(pack,{headers:{'Content-Type':'application/octet-stream'}}));
  const standard=make();await standard.load();assert.equal(standard.parts.size,2);standard.close();
  fetch.mock.mockImplementation(async()=>new Response(pack,{headers:{'Content-Type':'text/html'}}));
  await assert.rejects(make().load(),/Invalid source track response/);
  fetch.mock.mockImplementation(async()=>new Response(pack.subarray(0,pos-1)));
  await assert.rejects(make().load(),/Malformed source frame/);
  const bad=Buffer.from(pack);bad[4]^=1;
  fetch.mock.mockImplementation(async()=>new Response(bad));
  await assert.rejects(make().load(),/Invalid WebP frame/);
 }finally{globalThis.createImageBitmap=original;}
});
