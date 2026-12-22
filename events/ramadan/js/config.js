// عدّل القيم دي حسب مشروعك
const CFG = {
  url: '', key: '',                 // Supabase URL و anon key
  table: 'users', id: 'id', coins: 'coins', points: 'points',
  hijriOffset: 0,                   // +1 أو -1 لو الرؤية في بلدك مختلفة
  // لازم يرجّع المستخدم المسجل بنفس طريقة index
  user: () => { try { return JSON.parse(localStorage.getItem('user')) || {}; } catch { return {}; } },
  isAdmin: u => u.role === 'admin' || u.username === 'admin'
};
