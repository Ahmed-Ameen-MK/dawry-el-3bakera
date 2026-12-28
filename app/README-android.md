# تغليف app/ في تطبيق أندرويد (WebView)

رابط البداية: `https://dawry-el-3bakera.vercel.app/app/main.html` (غيّره لو الدومين مختلف)

## AndroidManifest.xml
```xml
<uses-permission android:name="android.permission.INTERNET"/>
<activity android:name=".MainActivity" android:exported="true"
    android:screenOrientation="sensorLandscape"
    android:launchMode="singleTask"
    android:configChanges="orientation|screenSize|keyboardHidden">
  <intent-filter>
    <action android:name="android.intent.action.MAIN"/>
    <category android:name="android.intent.category.LAUNCHER"/>
  </intent-filter>
  <!-- الرجوع من تسجيل الدخول -->
  <intent-filter>
    <action android:name="android.intent.action.VIEW"/>
    <category android:name="android.intent.category.DEFAULT"/>
    <category android:name="android.intent.category.BROWSABLE"/>
    <data android:scheme="dawry3bakera" android:host="auth"/>
  </intent-filter>
</activity>
```

## MainActivity.kt
أضف في `build.gradle`: `implementation("androidx.browser:browser:<أحدث إصدار>")`
```kotlin
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.*
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.browser.customtabs.CustomTabsIntent

class MainActivity : ComponentActivity() {
    private val home = "https://dawry-el-3bakera.vercel.app/app/main.html"
    private lateinit var web: WebView

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        web = WebView(this)
        setContentView(web)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.webViewClient = WebViewClient()
        web.webChromeClient = WebChromeClient()   // لازم لـ confirm و alert
        web.addJavascriptInterface(Bridge(), "AndroidApp")
        web.loadUrl(intent?.data?.let(::authUrl) ?: home)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("typeof appBack==='function'?appBack():'exit'") {
                    if (it.contains("exit")) finish()
                }
            }
        })
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.data?.let { web.loadUrl(authUrl(it)) }
    }

    private fun authUrl(u: Uri) =
        if (u.scheme == "dawry3bakera") "$home#${u.encodedFragment.orEmpty()}" else home

    inner class Bridge {
        @JavascriptInterface
        fun openExternal(url: String) {
            // لا نفتح إلا رابط تسجيل الدخول الخاص بنا
            if (!url.startsWith("https://spbbtsrabohqaspqzsph.supabase.co/auth/")) return
            runOnUiThread { CustomTabsIntent.Builder().build().launchUrl(this@MainActivity, Uri.parse(url)) }
        }
    }
}
```
ملاحظة: الجسر `AndroidApp` متاح لأي صفحة تُحمَّل داخل الـ WebView، لذلك يتحقق من الرابط قبل فتحه.

## إعدادات لازمة
- Supabase → Authentication → URL Configuration → Redirect URLs: أضف `dawry3bakera://auth` و `https://dawry-el-3bakera.vercel.app/app/main`
- لو غيّرت ملفات وعايز تجبر الأجهزة تحمّلها من جديد: غيّر `dawry-app-v1` في `sw.js` و `loader.js`.
- أي ملف جديد تريده يتحمّل مسبقاً أضفه في `assets.json`.

## قبل الرفع على المتاجر
- استخدم أيقونة وشاشة بداية Native بنفس `icon.png`.
- جهّز حساب تجريبي للمراجعين (الدخول إجباري).
- أضف رابط سياسة الخصوصية، وتأكد أنها تذكر طريقة حذف الحساب.
- طلب الحذف من داخل التطبيق يصل في رسائل الأدمن، ولازم تنفّذه فعلياً. Google Play يطلب أيضاً صفحة ويب لطلب الحذف.
