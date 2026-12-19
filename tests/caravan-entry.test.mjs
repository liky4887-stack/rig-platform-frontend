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
 assert.match(js,/mountDiagramEntries\(workspace,current,lang,\{label,back:/);
 const entry=await read('../public/js/rig-diagram-entries.mjs');
 assert.equal([...entry.matchAll(/\['[^']+','[^']+','[^']+',[0-3]\]/g)].length,21);
 assert.match(entry,/Daily Report Activity/);assert.match(entry,/Daily Report Crew/);
 assert.match(entry,/X-Frappe-CSRF-Token/);
});
test('one protected rig fills the viewport and 21 named points use four functional navigation zones',async()=>{
 const js=await read('../public/js/rig-diagram-entries.mjs');
 const css=await read('../public/css/rig-fleet-diagram.css');
 const zones=[...js.matchAll(/\['[^']+','[^']+','[^']+',([0-3])\]/g)].map(x=>Number(x[1]));
 assert.deepEqual(zones.reduce((a,i)=>(a[i]++,a),[0,0,0,0]),[6,6,5,4]);
 assert.match(js,/single-rig\.webp/);assert.doesNotMatch(js,/v-last\.webp|terminal\.png|rp-function-zone|rig-function-diagram\.svg/);
 assert.match(js,/append\(item,'span','rp-scene-caption',name\)/);
 assert.match(js,/viewer\.showModal\(\)/);assert.match(js,/viewer\.addEventListener\('close',back/);
 assert.match(css,/\.rp-photo-viewer\[open\]\{position:fixed;inset:0;width:100%;height:100%/);
 for(const text of ['هوية الحفارة','الوقت والأنشطة','خطة الصيانة','خزانة الوثائق','تقارير النظام'])assert(js.includes(text));
 assert.doesNotMatch(js,/anchorNames|المحركات|المضخات/);
 const optics=await read('../public/js/rig-vesper-optics.js');assert.match(optics,/rp-vesper-surface/);assert.match(optics,/data-glass-fragment/);
});
