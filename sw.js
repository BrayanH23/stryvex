const VERSION = '1.17.0';

const CACHE_PREFIX = 'forge-app-';

const CACHE_NAME = CACHE_PREFIX + VERSION;

const ROOT = self.registration.scope;

const APP_FILES = [
  './',
  './index.html',
  './manifest.json',

  './src/main.js',
  './src/dashboard.css',
  './src/guides.js',
  './src/trainingDay.js',
  './src/insights.js',
  './src/rooms.css',
  './icons/stryvex.svg',
  './src/style.css',
  './src/program.js',
  './src/trainingWeek.js',
  './src/db.js',
  './src/workout.js',
  './src/restTimer.js',
  './src/backup.js',
  './src/progression.js',
  './src/performance.js',
  './src/progressSpotlight.js',
  './src/recovery.js',
  './src/cardio.js',
  './src/physique.js',
  './src/coach.js',
  './src/coachingReport.js',
  './src/weeklyReview.js',
  './src/nutrition.js',
  './src/nutritionModel.js',
  './src/nutritionWidget.js',
  './widgets/index.html',
  './widgets/STRYVEX-Nutrition.js',
  './src/nutritionSearch.js',
  './src/commonFoods.js',
  './src/genericFoodSearch.js',
  './src/cnfData.js',
  './src/nutritionTypos.js',
  './src/restaurantNutrition.js',
  './src/restaurantMenus.js',
  './src/vendor/nutritionScanner.js',

  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

// Keep first install usable if an optional clip fails to download.
const MEDIA_FILES = [
  'inter.woff2', 'display.woff2', 'credits.txt',
  ...[1,3,14,17,18,23].map(id => `cover-${id}.webp`),
  ...[26,52,85,109,113,182,193,223,225,227,229,241,244,245,299,304,
    311,343,346,381,449,490,546,575,595,596,674,742,763,767,800,835].map(id => `${id}.webp`),
  ...[80,96,98,155,180,184,185,189,194,200,224,227,233,236,245,248].map(id => `${id}.mp4`),
].map(name => './media/' + name);

const APP_URLS = APP_FILES.map(
  path => new URL(path, ROOT).href
);

const MEDIA_URLS = MEDIA_FILES.map(path => new URL(path, ROOT).href);

// INSTALL
// Save all required application files.

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(
        CACHE_NAME
      );

      await cache.addAll(
        APP_URLS.map(url =>
          new Request(url, {
            cache: 'reload',
          })
        )
      );

      await Promise.allSettled(MEDIA_URLS.map(url => cache.add(new Request(url, {cache: 'reload'}))));

      console.log(
        'STRYVEX offline files installed:',
        VERSION
      );
    })()
  );
});

// ACTIVATE
// Remove outdated STRYVEX application caches.

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith(CACHE_PREFIX) &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();

      console.log(
        'STRYVEX service worker active:',
        VERSION
      );
    })()
  );
});

// FETCH
// Serve the installed application files
// from the current version's cache.

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  if (!url.href.startsWith(ROOT)) {
    return;
  }

  // Widget setup is a separate page, not a route of the app shell.
  const widgetRoot = new URL('./widgets/', ROOT);
  if (request.mode === 'navigate' && url.pathname.startsWith(widgetRoot.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const asset = url.pathname === widgetRoot.pathname ? new URL('index.html', widgetRoot) : url;
      return (await cache.match(asset.href, {ignoreSearch:true})) || fetch(request);
    })());
    return;
  }

  // Serve the full cached file to the guide (including after an offline restart).
  if (MEDIA_URLS.includes(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(url.href);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.status === 200) {
        try { await cache.put(url.href, response.clone()); } catch { /* Storage full */ }
      }
      return response;
    })());
    return;
  }

  // Application navigation.

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(
          CACHE_NAME
        );

        const page = await cache.match(
          new URL('./index.html', ROOT).href
        );

        return page || fetch(request);
      })()
    );

    return;
  }

  // Normalize query strings on known files.

  const cleanUrl = new URL(request.url);

  cleanUrl.search = '';
  cleanUrl.hash = '';

  if (!APP_URLS.includes(cleanUrl.href)) {
    return;
  }

  // Application assets.

  event.respondWith(
    (async () => {
      const cache = await caches.open(
        CACHE_NAME
      );

      const cached = await cache.match(
        cleanUrl.href
      );

      if (cached) {
        return cached;
      }

      return fetch(request);
    })()
  );
});
