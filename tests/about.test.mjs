// Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const html = readFileSync(root + 'about.html', 'utf8');
const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
const local = refs.filter(r => !/^(https?:|mailto:|#)/.test(r));

test('every local link and file on the About page exists', () => {
  assert.ok(local.length > 10);
  for (const r of local) { assert.ok(!r.includes('..'), `points outside the site: ${r}`); assert.ok(existsSync(root + r.split(/[?#]/)[0]), `missing: ${r}`); }
});

test('every #link on the About page has a matching section', () => {
  for (const r of refs.filter(r => r.startsWith('#'))) assert.ok(html.includes(`id="${r.slice(1)}"`), `no section for ${r}`);
  const home = readFileSync(root + 'index.html', 'utf8');
  for (const r of local.filter(r => r.startsWith('index.html#'))) assert.ok(home.includes(`id="${r.split('#')[1]}"`), `no homepage section for ${r}`);
});

test('the About page scripts have no syntax errors', () => {
  const scripts = local.filter(r => r.endsWith('.js'));
  assert.equal(scripts.length, 3);
  for (const r of scripts) execFileSync(process.execPath, ['--check', '--input-type=module'], { input: readFileSync(root + r) });
});

test('every picture has a description, and no photo carries location data', () => {
  for (const [tag] of html.matchAll(/<img[^>]*>/g)) assert.match(tag, /alt="[^"]+"/);
  for (const f of readdirSync(root + 'images/about')) {
    const b = readFileSync(root + 'images/about/' + f);
    for (let i = 12; i < b.length - 8;) { const n = b.readUInt32LE(i + 4), id = b.toString('latin1', i, i + 4); assert.ok(id !== 'EXIF' && id !== 'XMP ', `${f} has ${id} data`); i += 8 + n + (n & 1); }
  }
});

test('the pool draws every fish and lane rope it moves', () => {
  const js = readFileSync(root + 'js/about/energy.js', 'utf8');
  const fish = js.match(/const KOI = \[(.*?)\];/s)[1].split('{').length - 1, ropes = js.match(/dents = \[([^\]]*)\]/)[1].split(',').length;
  assert.equal(Number(js.match(/uFish\[(\d+)\];/)[1]), fish); assert.match(js, new RegExp(`uFish: \\{ value: Array\\.from\\(\\{ length: ${fish} \\}`)); assert.ok(js.includes(`i<${fish};i++){ vec4 f=uFish[i]`));
  assert.equal(Number(js.match(/uRope\[(\d+)\],/)[1]), ropes); assert.equal(js.split(`for(int i=0;i<${ropes};i++)`).length - 1, 2);
});
