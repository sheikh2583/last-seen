/**
 * Keeps a copy of the whole game in the browser, so the booth carries on when the Wi-Fi does not.
 * tools/build-pages.js replaces the version with a hash of the files; test/offline.test.js checks the list.
 */
const VERSION = '9ca65713e3';
const CACHE = `last-to-know-${VERSION}`;
const FILES = [
  './',
  'index.html',
  'crowd.html',
  'icon.svg',
  'manifest.webmanifest',
  'styles/game.css',
  'src/app/crowd.js',
  'src/app/link.js',
  'src/app/player.js',
  'src/app/sound.js',
  'src/app/staff.js',
  'src/app/storage.js',
  'src/core/board.js',
  'src/core/config.js',
  'src/core/duel-view.js',
  'src/core/duel.js',
  'src/core/grid.js',
  'src/core/kiosk.js',
  'src/core/layout.js',
  'src/core/names.js',
  'src/core/path.js',
  'src/core/random.js',
  'src/core/scoring.js',
  'src/core/session.js',
  'src/core/view.js',
  'src/view/arena.js',
  'src/view/boards.js',
  'src/view/clouds.js',
  'src/view/frame.js',
  'src/view/hud.js',
  'src/view/lettering.js',
  'src/view/pace.js',
  'src/view/palette.js',
  'src/view/stage.js',
  'src/view/verdict.js',
  'src/view/versus.js',
];

self.addEventListener('install', (event) => {
  // Past the browser's own cache, so one version never mixes with another.
  const fresh = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  const old = (/** @type {string} */ name) => name.startsWith('last-to-know-') && name !== CACHE;
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter(old).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(caches.open(CACHE)
    .then((cache) => cache.match(request, { ignoreSearch: true }))
    .then((kept) => kept ?? fetch(request)));
});
