// loader.js — تخزين ملفات الموقع على الجهاز (Cache API) حتى تُستدعى بسرعة
const AppCache = (() => {
  // نفس الاسم المستخدم في sw.js — غيّر الرقم في الملفين لإجبار إعادة التحميل
  const NAME = 'dawry-app-v1';
  const supported = 'caches' in window && 'serviceWorker' in navigator;

  async function register() {
    if (!supported) return;
    try {
      // النطاق '/' يحتاج ترويسة Service-Worker-Allowed (مضافة في vercel.json)
      await navigator.serviceWorker.register('sw.js', { scope: '../' });
    } catch (e) {
      try { await navigator.serviceWorker.register('sw.js'); } catch (e2) { console.warn(e2); }
    }
  }

  async function save(cache, url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status + ' ' + url);
    // الرابط المُحوَّل (cleanUrls) لا يصلح للتصفح كما هو، فنعيد بناء الرد
    const clean = res.redirected ? new Response(await res.blob(), { headers: res.headers }) : res;
    if (res.redirected) await cache.put(res.url, clean.clone());
    await cache.put(url, clean);
  }

  // يرجع فوراً لو كل الملفات موجودة، وإلا يحمّل الناقص فقط
  async function download(onProgress) {
    if (!supported) return;
    const list = await (await fetch('assets.json', { cache: 'no-cache' })).json();
    const cache = await caches.open(NAME);
    const missing = [];
    for (const u of list) if (!(await cache.match(u))) missing.push(u);
    if (!missing.length) return;
    let done = 0;
    const queue = [...missing];
    const worker = async () => {
      while (queue.length) {
        const u = queue.shift();
        try { await save(cache, u); } catch (e) { console.warn('تعذّر تخزين', e.message); }
        onProgress(++done, missing.length);
      }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
  }

  const clear = () => supported ? caches.delete(NAME) : Promise.resolve();
  return { register, download, clear };
})();
