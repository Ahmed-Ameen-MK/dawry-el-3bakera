// sw.js — يقدّم الملفات المخزّنة على الجهاز
// الصفحات والأكواد: الشبكة أولاً (حتى تصل التحديثات) ثم النسخة المخزّنة عند انقطاع الإنترنت
// الصور والأصوات والفيديو والخطوط: المخزّن أولاً مع تحديثه في الخلفية
const NAME = 'dawry-app-v1';
const CDN = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const MEDIA = /\.(png|jpe?g|webp|gif|svg|mp4|webm|mp3|ogg|wav|woff2?|ttf)$/i;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('dawry-app-') && k !== NAME).map(k => caches.delete(k)));
  await self.clients.claim();
})()));

async function fromCache(cache, req) {
  let hit = await cache.match(req.url);
  if (!hit && req.mode === 'navigate') {
    // /match و /match.html نفس الصفحة
    const u = new URL(req.url);
    u.hash = ''; u.search = '';
    const alt = u.pathname.endsWith('.html') ? u.href.slice(0, -5) : u.href + '.html';
    hit = (await cache.match(u.href)) || (await cache.match(alt));
  }
  return hit;
}

// الفيديو يطلب أجزاء (Range) فنقتطعها من النسخة المخزّنة
async function slice(res, range) {
  const m = /bytes=(\d+)-(\d*)/.exec(range);
  if (!m) return res;
  const blob = await res.blob();
  const start = +m[1], end = m[2] ? Math.min(+m[2], blob.size - 1) : blob.size - 1;
  return new Response(blob.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': res.headers.get('Content-Type') || 'video/mp4',
    'Content-Range': `bytes ${start}-${end}/${blob.size}`,
    'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same && !CDN.includes(url.hostname)) return;          // Supabase وغيرها لا تُلمس
  if (same && /^\/(api|admin)\//.test(url.pathname)) return;

  e.respondWith((async () => {
    const cache = await caches.open(NAME);
    const hit = await fromCache(cache, req);
    const range = req.headers.get('range');
    if (MEDIA.test(url.pathname) || !same) {
      if (hit) return range ? slice(hit, range) : hit;
      const res = await fetch(req);
      if (res.status === 200 || res.type === 'opaque') cache.put(req.url, res.clone());
      return res;
    }
    try {
      const res = await fetch(req);
      if (hit && res.ok && !res.redirected) cache.put(req.url, res.clone());
      return res;
    } catch (err) {
      if (hit) return hit;
      throw err;
    }
  })());
});
