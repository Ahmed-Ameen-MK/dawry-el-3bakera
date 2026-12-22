// نفس إعدادات المشروع (js/core.js)
const CFG = {
  url: 'https://spbbtsrabohqaspqzsph.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI',
  table: 'system', id: 'id', coins: 'coin', points: 'level',
  hijriOffset: 0, // +1 أو -1 لو الرؤية مختلفة
  user: () => { try { return JSON.parse(localStorage.getItem('genius_user')) || {}; } catch { return {}; } },
  // الأدمن يتأكد من قاعدة البيانات مش من localStorage
  async isAdmin() {
    const u = this.user(); if (!u.id) return false;
    try {
      const r = await fetch(`${this.url}/rest/v1/system?id=eq.${encodeURIComponent(u.id)}&select=status`, { headers: { apikey: this.key, Authorization: 'Bearer ' + this.key } });
      return (await r.json())[0]?.status === 'admin';
    } catch { return false; }
  }
};
