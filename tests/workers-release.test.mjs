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
  assert.deepEqual(Object.keys(config).sort(), ['assets','compatibility_date','name']);
  assert.equal(config.name, 'rig');
  assert.deepEqual(config.assets, { directory:'./cloudflare-release', html_handling:'auto-trailing-slash', not_found_handling:'none' });
  const files = readdirSync(dir, { withFileTypes:true, recursive:true }).filter(e => !e.isDirectory()).map(e => join(e.parentPath, e.name));
  assert.equal(files.length, 80);
  assert(!files.some(file => /(?:\.mp4|\.mov|\.jpg|\.jpe?g|\.sql|\.zip|\.key|\/\.env.*|\/rig-(?:landscape|portrait)\.webp)$/i.test(file)));
  assert.match(read('index.html').toString(), /data-real-doorway[^>]*\bsrc="\/media\/doorway\.webp"/);
  assert.doesNotMatch(read('rig-platform-animated.html').toString(), /__RIG_MARK_DATA__|<form\b|<input\b|\/api\//);
  assert.match(read('_headers').toString(), /form-action 'none'/);
});

test('both original tracks and four approved preview derivatives are complete and checksum-matched', () => {
  const entries = source('cloudflare-preview/approved-media.sha256').trim().split('\n');
  assert.equal(entries.length, 43);
  assert.equal(readdirSync(new URL('media/', dir)).length, entries.length);
  for (const entry of entries) {
    const [, digest, name] = /^([a-f0-9]{64})  ([a-z0-9.-]+)$/.exec(entry);
    assert.equal(createHash('sha256').update(read(`media/${name}`)).digest('hex'), digest, name);
  }
});
