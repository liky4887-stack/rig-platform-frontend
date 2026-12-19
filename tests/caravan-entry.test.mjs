import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
test('the caravan opens an accessible native credential form and never sends attention to third-party hosts',async()=>{
 const html=await read('../templates/rig-platform-entry.html'), js=await read('../public/js/rig-caravan.mjs');
 assert.match(html,/lang="ar" dir="rtl"/);assert.match(html,/data-open aria-haspopup="dialog" aria-controls="arrival-dialog"/);
 assert.match(html,/<dialog .*aria-labelledby="arrival-signin-title"/);assert.match(html,/autocomplete="current-password"/);
 assert.match(js,/dialog\.showModal\(\)/);assert.match(js,/fetch\('\/api\/method\/login'/);
 assert.match(js,/get_logged_user/);assert.doesNotMatch(js,/localStorage|sessionStorage|document\.cookie|https?:\/\//);
 assert.match(js,/entry=records/);assert.doesNotMatch(html,/\.mp4|source_pack|animated_rigs\.frame/);
});
test('an empty native fleet stays empty with no sample fallback',async()=>{
 const js=await read('../public/js/animated-rigs.mjs');assert.doesNotMatch(js,/PREVIEW-DEMO|preview-only-rigs|demoName/);
});
test('the diagram shows exactly twelve slots and does not infer any rig association',async()=>{
 const js=await read('../public/js/animated-rigs.mjs');
 assert.match(js,/for\(let n=1;n<=12;n\+\+\)/);assert.match(js,/fleet\.slots\?\./);
 assert.match(js,/mountDiagramEntries\(workspace,current,lang\)/);
 const entry=await read('../public/js/rig-diagram-entries.mjs');
 assert.equal([...entry.matchAll(/\['[^']+','[^']+','[^']+',[0-3]\]/g)].length,21);
 assert.match(entry,/Daily Report Activity/);assert.match(entry,/Daily Report Crew/);
 assert.match(entry,/X-Frappe-CSRF-Token/);
});
test('all rig circles are positioned in both protected real footage crops and no side list is mounted',async()=>{
 const js=await read('../public/js/rig-diagram-entries.mjs');
 for(const name of ['widePoints','tallPoints']){
  const match=js.match(new RegExp(`const ${name}=(\\[.*?\\]);`));assert(match);
  const points=JSON.parse(match[1]);assert.equal(points.length,21);
  const [w,h]=name==='widePoints'?[1280,720]:[576,1024];
  assert(points.every(([x,y])=>x>0&&x<w&&y>0&&y<h));
  if(name==='tallPoints')assert(points.every(([,y])=>y>230&&y<790));
 }
 assert.match(js,/source\.srcset=protectedFrames\+'v-last\.webp'/);
 assert.match(js,/image\.src=protectedFrames\+'terminal\.png'/);
 assert.doesNotMatch(js,/rp-function-zone|rig-function-diagram\.svg/);
 const optics=await read('../public/js/rig-vesper-optics.js');assert.match(optics,/rp-vesper-surface/);assert.match(optics,/data-glass-fragment/);
});
