const CACHE_NAME = 'wasatiah-salabiy-v13-wasatiyyah-infaq-v2';
const CORE_ASSETS = [
  './images/qr-infaq-duitnow.jpg',
  './',
  './index.html',
  './styles.css',
  './app.js',
  './data.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './images/hero-bg.jpg',
  './images/hero-bg-dark.jpg',
  './images/hero-frontpage.jpg',
  './images/hero-frontpage-dark.jpg',
'./images/section-portal-masjid.jpg',
  './images/section-portal-masjid.webp',
  './images/sidebar-aura-dark.svg',
  './images/sidebar-aura-light.svg',
  './images/sidebar-shamsah-aura.svg',
  './images/cover-wasatiyyah.png',
  './images/infografik-01.svg',
  './images/infografik-02.svg',
  './images/infografik-03.svg',
  './images/infografik-04.svg',
  './images/infografik-05.svg',
  './images/infografik-06.svg',
  './images/infografik-07.svg',
  './images/infografik-08.svg',
  './images/infografik-09.svg',
  './fonts/amiri-arabic-400.woff2',
  './fonts/amiri-arabic-700.woff2',
  './fonts/amiri-latin-400.woff2',
  './fonts/amiri-latin-700.woff2',
  './fonts/amiri-quran.ttf',
  './Gagasan_Ummah_Fadhilah_Kuasa_Nasional_dan_PBI.pdf',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.headers.has('range') || /\.mp3(\?|$)/i.test(event.request.url)) return;
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  const isCoreTextAsset = url.origin === self.location.origin && (
    url.pathname.endsWith('/') ||
    /\.(html|js|css|json)$/i.test(url.pathname)
  );

  if (isCoreTextAsset) {
    event.respondWith(
      fetch(event.request).then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return resp;
      }).catch(() => caches.match(event.request, { ignoreSearch: true }))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      const networkFetch = fetch(event.request).then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return resp;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});
