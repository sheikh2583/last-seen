/**
 * Copies what the game needs into dist/ and stamps the offline worker with a hash of it: `npm run build`.
 * Nothing is compiled; dist/ holds the same files as the repository, less the tests and tools.
 */
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

/**
 * @param {string} [target]
 * @returns {{target: string, version: string, files: string[]}}
 */
export function buildPages(target = join(root, 'dist')) {
  const worker = readFileSync(join(root, 'sw.js'), 'utf8');
  const list = /const FILES = \[([\s\S]*?)];/.exec(worker)?.[1] ?? '';
  const files = [...list.matchAll(/'([^']+)'/g)].map(([, file]) => file).filter((file) => file !== './');
  if (!files.length) throw new Error('sw.js has no list of files');

  rmSync(target, { recursive: true, force: true });
  const hash = createHash('sha256').update(worker);
  for (const file of files) {
    hash.update(readFileSync(join(root, file)));
    mkdirSync(dirname(join(target, file)), { recursive: true });
    cpSync(join(root, file), join(target, file));
  }
  const version = hash.digest('hex').slice(0, 10);
  const stamped = worker.replace('const VERSION = \'source\'', `const VERSION = '${version}'`);
  if (stamped === worker) throw new Error('sw.js has no version to replace');
  writeFileSync(join(target, 'sw.js'), stamped);
  cpSync(join(root, 'LICENSE'), join(target, 'LICENSE'));
  // GitHub Pages would otherwise run the files through its own site builder.
  writeFileSync(join(target, '.nojekyll'), '');
  return { target, version, files };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { target, version, files } = buildPages();
  console.log(`${files.length} files, version ${version}, in ${target}`);
}
