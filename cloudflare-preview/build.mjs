import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(here, '../public');
const [mediaArg, outputArg, extra] = process.argv.slice(2);
if (!mediaArg || !outputArg || extra) throw new Error('Usage: node cloudflare-preview/build.mjs APPROVED_MEDIA_DIR NEW_OUTPUT_DIR');
const mediaDir = resolve(mediaArg);
const output = resolve(outputArg);
const outsideSource = relative(resolve(here, '..'), output);
if (outsideSource === '' || !outsideSource.startsWith('../')) throw new Error('Use a new output directory outside the Git checkout');

const media = new Map();
for (const line of (await readFile(join(here, 'approved-media.sha256'), 'utf8')).trim().split('\n')) {
  const m = /^([a-f0-9]{64})  ((?:sp\d\d|sw\d\d)\.pack|(?:doorway|mark|terminal-wide|terminal-portrait)\.webp|landing-(?:wide|portrait)-(?:v[12]\.mp4|scrub-v[12]\.pack))$/.exec(line);
  if (!m || media.has(m[2])) throw new Error('Invalid or duplicate approved media entry');
  const bytes = await readFile(join(mediaDir, m[2]));
  if (bytes.length > 25 * 1024 ** 2 || createHash('sha256').update(bytes).digest('hex') !== m[1]) throw new Error(`Unexpected bytes for ${m[2]}`);
  media.set(m[2], bytes);
}
if (media.size !== 51 || !media.has('mark.webp')) throw new Error('Incomplete approved media manifest');

const css = [
  'animated-rigs.css','rig-caravan.css','rig-fleet-diagram.css','rig-glass.css',
  'rig-split-slider.css','rig-theme.css','rig-wordmark-footer.css',
];
const js = [
  'animated-rig-hotspots.mjs','animated-scroll-preload.mjs','animated-yard-frames.mjs',
  'rig-split-slider.mjs','rig-theme.js','rig-vesper-optics.js',
  'rig-wordmark-footer.mjs',
];
const fonts = [400,500,600,700].map(weight => `readex-pro-arabic-${weight}-normal.woff2`)
  .concat([400,600].map(weight => `readex-pro-latin-${weight}-normal.woff2`));
const images = ['plate','reflections','ribbons'].flatMap(name => [`rig-vesper-${name}-dark.svg`,`rig-vesper-${name}.svg`]);
const assets = join(output, 'assets/rig_platform');
await mkdir(output); // Do not replace or undeploy an existing site.
for (const [folder, names] of Object.entries({ css, js, fonts, images })) {
  await mkdir(join(assets, folder), { recursive: true });
  await Promise.all(names.map(name => copyFile(join(publicDir, folder, name), join(assets, folder, name))));
}
for (const [name, folder] of Object.entries({
  'rig-public-entry.css':'css', 'rig-post-tour.css':'css', 'animated-rigs.mjs':'js', 'rig-public-entry.mjs':'js',
  'rig-post-tour.mjs':'js', 'rig-page-turn.mjs':'js', 'source-scroll-film.mjs':'js', 'rig-cache-ready.mjs':'js', 'rig-scrub-renderer.mjs':'js', 'OFL.txt':'fonts',
})) await copyFile(join(here, name), join(assets, folder, basename(name)));
await writeFile(join(assets, 'css/animated-rigs.css'), '\n.rp-preview-pending::before{background:#9b8a72;box-shadow:none}\n', { flag:'a' });
await mkdir(join(output, 'media'));
await Promise.all([...media].map(([name, bytes]) => writeFile(join(output, 'media', name), bytes)));
for (const name of ['_headers','rig-preview-cache.js']) await copyFile(join(here,name),join(output,name));
for (const name of ['index.html','rig-platform-entry.html']) await copyFile(join(here, 'index.html'), join(output, name));
const cinema = await readFile(join(here, 'rig-platform-animated.html'), 'utf8');
if (cinema.split('__RIG_MARK_DATA__').length !== 2) throw new Error('Unrecognized cinema brand placeholder');
await writeFile(join(output, 'rig-platform-animated.html'), cinema.replace('__RIG_MARK_DATA__', `data:image/webp;base64,${media.get('mark.webp').toString('base64')}`));
