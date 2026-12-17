const CACHE_NAME = 'food-tracker-shell-v9';
const APP_SHELL = [
    './',
    './index.html',
    './style.css',
    './index.js',
    './firebase.js',
    './tracker-domain.js',
    './tracker-offline.js',
    './manifest.json',
    './assets/food-tracker-icon.svg'
];
const SHELL_URLS = new Set(APP_SHELL.map(path => new URL(path, self.registration.scope).href));
const INDEX_URL = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll([...SHELL_URLS]))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys
                .filter(key => key === 'food-tracker-cache-v2' || key.startsWith('food-tracker-shell-') && key !== CACHE_NAME)
                .map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const request = event.request;
    const requestUrl = new URL(request.url);
    if (request.method !== 'GET' || requestUrl.origin !== self.location.origin) return;

    if (SHELL_URLS.has(request.url)) {
        event.respondWith(
            caches.open(CACHE_NAME)
                .then(async cache => {
                    try {
                        const response = await fetch(request, { cache: 'no-cache' });
                        if (response.ok) await cache.put(request, response.clone());
                        return response;
                    } catch (error) {
                        const cached = await cache.match(request);
                        if (cached) return cached;
                        throw error;
                    }
                })
        );
        return;
    }

    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).catch(() => caches.open(CACHE_NAME)
                .then(cache => cache.match(INDEX_URL)))
        );
    }
});
