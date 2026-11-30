# دوري العباقرة — النسخة المعاد بناؤها

## خطوات التشغيل
1. شغّل `supabase-setup.sql` في Supabase → SQL Editor (عمود status + جدول characters + أعمدة الردود).
2. اجعل حسابك أدمن: `update public.system set status='admin' where email='بريدك';`
3. انسخ مجلدات `backgrounds` و `voices` و `store` والصور (icon.png, coin.png ...) بجانب هذه الملفات، ثم ارفع على Vercel.

## الهيكل
- `css/` : tokens.css (الهوية) · base.css (الشريط والفوتر) · home/match/store/admin/... لكل صفحة ملفها
- `js/`  : core.js (Supabase + Realtime + أدوات) · auth.js · home.js · match.js · store.js · admin.js ...
- `/admin/dashboard` : الحسابات · الرسائل والتقييمات والمشاركات · الشخصيات (بدون أي رابط له في الصفحات العامة)
- `/match` : صفحة المباراة المنفصلة · `/blocked` : صفحة الحظر

## تنبيه أمان مهم
الحماية (أدمن/محظور) تتم من المتصدّح لأن الموقع يستخدم مفتاح anon وجداول بلا RLS؛ أي شخص تقني يستطيع تعديل `status`
مباشرة عبر API. الحل الحقيقي: تفعيل RLS أو نقل عمليات الأدمن لـ Vercel API تتحقق من الجلسة بمفتاح service_role.
كذلك كلمات المرور محفوظة كنص صريح في جدول system — يُنصح بالانتقال إلى Supabase Auth.
