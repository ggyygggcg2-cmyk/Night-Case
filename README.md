# قضية منتصف الليل — NightCase (مشروع Gradle احترافي) v0.8.0

نفس اللعبة بالظبط (Three.js داخل WebView)، بس بغلاف Android حديث ومشروع Gradle واحد يبني النسختين (Normal + Dev) من نفس الكود.
**منطق اللعبة والحفظ والـ UI والسيرفر الجماعي ما اتغيرش.**

## المتطلبات
- JDK 17 (Android Studio بيجي معاه) و Android SDK (Platform 36)
- Node.js 18+ (لتجميع كود اللعبة تلقائياً؛ أول بناء بيعمل `npm ci` لوحده)

## البناء
```bash
./gradlew assembleNormalRelease   # APK للنسخة العادية   -> app/build/outputs/apk/normal/release/
./gradlew assembleDevRelease      # APK لنسخة المطوّر     (com.nightcase.dev)
./gradlew bundleNormalRelease     # AAB لـ Google Play
./gradlew installNormalDebug      # تثبيت Debug على الموبايل (فيه sourcemaps + chrome://inspect)
```
(أو افتح المجلد في Android Studio واختار Build Variant: `normalRelease` / `devDebug` ...)

## معاينة سريعة على الكمبيوتر (من غير APK)
```bash
cd web && npm ci && npm run serve        # أو serve:dev  ->  http://localhost:8080
```
افتحه في Chrome على الكمبيوتر: F12 ← Performance لقياس الأداء.

## الهيكل
```
app/                    تطبيق Android (Java: MainActivity + AssetServer)
  src/main/assets/      الموديلات والخامات والصوت + index.html (مشترك)
  src/normal | src/dev  اسم التطبيق لكل نسخة
web/                    كود اللعبة (JavaScript) + build.mjs (esbuild) + serve.mjs
server/                 سيرفر اللعب الجماعي (Node)    tools/   سكريبتات توليد الصوت/الخامات
```
ملف `game.js` بيتولّد تلقائياً في `app/build/generated/web/<variant>/` ومش بيتحط في الـ git.

## إيه اللي اتغيّر
**الغلاف (Android)**
- `targetSdk 28 → 36`، `compileSdk 36`، بناء Gradle + AAB، `exported` في الـ Manifest.
- **استرجاع تلقائي لو عملية الـ WebView اتقتلت** (`onRenderProcessGone`) بدل ما التطبيق يقفل.
- زر الرجوع متوافق مع Android 13+/16 (`OnBackInvokedCallback`) وبيدي اللعبة الأولوية (`window.__back`) زي قبل، ومحمي من تعليق الصفحة (ضغطتين = خروج).
- `AssetServer` منفصل ومقوّى: GET/HEAD بس، رفض `..` و`\` و`NUL`، أكواد 404/405/500 صحيحة.
- منع التنقل خارج اللعبة، تعطيل الـ long-press، `textZoom=100`، أولوية عالية لعملية الرسم، لوج الـ console في الـ Debug بس.
- منع إعادة تحميل اللعبة عند تغيير الثيم/الخط/الكثافة (`configChanges` موسّعة).
- ثيم وسبلاش داكنين (مفيش وميض أبيض)، قواعد backup لحفظ اللعبة (best-effort).
- النسختين: `com.nightcase.game` و`com.nightcase.dev` (نفس الـ package القديم).

**الويب (3 تعديلات صغيرة بس)**
- نسخة Dev بقت `__DEV__` في نفس الكود بدل نسخة مصدر منفصلة.
- `web/src/host.js` (جديد): حفظ فوري لما اللعبة تتحط في الخلفية + عدّاد أداء (fps، p95، draw calls، مثلثات، heap، pixel ratio). شغال تلقائياً في Dev، وفي Normal بـ `localStorage.mc_perf='1'` (من chrome://inspect).
- سطرين في `main.js` لاستدعائه.

## ⚠️ تنبيهات مهمة
1. **التوقيع:** `keystore.properties` + `app/ks.jks` هما المفتاح القديم (باسورد `nightcase`). لازم يفضلوا عشان النسخ الجديدة تتثبت **فوق** القديمة. **متستخدمهوش في Google Play**: فعّل Play App Signing واعمل Upload key جديد وباسورد قوي، وما تحطش المفاتيح في git (`.gitignore` بيستثنيهم).
2. **الـ origin (`appassets.androidplatform.net`) ممنوع يتغير:** الحفظ (localStorage) مربوط بيه.
3. targetSdk 36 على الأجهزة الكبيرة (≥600dp) بيتجاهل قفل الاتجاه؛ فيه `property` في الـ Manifest بتلغي ده مؤقتاً (Android 17 هيشيل الاستثناء → هتحتاج UI متجاوب).

## اللي اتحقق منه فعلاً ✔ / اللي لسه ✘
| البند | الحالة |
|---|---|
| إعادة بناء كود اللعبة الأصلي = نفس الملف المتسلّم بايت ببايت (Normal وDev) | ✔ |
| الكود الموحّد (`__DEV__`) مطابق منطقياً للنسختين الأصليتين (مقارنة غير مصغّرة؛ الفروق = شروط ثابتة بس) | ✔ |
| `host.js` (الحفظ + العدّاد) اتجرّب بمحاكاة المتصفح | ✔ |
| `MainActivity`/`AssetServer` بيتجمّعوا بدون أي تحذير على API 35 و36 | ✔ |
| 22 اختبار لتنظيف المسارات والـ MIME (بما فيها هجمات `..` و`\` و`NUL`) | ✔ |
| كل الأصول المشار لها في الـ manifests موجودة، والمعاينة بتخدم الملفات بالأنواع الصحيحة | ✔ |
| المفتاح القديم `ks.jks` شغال (alias `k`) | ✔ |
| سكريبتات Gradle (`build.gradle.kts`) واتجمّعت/اتشغّلت | ✘ لم تُجرَّب (مفيش وصول لـ Google Maven هنا) |
| ربط الموارد بـ aapt2 وبناء APK وتجربته على جهاز حقيقي (FPS، رجوع، استرجاع الـ renderer، backup) | ✘ لازم تجرّبه |
| إصدارات AGP 8.13.0 / Gradle 8.13 | ✘ لو Sync اشتكى استخدم AGP Upgrade Assistant |

## ليه مفيش Web Worker لبناء الأحياء (chunks)؟
`chunks.js` بيبني كائنات Three.js ومثيلات الموديلات (GLB) مباشرة جوه نفس الدوال، فنقله لـ Worker = إعادة كتابة، مش تعديل آمن. الأفضل الأول **نقيس** بالعدّاد: لو التقطيع من بناء الأحياء نفصل توليد البيانات (Typed Arrays) عن إنشاء الـ meshes ونحوّلها لـ Worker. لو الاختناق في الرسم (draw calls/pixel ratio) الحل مختلف (دمج/Instancing).

## خطوة القياس المقترحة
شغّل `devDebug` على جهاز متوسط/ضعيف، وامشي في الشارع، واركب عربية، واقعد 5 دقايق، وسجّل من العدّاد: **fps و p95 و calls و tri و heap**. من الأرقام دي نحدد: تحسين الويب كفاية؟ ولا الانتقال لمحرك Native مبرَّر؟
