// Run with: node --test tests/homepage.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const html = readFileSync(root + 'index.html', 'utf8');
const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
const local = refs.filter(r => !/^(https?:|mailto:|#)/.test(r));

test('every local link and file on the homepage exists', () => {
  assert.ok(local.length > 5);
  for (const r of local) assert.ok(existsSync(root + r.split(/[?#]/)[0]), `missing: ${r}`);
});

test('every #link has a matching section', () => {
  for (const r of refs.filter(r => r.startsWith('#'))) assert.ok(html.includes(`id="${r.slice(1)}"`), `no section for ${r}`);
});

test('the homepage scripts have no syntax errors', () => {
  const scripts = local.filter(r => r.endsWith('.js'));
  assert.equal(scripts.length, 3);
  for (const r of scripts) execFileSync(process.execPath, ['--check', root + r]);
});

test('the link preview image is a 1200 x 630 JPEG at the address the page gives', () => {
  const name = html.match(/og:image" content="https:\/\/[^/]+\/([^"]+)"/)[1], b = readFileSync(root + name);
  let i = 2; while (!(b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2)) i += 2 + b.readUInt16BE(i + 2);
  assert.deepEqual([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], [1200, 630]);
});

test('the page starts in mono and shares as nikitah.dev', () => {
  assert.match(html, /const START = 'mono';/);
  assert.match(html, /^\s*mono: \[/m);
  assert.match(html, /og:url" content="https:\/\/nikitah\.dev\/"/);
  assert.match(html, /og:image" content="https:\/\/nikitah\.dev\//);
});

test('the public resume has no phone number', () => {
  const b = readFileSync(root + local.find(r => r.endsWith('.pdf'))), raw = b.toString('latin1');
  let text = '', pages = 0;
  for (const m of raw.matchAll(/stream\r?\n/g)) {
    if (raw.slice(m.index - 3, m.index) === 'end') continue;
    const start = m.index + m[0].length, end = raw.indexOf('endstream', start);
    let s; try { s = inflateSync(b.subarray(start, end), { finishFlush: 2 }).toString('latin1'); } catch { continue; }
    if (!/\bBT\b[\s\S]*\bTJ\b/.test(s)) continue;
    pages++;
    /* join the pieces of each text run, dropping the spacing numbers between them */
    for (const run of s.matchAll(/\[((?:\((?:\\.|[^\\)])*\)|[^\]])*)\]\s*TJ/g)) text += [...run[1].matchAll(/\(((?:\\.|[^\\)])*)\)/g)].map(x => x[1].replace(/\\050/g, '(').replace(/\\051/g, ')')).join('') + ' ';
  }
  assert.ok(pages > 0 && text.includes('purdue.edu'), 'could not read the resume text');
  assert.doesNotMatch(text, /\d{3}\D{0,3}\d{3}\D{0,2}\d{4}/);
});
