/* ══ xo-api.js — اتصال Supabase لإكس أو ══
   • RPC: البحث عن خصم، حركة، نبضة، إلغاء البحث
   • Realtime على صف المباراة في جدول xo (الحركات تصل لحظياً)
   • نبضة كل ~2 ثانية (xo_beat) لكشف الانقطاع — وهي ترجع الصف أيضاً كنسخة احتياطية لو تعطل الـ Realtime
   • عدّاد الحركة يعتمد على ساعة السيرفر (xo_now)
   يعتمد على /js/core.js (SB_URL, RT_URL, sbFetch) */
const XoApi = (() => {
  const BEAT_MS = 2000;
  let gameId = null, myId = null;
  let onRow = () => {}, onNet = () => {};
  let ws = null, wsPing = null, reconnectTimer = null, wsRef = 1, wantWs = false, wsOpenedOnce = false;
  let beatWorker = null, beatTimer = null, beatBusy = false, fails = 0;
  let srvOff = 0, clockOk = false;                                   // فرق ساعة السيرفر عن ساعة الجهاز (ms)

  async function rpc(fn, args, retries = 1) {
    const r = await sbFetch('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(args) }, retries);
    if (!r) return { ok: false, error: 'network' };
    if (r.__error) return { ok: false, error: r.message || 'error' };
    return { ok: true, row: r };
  }

  // ───────── Realtime ─────────
  function topic() { return 'realtime:public:xo:id=eq.' + gameId; }
  function join() {
    if (!ws || ws.readyState !== 1 || !gameId) return;
    ws.send(JSON.stringify({
      topic: topic(), event: 'phx_join', ref: String(wsRef++),
      payload: { config: { broadcast: { self: false }, presence: { key: '' },
        postgres_changes: [{ event: 'UPDATE', schema: 'public', table: 'xo', filter: 'id=eq.' + gameId }] } }
    }));
  }
  function wsConnect() {
    if (!wantWs) return;
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    ws = new WebSocket(RT_URL);
    const reopened = wsOpenedOnce;
    ws.onopen = () => {
      wsOpenedOnce = true;
      clearInterval(wsPing);
      wsPing = setInterval(() => {
        if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(wsRef++) }));
      }, 25000);
      join();
      if (reopened) beatOnce();            // بعد انقطاع الـ socket: مزامنة فورية
    };
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        const d = msg.payload && msg.payload.data;
        if (d && d.type === 'UPDATE' && d.record && msg.topic === topic()) onRow(d.record, 'realtime');
      } catch (err) {}
    };
    ws.onclose = () => { clearInterval(wsPing); if (wantWs) { clearTimeout(reconnectTimer); reconnectTimer = setTimeout(wsConnect, 1500); } };
    ws.onerror = () => { try { ws.close(); } catch (e) {} };
  }

  // ───────── النبضات ─────────
  async function beatOnce() {
    if (!gameId || beatBusy) return;
    beatBusy = true;
    const t0 = performance.now();
    const r = await rpc('xo_beat', { p_game: gameId, p_player: myId }, 0);
    beatBusy = false;
    if (!gameId) return;
    if (r.ok) { fails = 0; onNet({ ok: true, ms: Math.round(performance.now() - t0) }); onRow(r.row, 'beat'); }
    else { fails++; onNet({ ok: false, fails, error: r.error }); }
  }
  function startBeat() {
    stopBeat();
    try {
      // Worker: لا يتباطأ مؤقته عندما تكون التبويبة في الخلفية
      const blob = new Blob(['setInterval(function(){postMessage(1)},' + BEAT_MS + ')'], { type: 'text/javascript' });
      beatWorker = new Worker(URL.createObjectURL(blob));
      beatWorker.onmessage = beatOnce;
    } catch (e) { beatTimer = setInterval(beatOnce, BEAT_MS); }
    beatOnce();
  }
  function stopBeat() {
    if (beatWorker) { beatWorker.terminate(); beatWorker = null; }
    clearInterval(beatTimer); beatTimer = null;
  }

  // يحوّل طابع PostgREST إلى ms (يتعامل مع الميكروثواني وغياب المنطقة الزمنية)
  function parseTs(t) {
    if (!t) return NaN;
    t = String(t).replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1');
    if (!/(Z|[+-]\d\d(:?\d\d)?)$/.test(t)) t += 'Z';
    return Date.parse(t);
  }
  async function syncClock() {
    const t0 = Date.now();
    const r = await rpc('xo_now', {}, 1);
    const t1 = Date.now();
    if (r.ok && typeof r.row === 'string') { const s = parseTs(r.row); if (!isNaN(s)) { srvOff = s - (t0 + t1) / 2; clockOk = true; } }
  }

  return {
    init(userId, rowHandler, netHandler) { myId = Number(userId); onRow = rowHandler; onNet = netHandler; },
    findOrCreate() { return rpc('xo_find_or_create', { p_player: myId }); },
    cancelSearch(id) { return rpc('xo_cancel_search', { p_game: id, p_player: myId }); },
    move(cell) { return rpc('xo_move', { p_game: gameId, p_player: myId, p_cell: cell }); },
    async fetchRow(id) {
      const r = await sbFetch('/rest/v1/xo?id=eq.' + (id || gameId) + '&select=*', { method: 'GET' }, 1);
      return Array.isArray(r) && r[0] ? r[0] : null;
    },
    async findMine() {      // مباراة جارية للاعب (استئناف بعد إعادة التحميل)
      const r = await sbFetch('/rest/v1/xo?status=eq.active&or=(p1_id.eq.' + myId + ',p2_id.eq.' + myId + ')&select=*&order=created_at.desc&limit=1', { method: 'GET' }, 1);
      return Array.isArray(r) && r[0] ? r[0] : null;
    },
    parseTs,
    serverNow: () => Date.now() + srvOff,
    clockReady: () => clockOk,
    attach(id) { gameId = id; clockOk = false; wantWs = true; wsConnect(); join(); startBeat(); syncClock(); },
    detach() { stopBeat(); wantWs = false; gameId = null; clearTimeout(reconnectTimer); clearInterval(wsPing); if (ws) { try { ws.close(); } catch (e) {} ws = null; } },
    gameId: () => gameId
  };
})();
