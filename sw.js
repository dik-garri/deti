// Service worker: «Истории из Библии» работают без интернета.
// - Код и тексты историй: сначала сеть (чтобы новые истории появлялись сразу), без сети — из кэша.
// - Картинки и шрифты: сразу из кэша, в фоне обновляются из сети
//   (новая картинка — сразу; перерисованная под тем же именем — со следующего открытия).
// Все тексты сохраняются при установке; картинка сохраняется, когда историю открыли хотя бы раз.
// SHELL_CACHE поднимать при изменении этого файла или списка SHELL.
// MEDIA_CACHE не менять: иначе у всех сотрутся сохранённые картинки.
const SHELL_CACHE = 'bible-kids-shell-v4';
const MEDIA_CACHE = 'bible-kids-media-v1';

const SHELL = [
  './',
  'index.html',
  'assets/styles.css',
  'assets/app.js',
  'assets/view.js',
  'karta/',
  'karta/index.html',
  'karta/style.css',
  'karta/icons.js',
  'karta/app.js',
  'film/',
  'film/index.html',
  'film/style.css',
  'film/film.js',
  'film/lands.js',
  'film/sizes.js',
  'film/road.js',
  'data/stories.js',
  'data/stories-2-3.js',
  'data/stories-7-10.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('bible-kids-') && k !== SHELL_CACHE && k !== MEDIA_CACHE).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

function isMedia(url) {
  return (url.origin === self.location.origin && /\/(images|icons|film\/img)\//.test(url.pathname))
    || url.hostname === 'fonts.googleapis.com'
    || url.hostname === 'fonts.gstatic.com';
}

// cache: 'no-cache' — всегда сверяться с сервером (ETag → быстрый 304, если файл не менялся),
// чтобы новые истории и картинки появлялись сразу после публикации, а не через 10 минут HTTP-кэша GitHub Pages.
async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === 'navigate') {
      // Адреса нет в кэше (например, «karta» без косой черты) — отправить на главную своего вида,
      // а не отдавать чужую index.html: у неё другие относительные пути.
      const scope = self.registration.scope;
      const dir = request.url.slice(scope.length).split(/[/?#]/)[0];
      const home = scope + (dir && await cache.match(`${dir}/index.html`) ? `${dir}/` : '');
      if (request.url.split(/[?#]/)[0] !== home) return Response.redirect(home);
    }
    throw err;
  }
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(request);
  const sameOrigin = new URL(request.url).origin === self.location.origin;
  const update = fetch(request, sameOrigin ? { cache: 'no-cache' } : undefined)
    .then((response) => {
      if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  if (cached) {
    event.waitUntil(update);
    return cached;
  }
  const response = await update;
  return response || Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (isMedia(url)) {
    event.respondWith(staleWhileRevalidate(request, event));
  } else if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(request));
  }
});
