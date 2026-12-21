import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('native caravan remains separate and the public preview uses only its own records gate', () => {
  assert.match(read('templates/rig-platform-entry.html'), /<form\b/);
  assert.match(read('public/js/rig-caravan.mjs'), /\/api\/method\/login/);
  for (const file of ['index.html', 'rig-platform-animated.html', 'rig-public-entry.mjs']) {
    assert.doesNotMatch(read(`cloudflare-preview/${file}`), /<form\b|<input\b|\/api\/|rig-(?:landscape|portrait)\.webp/);
  }
  const publicTour=read('cloudflare-preview/animated-rigs.mjs');
  assert.match(publicTour,/const accessPath='\/api\/rig-records'/);
  assert.doesNotMatch(publicTour.replace('/api/rig-records',''),/\/api\/|rig-(?:landscape|portrait)\.webp/);
  assert.match(read('cloudflare-preview/_headers'), /form-action 'none'/);
  assert.match(read('cloudflare-preview/rig-platform-animated.html'), /data-loading-brand="__RIG_MARK_DATA__"/);
});

test('media manifest contains 39 approved frame packs, four still derivatives and four web encodes and four scrub packs; altered input creates no upload folder', () => {
  const names = read('cloudflare-preview/approved-media.sha256').trim().split('\n').map(line => {
    assert.match(line, /^[a-f0-9]{64}  [a-z0-9.-]+$/);
    return line.slice(66);
  });
  assert.equal(names.length, 51);
  assert.deepEqual(names, [
    'doorway.webp', 'landing-portrait-scrub-v1.pack', 'landing-portrait-scrub-v2.pack', 'landing-portrait-v1.mp4', 'landing-portrait-v2.mp4', 'landing-wide-scrub-v1.pack', 'landing-wide-scrub-v2.pack', 'landing-wide-v1.mp4', 'landing-wide-v2.mp4', 'mark.webp',
    ...Array.from({ length:17 }, (_, index) => `sp${String(index).padStart(2,'0')}.pack`),
    ...Array.from({ length:22 }, (_, index) => `sw${String(index).padStart(2,'0')}.pack`),
    'terminal-portrait.webp', 'terminal-wide.webp',
  ]);
  const temp = mkdtempSync(join(tmpdir(), 'rig-incorrect-media-'));
  try {
    writeFileSync(join(temp, 'doorway.webp'), 'wrong bytes');
    const out = join(temp, 'output');
    const result = spawnSync(process.execPath, ['cloudflare-preview/build.mjs', temp, out], { encoding:'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Unexpected bytes for doorway\.webp/);
    assert.equal(existsSync(out), false);
  } finally { rmSync(temp, { recursive:true }); }
});
