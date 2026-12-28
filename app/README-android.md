# تطبيق الأندرويد

الكود في `dawry-android-source.zip` (الإصدار 1.1 — versionCode 2). البناء: `build.sh`.

- الدخول: التطبيق يفتح `app/auth.html` في المتصفح ثم يرجع عبر `dawry3bakera://auth`.
- لو Supabase رجّع للصفحة الرئيسية، `js/app-return.js` يعرض زر «العودة إلى التطبيق».
- يُفضّل إضافة `dawry3bakera://auth` في Supabase → Redirect URLs ليرجع مباشرة.
- أي تحديث جديد: نفس مفتاح التوقيع و versionCode أكبر.
