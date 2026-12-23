// إعدادات فعالية رمضان
window.RAMADAN_CONFIG = {
  // لو رؤية الهلال فرقت عن الحساب الفلكي اكتب التواريخ هنا (بتوقيت القاهرة)
  // مثال: { start: '2027-02-08', end: '2027-03-09' }
  overrides: [],
  // ثواني كل سؤال في المسابقة الدينية
  quizQuestionSeconds: 15,
  // ذاكرة السحور والبحث عن رمضان: جوايز الدور الواحد
  open: { win: { coin: 5, level: 3 }, lose: { coin: 0, level: -1 } },
  // صندوق ليلة القدر: يوم الفتح من رمضان، تكلفته، وجايزته
  box: { day: 20, cost: 2500, coin: 0, level: 100 },
  sound: '/events/ramadan/files/intro.mp3'
};
