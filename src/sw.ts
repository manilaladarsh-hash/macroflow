// MacroFlow v3.0 service worker (TypeScript -> sw.js): offline-first shell + on-demand CDN cache.
// - App shell, stylesheet, and compiled TypeScript + embedded Rust Wasm bundle: network-first
//   so updates appear immediately when online, falling back to the cached shell when offline.
// - On-demand jsDelivr modules (barcode Wasm ponyfill, ZXing fallback, fflate ZIP import): cache-first.
// - Food database lookups and AI requests are never cached here.

const CACHE = 'macroflow-v3.6';
const SHELL: string[] = [
    './',
    'index.html',
    'styles/app.css',
    'config.js',
    'dist/app.js',
    'data/usda-fdc.json',
    'data/world-nutrients.json',
    'data/global-barcodes.json',
    'manifest.webmanifest',
    'icons/icon.svg',
    'icons/icon-192.png',
    'icons/icon-512.png'
];
const CDN_HOSTS: string[] = [
    'cdn.jsdelivr.net',
    'fastly.jsdelivr.net'
];

const swSelf = self as unknown as ServiceWorkerGlobalScope;

swSelf.addEventListener('install', (event: ExtendableEvent) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then(cache => cache.addAll(SHELL))
            .then(() => swSelf.skipWaiting())
    );
});

swSelf.addEventListener('activate', (event: ExtendableEvent) => {
    event.waitUntil(
        caches
            .keys()
            .then(keys =>
                Promise.all(
                    keys
                        .filter(k => k.startsWith('macroflow-') && k !== CACHE)
                        .map(k => caches.delete(k))
                )
            )
            .then(() => swSelf.clients.claim())
    );
});

async function networkFirst(request: Request): Promise<Response> {
    const cache = await caches.open(CACHE);
    try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
    } catch (err) {
        const cached =
            (await cache.match(request, { ignoreSearch: true })) ||
            (request.mode === 'navigate' ? await cache.match('index.html') : null);
        if (cached) return cached;
        throw err;
    }
}

async function cacheFirst(request: Request): Promise<Response> {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    const response = await fetch(request);
    // Opaque (no-cors) responses are fine to cache for versioned CDN scripts and Wasm binaries.
    if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone());
    }
    return response;
}

// On the very first visit the page may load an on-demand CDN asset before this worker
// controls it, so the page can pass those URLs here to be cached for offline use.
async function precacheCdn(urls: string[]): Promise<void> {
    const cache = await caches.open(CACHE);
    const extraAssets: string[] = [];
    await Promise.all(
        urls.map(async url => {
            try {
                if (
                    !CDN_HOSTS.includes(new URL(url).hostname) ||
                    (await cache.match(url, { ignoreVary: true }))
                ) {
                    return;
                }
                let response: Response;
                try {
                    response = await fetch(url, { mode: 'cors', credentials: 'omit' });
                } catch (_err) {
                    response = await fetch(url, { mode: 'no-cors' });
                }
                if (!response || !(response.ok || response.type === 'opaque')) return;
                if (/text\/css/.test(response.headers.get('content-type') || '')) {
                    const css = await response.clone().text();
                    for (const m of css.matchAll(/url\((['"]?)([^'")]+?\.woff2)\1\)/g)) {
                        if (m[2]) extraAssets.push(new URL(m[2], url).href);
                    }
                }
                await cache.put(url, response);
            } catch (_err) {
                /* skip this file; it is cached the next time it loads */
            }
        })
    );
    if (extraAssets.length) await precacheCdn([...new Set(extraAssets)]);
}

swSelf.addEventListener('message', (event: ExtendableMessageEvent) => {
    const data = (event.data || {}) as { type?: string; urls?: string[] };
    if (data.type === 'precache' && Array.isArray(data.urls)) {
        event.waitUntil(precacheCdn(data.urls.slice(0, 100)));
    }
});

swSelf.addEventListener('fetch', (event: FetchEvent) => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin === swSelf.location.origin) {
        event.respondWith(networkFirst(request));
    } else if (CDN_HOSTS.includes(url.hostname)) {
        event.respondWith(cacheFirst(request));
    }
});
