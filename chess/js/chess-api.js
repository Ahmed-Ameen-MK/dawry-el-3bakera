/* ══ chess-api.js — اتصال Supabase للشطرنج ══
   • RPC: البحث عن خصم، نقلة، استسلام، تعادل، نبضة
   • Realtime على صف المباراة في جدول chess (النقلات تصل لحظياً)
   • مهلة الدور 60 ث: عدّاد يعتمد على ساعة السيرفر (chess_now) + رسائل chess_say
   • نبضة كل ثانية (chess_beat) لكشف الانقطاع — وهي ترجع الصف أيضاً كنسخة احتياطية لو تعطل الـ Realtime
   يعتمد على /js/core.js (SB_URL, RT_URL, sbFetch) */
const CxApi = (() => {
  let gameId = null, myId = null;
  let onRow = () => {}, onNet = () => {};
  let ws = null, wsPing = null, reconnectTimer = null, wsRef = 1, wantWs = false;
  let beatWorker = null, beatTimer = null, beatBusy = false, fails = 0;
  let srvOff = 0, clockOk = false;                                   // فرق ساعة السيرفر عن ساعة الجهاز (ms)

  async function rpc(fn, args, retries = 1) {
    const r = await sbFetch('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(args) }, retries);
    if (!r) return { ok: false, error: 'network' };
    if (r.__error) return { ok: false, error: r.message || 'error' };
    return { ok: true, row: r };
  }

  // ───────── Realtime ─────────
  function topic() { return 'realtime:public:chess:id=eq.' + gameId; }
  function join() {
    if (!ws || ws.readyState !== 1 || !gameId) return;
    ws.send(JSON.stringify({
      topic: topic(), event: 'phx_join', ref: String(wsRef++),
      payload: { config: { broadcast: { self: false }, presence: { key: '' },
        postgres_changes: [{ event: 'UPDATE', schema: 'public', table: 'chess', filter: 'id=eq.' + gameId }] } }
    }));
  }
  function wsConnect() {
    if (!wantWs) return;
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    ws = new WebSocket(RT_URL);
    let reopened = !!wsConnect._opened;
    ws.onopen = () => {
      wsConnect._opened = true;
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
    const r = await rpc('chess_beat', { p_game: gameId, p_player: myId }, 0);
    beatBusy = false;
    if (!gameId) return;
    if (r.ok) { fails = 0; onNet({ ok: true, ms: Math.round(performance.now() - t0) }); onRow(r.row, 'beat'); }
    else { fails++; onNet({ ok: false, fails, error: r.error }); }
  }
  function startBeat() {
    stopBeat();
    try {
      // Worker: لا يتباطأ مؤقته عندما تكون التبويبة في الخلفية
      const blob = new Blob(['setInterval(function(){postMessage(1)},1000)'], { type: 'text/javascript' });
      beatWorker = new Worker(URL.createObjectURL(blob));
      beatWorker.onmessage = beatOnce;
    } catch (e) { beatTimer = setInterval(beatOnce, 1000); }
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
    const r = await rpc('chess_now', {}, 1);
    const t1 = Date.now();
    if (r.ok && typeof r.row === 'string') { const s = parseTs(r.row); if (!isNaN(s)) { srvOff = s - (t0 + t1) / 2; clockOk = true; } }
  }

  return {
    init(userId, rowHandler, netHandler) { myId = Number(userId); onRow = rowHandler; onNet = netHandler; },
    findOrCreate(name) { return rpc('chess_find_or_create', { p_player: myId, p_name: name }); },
    cancelSearch(id) { return rpc('chess_cancel_search', { p_game: id, p_player: myId }); },
    move(m, fen, over) {
      return rpc('chess_move', { p_game: gameId, p_player: myId, p_from: m.from, p_to: m.to,
        p_promotion: m.promotion || null, p_san: m.san, p_fen: fen, p_over: over || null });
    },
    say(text) { return rpc('chess_say', { p_game: gameId, p_player: myId, p_text: text }); },
    async fetchRow(id) {
      const r = await sbFetch('/rest/v1/chess?id=eq.' + (id || gameId) + '&select=*', { method: 'GET' }, 1);
      return Array.isArray(r) && r[0] ? r[0] : null;
    },
    parseTs,
    serverNow: () => Date.now() + srvOff,
    clockReady: () => clockOk,
    resign() { return rpc('chess_resign', { p_game: gameId, p_player: myId }); },
    draw(action) { return rpc('chess_draw', { p_game: gameId, p_player: myId, p_action: action }); },
    attach(id) { gameId = id; clockOk = false; wantWs = true; wsConnect(); join(); startBeat(); syncClock(); },
    detach() { stopBeat(); wantWs = false; gameId = null; clearTimeout(reconnectTimer); clearInterval(wsPing); if (ws) { try { ws.close(); } catch (e) {} ws = null; } },
    beatNow: beatOnce,
    gameId: () => gameId
  };
})();
