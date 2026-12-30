// Modo sem internet. A lista de arquivos e a versão são preenchidas no build
// (ver vite.config.ts). Uma versão nova só assume quando o app é fechado e
// aberto de novo, para nada mudar no meio de uma narração.
const CACHE = 'vdj-app-__VERSION__';
const FILES = __FILES__;
const OUTSIDE = 'vdj-externos';
const OUTSIDE_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'upload.wikimedia.org', 'thumb.wikimedia.org'];
const NETWORK_WAIT = 4000; // internet de estádio: não esperar para sempre

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('vdj-app-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function page(request) {
  const saved = () => caches.match('/index.html', { cacheName: CACHE });
  try {
    return await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('lenta')), NETWORK_WAIT)),
    ]);
  } catch (error) {
    const cached = await saved();
    if (cached) return cached;
    return fetch(request);
  }
}

// Escudos e fontes: guarda na primeira vez que aparecem.
async function outside(request) {
  const cache = await caches.open(OUTSIDE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') event.respondWith(page(request));
    else if (url.pathname.startsWith('/escudos/')) event.respondWith(outside(request));
    else event.respondWith(caches.match(request, { cacheName: CACHE }).then(hit => hit || fetch(request)));
    return;
  }

  const logo = url.pathname.startsWith('/storage/v1/object/public/');
  const asset = ['image', 'style', 'font'].includes(request.destination);
  if (asset && (logo || OUTSIDE_HOSTS.includes(url.hostname))) event.respondWith(outside(request));
});
