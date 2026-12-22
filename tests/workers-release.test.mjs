import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { join } from 'node:path';

const dir = new URL('../cloudflare-release/', import.meta.url);
const read = file => readFileSync(new URL(file, dir));
const source = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('linked Worker publishes only the completed static release, not the source/templates', () => {
  const config = JSON.parse(source('wrangler.jsonc'));
  assert.deepEqual(Object.keys(config).filter(k => !['keep_vars','observability'].includes(k)).sort(), ['assets','compatibility_date','main','name','ratelimits']);
  assert.equal(config.main,'worker/rig-records.mjs');
  assert.deepEqual(config.ratelimits,[{name:'RIG_RECORDS_RATE',namespace_id:'7341621',simple:{limit:6,period:60}}]);
  assert.equal(config.name, 'rig');
  assert.deepEqual(config.assets, { directory:'./cloudflare-release',binding:'ASSETS',run_worker_first:['/api/rig-records','/api/rig-records/*'],html_handling:'auto-trailing-slash', not_found_handling:'none' });
  const files = readdirSync(dir, { withFileTypes:true, recursive:true }).filter(e => !e.isDirectory()).map(e => join(e.parentPath, e.name));
  assert.equal(files.length, 94);
  assert(!files.some(file => !/\/media\/landing-(?:wide|portrait)-v[12]\.mp4$/.test(file)&&/(?:\.mp4|\.mov|\.jpg|\.jpe?g|\.sql|\.zip|\.key|\/\.env.*|\/rig-(?:landscape|portrait)\.webp)$/i.test(file)));
  const homepage=read('index.html').toString();
  const animated=source('cloudflare-preview/rig-platform-animated.html');
  assert.equal(homepage,animated.replace('__RIG_MARK_DATA__',`data:image/webp;base64,${read('media/mark.webp').toString('base64')}`));
  assert.match(homepage, /<main id="rig-animated"/);
  assert.doesNotMatch(homepage, /data-guest-entry|__RIG_MARK_DATA__|<form\b|<input\b|\/api\//);
  assert(!files.some(file=>/\/rig-platform-(?:animated|entry)\.html$/.test(file)));
  const aliases=read('_redirects').toString().trim().split('\n').map(line=>line.split(' '));
  assert.deepEqual(aliases,['animated','entry'].flatMap(name=>['','/','.html'].map(end=>[`/rig-platform-${name}${end}`,'/','302'])));
  assert.deepEqual(read('_redirects'),Buffer.from(source('cloudflare-preview/_redirects')));
  assert.match(read('assets/rig_platform/js/animated-rigs.mjs').toString(), /const returnToTour=link\('', '\/',account\)/);
  assert.match(read('_headers').toString(), /form-action 'none'/);
});

test('both original tracks and four approved preview derivatives are complete and checksum-matched', () => {
  const entries = source('cloudflare-preview/approved-media.sha256').trim().split('\n');
  assert.equal(entries.length, 51);
  assert.equal(readdirSync(new URL('media/', dir)).length, entries.length);
  for (const entry of entries) {
    const [, digest, name] = /^([a-f0-9]{64})  ([a-z0-9.-]+)$/.exec(entry);
    assert.equal(createHash('sha256').update(read(`media/${name}`)).digest('hex'), digest, name);
  }
});


test('retired landing film and shared browser cache have visitor-only scope', () => {
  const html=source('cloudflare-preview/index.html');
  assert.match(html, /<video data-arrival-film muted playsinline/);
  assert.match(html, /data-film-loader[^>]*role="status"/);
  assert.match(html, /data-arrival-frame/);
  assert.doesNotMatch(html, /arrival-film-toggle|data-copy="scroll"/);
  assert.doesNotMatch(html, /<video[^>]*(autoplay|loop)/);
  assert.doesNotMatch(read('assets/rig_platform/js/rig-public-entry.mjs').toString(), /video\.play\(/);
  const sw=read('rig-preview-cache.js').toString();
  assert.match(sw, /request\.method!=='GET'/);
  assert.match(sw, /url\.origin!==self\.location\.origin/);
  assert.doesNotMatch(sw, /\/api\//);
  assert.match(read('_headers').toString(), /worker-src 'self'; media-src 'self' blob:/);
  assert.match(read('assets/rig_platform/js/rig-post-tour.mjs').toString(),/style\.transform=`perspective\(1250px\) translateY\(/);
});


test('retired landing touch changes only the film, and offers animated in-scene points', () => {
  const js=read('assets/rig_platform/js/rig-public-entry.mjs').toString();
  const css=read('assets/rig_platform/css/rig-public-entry.css').toString();
  assert.match(css,/height:100svh;overflow:clip/);
  assert.match(css,/animation:rp-scene-unfold/);
  assert.match(js,/pointermove/);
  assert.match(js,/pointercancel/);
  assert.match(js,/changeProgress\(dy\);showFrame\(\)/);
  assert.doesNotMatch(js.slice(js.indexOf("addEventListener('pointermove'"),js.indexOf('function clearFrames')), /currentTime\s*=/);
  assert.doesNotMatch(js,/scrollY|scrollTo\(|scrollBy\(/);
  assert.match(js,/loadeddata/);
  assert.match(js,/Content-Length/);
  assert.match(js,/mountHotspots\(/);
});

test('retired landing cannot unlock before the whole seek-optimized film is verified', () => {
  const js=read('assets/rig_platform/js/rig-public-entry.mjs').toString();
  const html=source('cloudflare-preview/index.html');
  assert.match(html,/data-film-retry hidden/);
  assert.match(html,/data-film-liquid/);
  assert.match(js,/response\.status!==200/);
  assert.match(js,/bytes!==target/);
  assert(js.indexOf('bytes!==target')<js.indexOf("ui.dataset.entryMotion='active'"));
  assert(js.indexOf('inspectSeek((expected.frames-1)/12')<js.indexOf("ui.dataset.entryMotion='active'"));
  assert(js.indexOf('decoded=await parseAtlas')<js.indexOf("ui.dataset.entryMotion='active'"));
  assert(js.indexOf('!await preview')<js.indexOf("ui.dataset.entryMotion='active'"));
  assert.match(js,/function waitForActivity\(\).*clearTimeout\(timeout\)/);
  assert.match(js,/updateLoadState\('error'\)/);
  function part(buf, id) {
    for(let i=0;i+8<=buf.length;){
      const bytes=buf.readUInt32BE(i),tag=buf.toString('ascii',i+4,i+8);
      assert(bytes>=8&&i+bytes<=buf.length);
      if(tag===id)return buf.subarray(i+8,i+bytes);
      i+=bytes;
    }
    throw Error(`Missing MP4 box: ${id}`);
  }
  for(const track of ['wide','portrait']){
    const video=read(`media/landing-${track}-v2.mp4`);
    assert.match(js,new RegExp(`${track}:\\{bytes:${video.length},`));
    const atlas=read(`media/landing-${track}-scrub-v2.pack`);
    assert.match(js,new RegExp(`${track}:\\{bytes:${video.length},atlas:${atlas.length},`));
    assert.equal(atlas.toString('ascii',0,8),'RIGSCRB2');
    assert.equal(atlas.readUInt32LE(16),track==='wide'?386:427);
    assert.equal(atlas.readUInt32LE(20),12);
    assert.deepEqual([atlas.readUInt32LE(8),atlas.readUInt32LE(12)],track==='wide'?[768,432]:[432,768]);
    assert.equal(atlas.readUInt32LE(24),Math.ceil(atlas.readUInt32LE(16)/16));
    let cursor=28;
    for(let i=0;i<atlas.readUInt32LE(24);i++){const size=atlas.readUInt32LE(cursor);cursor+=4;assert.equal(atlas.toString('ascii',cursor,cursor+4),'RIFF');cursor+=size;}
    assert.equal(cursor,atlas.length);
    const sync=['moov','trak','mdia','minf','stbl','stss'].reduce(part,video);
    const entries=sync.readUInt32BE(4);
    assert(entries>=60);
    let prev=0;
    for(let i=0;i<entries;i++){
      const entry=sync.readUInt32BE(8+4*i);
      assert(entry>prev&&entry-prev<=12);
      prev=entry;
    }
  }
});

test('tour hotspots reveal the full stationary glass without a clip animation or scene blur', () => {
  const css=read('assets/rig_platform/css/rig-post-tour.css').toString();
  const html=read('index.html').toString();
  assert.match(css,/\.rp-point-panel\[hidden\]\{display:block;visibility:hidden;pointer-events:none/);
  assert.match(css,/prefers-reduced-motion:no-preference\)\{\s*#rig-animated \.rp-rig-point\[aria-expanded=true\]::before/);
  const settle=css.split('\n').find(line=>line.startsWith('@keyframes rp-tour-point-settle'));
  assert.match(settle,/from\{scale:1\.13\}to\{scale:1\}/);
  assert.doesNotMatch(settle,/opacity|clip-path|filter/);
  assert.doesNotMatch(css,/rp-tour-point-reveal/);
  assert.match(css,/\.rp-point-panel>\.rp-vesper-diffuser\{backdrop-filter:none/);
  assert.match(css,/\.rp-point-close\{z-index:1/);
  for(const mode of ['','-dark'])assert(html.includes(`href="/assets/rig_platform/images/rig-vesper-reflections${mode}.svg?v=warm-1"`));
});

test('touch film covers the large viewport without changing its scroll distance',()=>{
 const css=read('assets/rig_platform/css/animated-rigs.css').toString();
 assert.match(css,/@supports \(height:100lvh\)\{\s*@media \(pointer:coarse\) and \(prefers-reduced-motion:no-preference\)/);
 assert.match(css,/\.rp-yard:has\(>\.rp-cinematic\)\{height:calc\(620svh \+ 100lvh\)\}/);
 assert.match(css,/\.rp-yard>\.rp-cinematic\{height:100lvh\}/);
});

test('glass optics have no generic ERP overlay, guessed slot binding or click interception',()=>{
  for(const content of [source('public/js/rig-vesper-optics.js'),read('assets/rig_platform/js/rig-vesper-optics.js').toString()]){
    assert.match(content,/rp-vesper-surface/);
    assert.doesNotMatch(content,/rig-frappe-dialog|showCreateRigDialog|showRigDialog|stopImmediatePropagation|\/api\//);
  }
});
