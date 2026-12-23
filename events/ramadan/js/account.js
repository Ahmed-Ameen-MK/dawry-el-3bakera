// account.js — حساب اللاعب، الجوائز (أعمدة coin و level الموجودة)، وحالة ماتش اليوم
window.Account = (function () {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  let user = read('genius_user', null);
  const key = name => `rmd_${name}_${user ? user.id : 'guest'}`;
  let busy = null;

  async function fetchRow() {
    const r = await sbFetch(`/rest/v1/system?id=eq.${encodeURIComponent(user.id)}&select=coin,level,status,name,avatar_url`, { method: 'GET' });
    return Array.isArray(r) && r[0] ? r[0] : null;
  }
  function remember(row) {
    user = { ...user, ...row };
    write('genius_user', user);
  }

  async function refresh() {
    if (!user) return null;
    const row = await fetchRow();
    if (row) {
      if (row.status === 'blocked') redirectIfBlocked(row);
      remember(row);
    }
    return user;
  }

  // الجوائز تدخل طابوراً أولاً، فلو انقطع النت تُضاف في الزيارة التالية
  function reward(coin, level) {
    if (!user || (!coin && !level)) return Promise.resolve(true);
    const q = read(key('pending'), []);
    q.push({ coin, level });
    write(key('pending'), q);
    return flush();
  }
  function flush() {
    if (busy) return busy.then(() => flush());
    busy = (async () => {
      let q = read(key('pending'), []);
      while (user && q.length) {
        const row = await fetchRow();
        if (!row) return false;
        const next = {
          coin: Math.max(0, (row.coin || 0) + q[0].coin),
          level: Math.max(0, (row.level || 0) + q[0].level)
        };
        const res = await sbFetch(`/rest/v1/system?id=eq.${encodeURIComponent(user.id)}`, { method: 'PATCH', body: JSON.stringify(next) }, 0);
        if (!Array.isArray(res) || !res.length) return false;
        remember(next);
        q = read(key('pending'), []).slice(1);
        write(key('pending'), q);
      }
      return true;
    })().finally(() => { busy = null; });
    return busy;
  }

  // شراء: لا يتم إلا لو الرصيد الحقيقي يكفي والخصم نجح
  async function spend(cost, gainCoin, gainLevel) {
    if (!user || !await flush()) return 'offline';
    const row = await fetchRow();
    if (!row) return 'offline';
    remember(row);
    if ((row.coin || 0) < cost) return 'poor';
    const next = { coin: row.coin - cost + gainCoin, level: (row.level || 0) + gainLevel };
    const res = await sbFetch(`/rest/v1/system?id=eq.${encodeURIComponent(user.id)}`, { method: 'PATCH', body: JSON.stringify(next) }, 0);
    if (!Array.isArray(res) || !res.length) return 'offline';
    remember(next);
    return 'ok';
  }

  // أسئلة لم يرها اللاعب
  function pick(name, pool, count) {
    let seen = read(key('seen_' + name), []);
    let free = pool.map((_, i) => i).filter(i => !seen.includes(i));
    if (free.length < count) { seen = []; free = pool.map((_, i) => i); }
    for (let i = free.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [free[i], free[j]] = [free[j], free[i]];
    }
    return free.slice(0, count);
  }
  function markSeen(name, index) {
    const seen = read(key('seen_' + name), []);
    if (!seen.includes(index)) { seen.push(index); write(key('seen_' + name), seen); }
  }

  // ماتش اتقفل في نصه: يتحسب من أي صفحة
  function settle() {
    const f = read(key('match_fawazeer'), null);
    if (f && !f.over) {
      write(key('match_fawazeer'), { ...f, over: true });
      reward(f.step >= 9 ? 500 : f.step >= 4 ? 100 : 0, 0); // محطات الأمان
    }
    const q = read(key('match_quiz'), null);
    if (q && !q.over) {
      // قفل الصفحة لا ينقذ: باقي الوقت كله يُحسب أسئلة غلط
      const step = window.RAMADAN_CONFIG.quizQuestionSeconds * 1000 + 850;
      const rest = q.qEnd && q.deadline ? 1 + Math.max(0, Math.floor((q.deadline - q.qEnd) / step)) : 0;
      const wrong = q.wrong + rest;
      write(key('match_quiz'), { ...q, wrong, over: true });
      if (q.right > wrong) reward(80, 10);
      else if (q.right < wrong) reward(0, -3);
    }
    for (const name of ['memory', 'words']) {
      const r = read(key('match_' + name), null);
      if (r && !r.over) {
        write(key('match_' + name), { ...r, over: true });
        const lose = window.RAMADAN_CONFIG.open.lose;
        reward(lose.coin, lose.level);
      }
    }
  }

  return {
    settle,
    get user() { return user; },
    refresh, reward, flush, spend, pick, markSeen,
    boxOpened: season => read('rmd_box', null) === season,
    setBoxOpened: season => write('rmd_box', season),
    match: name => read(key('match_' + name), null),
    saveMatch: (name, m) => write(key('match_' + name), m),
    playedToday: name => (read(key('match_' + name), null) || {}).day === RamadanClock.day()
  };
})();
