// Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = f => readFileSync(root + f, 'utf8');
const html = read('tech.html');
const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
const local = refs.filter(r => !/^(https?:|mailto:|#)/.test(r));
const scripts = ['js/projects/', 'js/projects/demos/'].flatMap(d => readdirSync(root + d).filter(f => f.endsWith('.js')).map(f => d + f));
const { DATA } = await import('data:text/javascript,' + encodeURIComponent(read('js/projects/data.js')));
const ids = DATA.map(p => p.id);

test('every local link and file on the Projects page exists', () => {
  assert.ok(local.length > 5);
  for (const r of local) { assert.ok(!r.includes('..'), `points outside the site: ${r}`); assert.ok(existsSync(root + r.split(/[?#]/)[0]), `missing: ${r}`); }
  const home = read('index.html');
  for (const r of local.filter(r => r.startsWith('index.html#'))) assert.ok(home.includes(`id="${r.split('#')[1]}"`), `no homepage section for ${r}`);
});

test('every #link on the Projects page leads to a section or a project', () => {
  for (const r of refs.filter(r => r.startsWith('#'))) assert.ok(ids.includes(r.slice(1)) || html.includes(`id="${r.slice(1)}"`), `nothing at ${r}`);
});

test('the scripts have no syntax errors, and every file they load exists', () => {
  assert.ok(scripts.length >= 10);
  for (const f of scripts) {
    const js = read(f);
    execFileSync(process.execPath, ['--check', '--input-type=module'], { input: js });
    for (const [, r] of js.matchAll(/from '(\.[^']+)'/g)) assert.ok(existsSync(join(root, dirname(f), r)), `${f} loads a missing file: ${r}`);
    for (const [r] of js.matchAll(/images\/projects\/[\w-]+\.\w+/g)) assert.ok(existsSync(root + r), `${f} uses a missing picture: ${r}`);
    assert.ok(!js.includes('../../'), `${f} still points at the prototype`);
  }
});

test('the list written into the page matches the project data', () => {
  const rows = [...html.matchAll(/<li><a href="#([\w-]+)"><b>([^<]+)<\/b><span>([^<]+)<\/span><\/a><\/li>/g)].map(m => m.slice(1));
  assert.deepEqual(rows, DATA.map(p => [p.id, p.name, p.text.split(/(?<=\.)\s/)[0]]));
});

test('every project has a demo, a description of its parts and no repeated id', () => {
  assert.equal(new Set(ids).size, DATA.length);
  /* the names each demo file exports, e.g. { 'game-engine': town, neema } */
  const demos = ['a', 'b', 'c'].flatMap(f => read(`js/projects/demos/${f}.js`).match(/export default \{([^}]*)\}/)[1].split(',').map(k => k.split(':')[0].trim().replace(/['"]/g, ''))).filter(Boolean);
  for (const p of DATA) {
    assert.ok(demos.includes(p.id), `no demo for ${p.id}`);
    assert.ok(p.how && p.text && p.tech.length && p.layers.length >= 2, `${p.id} is missing something`);
  }
});

test('the homepage links straight to real projects', () => {
  const deep = [...read('index.html').matchAll(/href="tech\.html#([\w-]+)"/g)].map(m => m[1]);
  assert.ok(deep.length >= 3);
  for (const id of deep) assert.ok(ids.includes(id), `no project called ${id}`);
});

test('nothing on the page gives away a phone number, or links to the repos that show one', () => {
  const all = html + scripts.map(read).join('\n');
  assert.doesNotMatch(all, /\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/);
  assert.doesNotMatch(all, /nikitahovy\/(Job-Finder|LinkedIn-Bot)/i);
});
