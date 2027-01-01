// Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = f => readFileSync(root + f, 'utf8');
const html = read('photography.html');
const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
const local = refs.filter(r => !/^(https?:|mailto:|#)/.test(r));
const scripts = readdirSync(root + 'js/photos').filter(f => f.endsWith('.js'));
const rows = [...html.matchAll(/<li><a [^>]*data-id="([\w-]+)"[^>]*>(.*?)<\/a><\/li>/gs)].map(m => ({ id: m[1], body: m[2] }));
const ids = rows.map(r => r.id);

test('every local link and file on the Photos page exists', () => {
  assert.ok(local.length > 70);
  for (const r of local) assert.ok(existsSync(root + r.split(/[?#]/)[0]), `missing: ${r}`);
  const home = read('index.html');
  for (const r of local.filter(r => r.startsWith('index.html#'))) assert.ok(home.includes(`id="${r.split('#')[1]}"`), `no homepage section for ${r}`);
});

test('every photo has a name, a time, a place, a description and all its sizes', () => {
  assert.equal(rows.length, 35);
  assert.equal(new Set(ids).size, rows.length);
  for (const { id, body } of rows) {
    assert.match(body, /alt="[^"]{12,}"/, `${id} has no description`);
    assert.match(body, /<b>[^<]+<\/b>/, `${id} has no name`);
    assert.match(body, /<span>\d{1,2}:\d\d [AP]M, [^<]+ \d{4}<\/span>/, `${id} has no time and place`);
    for (const s of ['s', 'm', 'l']) assert.ok(existsSync(`${root}images/photos/${id}-${s}.webp`), `missing size ${s} of ${id}`);
  }
});

test('the photos run in clock order, with the hours after midnight last', () => {
  const mins = rows.map(({ body }) => { const [, h, m, p] = body.match(/<span>(\d+):(\d\d) ([AP])M/); const t = (h % 12 + (p === 'P' ? 12 : 0)) * 60 + +m; return t < 300 ? t + 1440 : t; });
  assert.deepEqual(mins, [...mins].sort((a, b) => a - b));
});

test('the scripts have no syntax errors and only use photos that are on the page', () => {
  assert.deepEqual(scripts.sort(), ['day.js', 'extra.js', 'main.js', 'room.js', 'table.js']);
  for (const f of scripts) execFileSync(process.execPath, ['--check', '--input-type=module'], { input: read('js/photos/' + f) });
  const used = [...read('js/photos/day.js').matchAll(/\bp: \[([^\]]+)\]/g)].flatMap(m => m[1].split(',').map(s => s.trim().replace(/'/g, '')));
  const raw = read('js/photos/room.js').match(/const RAW = \[([^\]]+)\]/)[1].split(',').map(s => s.trim().replace(/'/g, ''));
  assert.ok(used.length > 20); assert.equal(raw.length, 6);
  for (const id of [...used, ...raw]) assert.ok(ids.includes(id), `${id} is not in the page's list`);
});

test('the page opens on the desk, and the two extras load only when someone picks them', () => {
  const main = read('js/photos/main.js');
  assert.ok(!/^import /m.test(main), 'main.js should load everything on demand');
  assert.match(html, /<h1>Photos<\/h1>/);
  assert.ok(html.indexOf('id="all"') < html.indexOf('class="extras"'), 'the photos come first');
  const offered = [...html.match(/<p class="more">.*?<\/p>/s)[0].matchAll(/href="(#[\w-]+)"/g)].map(m => m[1]), known = [...main.match(/const EXTRA = \{([^}]+)\}/)[1].matchAll(/'(#[\w-]+)'/g)].map(m => m[1]);
  assert.deepEqual(offered, known);
  for (const f of scripts) for (const [, id] of read('js/photos/' + f).matchAll(/\$\('#([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), `${f} looks for #${id}, which is not on the page`);
});

test('no photo carries hidden data such as the exact place it was taken', () => {
  for (const f of readdirSync(root + 'images/photos').filter(f => f.endsWith('.webp'))) {
    const b = readFileSync(`${root}images/photos/${f}`);
    assert.equal(b.toString('latin1', 0, 4), 'RIFF', f);
    for (let i = 12; i + 8 <= b.length;) { const kind = b.toString('latin1', i, i + 4), n = b.readUInt32LE(i + 4); assert.ok(!['EXIF', 'XMP '].includes(kind), `${f} still has ${kind.trim()} data`); i += 8 + n + (n & 1); }
  }
});

test('photos stay light enough to load quickly', () => {
  for (const id of ids) { assert.ok(statSync(`${root}images/photos/${id}-l.webp`).size < 2.5e6, `${id} is too heavy`); assert.ok(statSync(`${root}images/photos/${id}-s.webp`).size < 1.2e5, `${id} preview is too heavy`); }
});

test('the old Contact page is gone and its address leads to the homepage section', () => {
  assert.ok(!existsSync(root + 'contact.html'));
  assert.ok(JSON.parse(read('vercel.json')).redirects.some(r => r.source === '/contact' && r.destination === '/#touch'));
  assert.ok(read('index.html').includes('id="touch"'));
  for (const f of ['index.html', 'about.html', 'tech.html', 'photography.html']) assert.ok(!read(f).includes('contact.html'), `${f} still links to the old Contact page`);
});
