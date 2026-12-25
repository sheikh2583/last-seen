import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const worker = readFileSync(new URL('sw.js', root), 'utf8');
const listed = [.../const FILES = \[([\s\S]*?)];/.exec(worker)?.[1].matchAll(/'([^']+)'/g) ?? []].map(([, file]) => file);

test('the offline copy holds every file the game is made of, and nothing that is missing', () => {
  const sources = readdirSync(new URL('src', root), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/').replace(/^.*\/src\//, 'src/'));
  const pages = ['./', 'index.html', 'crowd.html', 'icon.svg', 'manifest.webmanifest', 'styles/game.css'];
  assert.deepEqual([...listed].sort(), [...pages, ...sources].sort());
});

test('the pages ask for nothing outside this folder', () => {
  for (const file of listed.filter((name) => name !== './')) {
    const text = readFileSync(new URL(file, root), 'utf8');
    const outside = [...text.matchAll(/(?:src|href|url|import|from)\s*[=(:]?\s*["'(]?(https?:)?\/\/[^\s"')]+/g)].map(([found]) => found);
    assert.deepEqual(outside, [], file);
  }
});
