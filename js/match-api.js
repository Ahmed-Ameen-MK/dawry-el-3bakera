/* ══ match-api.js — اتصال Supabase للمباراة (جدول matches) ══
   • RPC: بحث/استئناف، إجابة، تقدّم الزمن، استسلام، رسالة، مؤثرات، ادّعاء انقطاع
   • Realtime على صف المباراة (postgres_changes) — كل تغيير يصل لحظياً للاعبين
   • نبضات الاتصال عبر broadcast على نفس القناة (WebSocket فقط — بدون أي fetch)
   • ساعة السيرفر (matches_now) تُزامَن مرة واحدة عند الاتصال/إعادة الاتصال، والعدّاد يُحسب منها
   • fetch واحد فقط عند كل (إعادة) اتصال لمزامنة الصف — وليس استطلاعاً دورياً
   يعتمد على /js/core.js (SB_URL, RT_URL, sbFetch) */
const MxApi = (() => {
  let gameId = null, myId = null;
  let onRow = () => {}, onHb = () => {}, onSec = () => {}, onSock = () => {};
  let ws = null, reconnectTimer = null, wsRef = 1, wantWs = false, everOpen = false;
  let joined = false, joinRef = null;
  let worker = null, secTimer = null, tickN = 0;
  let srvOff = 0, clockOk = false;
  let myRtt = 0, phxRef = null, phxSentAt = 0;

  async function rpc(fn, args, retries = 1) {
    const r = await sbFetch('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(args) }, retries);
    if (!r) return { ok: false, error: 'network' };
    if (r.__error) return { ok: false, error: r.message || 'error' };
    return { ok: true, row: r };
  }
  // نفس الصف الراجع من RPC يُمرَّر للمستمع فوراً (المستمع idempotent، ويتجاهل الأقدم)
  async function rpcRow(fn, args, retries = 1) {
    const r = await rpc(fn, args, retries);
    if (r.ok && r.row && r.row.id && r.row.id === gameId) onRow(r.row, 'rpc');
    return r;
  }

  // ───────── Realtime ─────────
  function topic() { return 'realtime:match:' + gameId; }
  function send(obj) { if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(obj)); return true; } catch (e) {} } return false; }
  function join() {
    if (!ws || ws.readyState !== 1 || !gameId) return;
    joined = false; joinRef = String(wsRef++);
    send({
      topic: topic(), event: 'phx_join', ref: joinRef,
      payload: { config: { broadcast: { self: false }, presence: { key: '' },
        postgres_changes: [{ event: 'UPDATE', schema: 'public', table: 'matches', filter: 'id=eq.' + gameId }] } }
    });
  }
  function wsConnect() {
    if (!wantWs) return;
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    ws = new WebSocket(RT_URL);
    ws.onopen = () => {
      const reopened = everOpen; everOpen = true;
      join();
      onSock({ open: true, reopened });
    };
    ws.onmessage = (e) => {
      let msg; try { msg = JSON.parse(e.data); } catch (err) { return; }
      // ردّ نبضة phoenix → قياس زمن الاستجابة (ms) لأيقونة الواي فاي
      if (msg.topic === 'phoenix' && msg.event === 'phx_reply' && msg.ref === phxRef) {
        myRtt = Math.max(1, Math.round(performance.now() - phxSentAt)); phxRef = null; return;
      }
      if (msg.topic !== topic()) return;
      if (msg.event === 'phx_reply' && msg.ref === joinRef) {
        if (msg.payload && msg.payload.status === 'ok') {
          joined = true;
          syncClock();
          resync();                       // fetch واحد بعد الانضمام (يغطي أي حدث فات أثناء الانقطاع)
        } else { setTimeout(join, 2000); }
        return;
      }
      if (msg.event === 'broadcast' && msg.payload && msg.payload.event === 'hb') {
        const p = msg.payload.payload || {};
        if (Number(p.u) !== myId) onHb(p);
        return;
      }
      const d = msg.payload && msg.payload.data;
      if (d && d.type === 'UPDATE' && d.record) onRow(d.record, 'realtime');
    };
    ws.onclose = () => {
      joined = false; onSock({ open: false });
      if (wantWs) { clearTimeout(reconnectTimer); reconnectTimer = setTimeout(wsConnect, 1500); }
    };
    ws.onerror = () => { try { ws.close(); } catch (e) {} };
  }

  // ───────── نبضة الثانية (Worker: لا يتباطأ عند وجود التبويبة في الخلفية) ─────────
  function secondTick() {
    tickN++;
    if (joined && tickN % 2 === 0) {
      send({ topic: topic(), event: 'broadcast', ref: String(wsRef++),
             payload: { type: 'broadcast', event: 'hb', payload: { u: myId, ms: myRtt } } });
    }
    if (tickN % 5 === 0 && !phxRef && ws && ws.readyState === 1) {   // نبضة phoenix تُبقي الاتصال حياً وتقيس زمن الاستجابة
      phxRef = String(wsRef++); phxSentAt = performance.now();
      send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: phxRef });
    }
    try { onSec(); } catch (e) { console.error(e); }
  }
  function startSec() {
    stopSec();
    try {
      const blob = new Blob(['setInterval(function(){postMessage(1)},1000)'], { type: 'text/javascript' });
      worker = new Worker(URL.createObjectURL(blob));
      worker.onmessage = secondTick;
    } catch (e) { secTimer = setInterval(secondTick, 1000); }
  }
  function stopSec() {
    if (worker) { worker.terminate(); worker = null; }
    clearInterval(secTimer); secTimer = null;
  }

  // ───────── ساعة السيرفر ─────────
  function parseTs(t) {
    if (!t) return NaN;
    t = String(t).replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1');
    if (!/(Z|[+-]\d\d(:?\d\d)?)$/.test(t)) t += 'Z';
    return Date.parse(t);
  }
  async function syncClock() {
    const t0 = Date.now();
    const r = await rpc('matches_now', {}, 1);
    const t1 = Date.now();
    if (r.ok && typeof r.row === 'string') { const s = parseTs(r.row); if (!isNaN(s)) { srvOff = s - (t0 + t1) / 2; clockOk = true; } }
  }
  async function fetchRow(id) {
    const r = await sbFetch('/rest/v1/matches?id=eq.' + (id || gameId) + '&select=*', { method: 'GET' }, 1);
    return Array.isArray(r) && r[0] ? r[0] : null;
  }
  async function resync() {
    const row = await fetchRow();
    if (row && gameId) onRow(row, 'resync');
  }

  return {
    // handlers: { row(record, src), hb({u, ms}), sec(), sock({open, reopened}) }
    init(userId, h) { myId = Number(userId); onRow = h.row || onRow; onHb = h.hb || onHb; onSec = h.sec || onSec; onSock = h.sock || onSock; },

    // ── البحث/الاستئناف ──
    findOrCreate(u) { return rpc('matches_find_or_create', { p_player: myId, p_name: u.name, p_country: u.country || '', p_avatar: u.avatar_url || '', p_level: u.level || 0 }); },
    current() { return rpc('matches_current', { p_player: myId }); },
    cancelSearch(id) { return rpc('matches_cancel_search', { p_game: id, p_player: myId }); },
    cancelSearchKeepalive(id) {            // عند إغلاق الصفحة أثناء البحث
      try {
        fetch(SB_URL + '/rest/v1/rpc/matches_cancel_search', { method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json', 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY },
          body: JSON.stringify({ p_game: id, p_player: myId }) });
      } catch (e) {}
    },

    // ── داخل المباراة ──
    setChain(chain) { return rpcRow('matches_set_chain', { p_game: gameId, p_player: myId, p_chain: chain }); },
    tick() { return rpcRow('matches_tick', { p_game: gameId, p_player: myId }, 0); },
    answer(seq, choice, correct) { return rpcRow('matches_answer', { p_game: gameId, p_player: myId, p_seq: seq, p_choice: choice, p_correct: !!correct }, 2); },
    resign() { return rpcRow('matches_resign', { p_game: gameId, p_player: myId }, 2); },
    claimGone() { return rpcRow('matches_claim_gone', { p_game: gameId, p_player: myId }, 1); },
    say(text) { return rpcRow('matches_say', { p_game: gameId, p_player: myId, p_text: text }); },
    fx(kind, val) { return rpcRow('matches_fx', { p_game: gameId, p_player: myId, p_kind: kind, p_val: val || null }); },

    parseTs,
    serverNow: () => Date.now() + srvOff,
    clockReady: () => clockOk,
    myRtt: () => myRtt,
    attach(id) { gameId = id; clockOk = false; tickN = 0; wantWs = true; wsConnect(); join(); startSec(); syncClock(); },
    detach() {
      stopSec(); wantWs = false; gameId = null; joined = false;
      clearTimeout(reconnectTimer);
      if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    },
    gameId: () => gameId,
    myId: () => myId
  };
})();
