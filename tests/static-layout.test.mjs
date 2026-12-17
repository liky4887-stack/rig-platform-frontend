import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
const read = url => readFile(new URL(url, import.meta.url), 'utf8');
test('both pages preserve Arabic direction and asset contract', async () => {
 const [legacy,tour] = await Promise.all(['../templates/rig-platform.html','../templates/rig-platform-animated.html'].map(read));
 for(const template of [legacy,tour]) assert.match(template, /lang="ar" dir="rtl"/);
 assert.ok(legacy.indexOf('i18n.js') < legacy.indexOf('model.js') && legacy.indexOf('model.js') < legacy.indexOf('app.js'));
 assert.match(legacy, /rig_csrf/);assert.match(tour, /rig-portrait-track/);
});
test('legacy browser code builds DOM without innerHTML and keeps logical layout', async () => {
 const [js,css]=await Promise.all(['../public/js/app.js','../public/css/rig.css'].map(read));
 assert.doesNotMatch(js,/innerHTML/);assert.doesNotMatch(css,/margin-left|margin-right|padding-left|padding-right|border-left|border-right|text-align:left/);
 assert.match(js,/class: "glabel"/);assert.match(css,/\.glabel/);
 const pageList=js.match(/var PAGES = \[(.*?)\];/s)[1];assert.doesNotMatch(pageList,/false|"ready"/);
 for(const [,page] of pageList.matchAll(/\["(\w+)", true\]/g))assert.ok(js.includes(page+': page'));
});
