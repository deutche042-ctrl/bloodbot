# BloodBot — Windows & Linux Port (نسختنا)

## الوضع المحلي 100% (بدون سيرفر خارجي ولا إنترنت)
- **ويندوز:** فك الـ zip وشغّل `Start-Local.cmd` — بيشغّل `blood-api.exe --demo --port 3100 --db bloodbot.db` محليًا (SQLite مدمج)، وبعدها يفتح التطبيق على `http://127.0.0.1:3100`.
  - في شاشة الدخول اضغط **Sign in with demo account** (الحساب: `demo@example.test` / `demo-password-1234`).
- **لينكس:** `./Start-Local.sh` (يشغّل `blood-api --demo` + `bloodbot`).
- الداتا بتتخزن محليًا في `bloodbot.db` جنب التطبيق. مردود الذكاء الاصطناعي بدون API key بيرد برد محلي تجريبي؛ لو عايز ردود LLM حقيقية حط `OPENAI_API_KEY` أو `OPENROUTER_API_KEY` في بيئة `blood-api`.

## الملفات الجاهزة على الديسكتوب
- `C:\Users\Mahmoud\Desktop\BloodBot-Windows-x64.zip` (حوالي 43 MB)
  - فك الضغط ثم شغّل `BloodBot.cmd` (أو `BloodBot.exe` من داخل الفولدر).
  - أو النسخة المفكوكة جاهزة في `C:\Users\Mahmoud\Desktop\BloodBot-Windows\`.
- `C:\Users\Mahmoud\Desktop\BloodBot-Linux-x64.tar.gz` (حوالي 52 MB)
  - `tar -xzf BloodBot-Linux-x64.tar.gz` ثم `./bloodbot` (محتاج Wayland/X11 + Vulkan).

## التعديلات اللي اتعملت في الكود
1. **مسارات المنصة** — `hosting.blood`: `app_bundle()` بقى يدعم `.app` على ماك، ومسار التنفيذ على لينكس، و`BLOOD_BOT_HOME` على ويندوز؛ مع `bundle_bin` و`bundle_resources`.
2. **استبدال `ui.desktop`** — `desktop_compat.blood` جديد بينفذ فتح الروابط وحوارات الملفات (PowerShell على ويندوز، osascript على ماك، zenity على لينكس) بدل مكتبة `ui.desktop` اللي كانت بتكسر لينك ويندوز في Blood 0.0.28 (فحص asm في Windows SDK).
3. **إزالة الاعتماد على `ui.desktop`** من `package.blood` و`package.lock` و`main.blood`.
4. **توجيه `std.sys.Env`** للدوال اللي بتنادي `app_bundle()`.
5. **CI جديد** `.github/workflows/port-build.yml` (3 jobs):
   - `assets`: يجهّز موارد التطبيق وملفات الـ CJS من Rakazo workspace.
   - `windows`: LLVM 21.1.8 + Blood 0.0.28 + Node 24.24.0 → `BloodBot.exe` + `BloodBot.cmd` + `rakazo-node.exe` + `Resources/`، مع اختبار headless render.
   - `linux`: Clang 19 + Vulkan + wgpu-native v29 + Blood 0.0.28 → `bloodbot` + `rakazo-node` + `Resources/` + `.desktop`، مع اختبار headless render.
   - البناء بـ `BLOOD_CPU=generic` عشان يعمل على معالجات بدون AVX2.

## إعادة البناء
```powershell
gh workflow run port-build.yml --repo deutche042-ctrl/bloodbot --ref main
gh run download <run-id> --repo deutche042-ctrl/bloodbot --dir builds/latest
```

## اللي شغال كامل
- كل الواجهة الأصلية بواجهة Direct3D 12 + DirectWrite على ويندوز، وVulkan/wgpu على لينكس.
- الشاشات: اختيار السيرفر، تسجيل الدخول/التسجيل، الشات، القوائم، Vault، Routines، الإعدادات، الصفحات، فتح الروابط، حافظة النصوص، واختيار ملفات الإرسال/الحفظ.
- اختصارات الكيبورد والـ IME وDPI scaling (مكتبة `ui` الرسمية).

## حاجات لسه ماك-أونلي (مش متاحة على ويندوز/لينكس حاليًا)
- الصوت: مكالمات live-audio، dictation (`rakazo-speech`)، القراءة بصوت عالي (`rakazo-read-aloud`).
- اختيار منطقة من الشاشة (`rakazo-region`).
- قارئ الصفحات الأصلي (`rakazo-page`).
- `rakazo-protected-input` و"Host on this Mac".
- دول أدوات Swift محتاجة إعادة كتابة/بدائل لكل نظام؛ التطبيق بيتعامل مع غيابها برسائل واضحة بدون كراش.

## تعريفات البيئة المفيدة
- `BLOOD_BOT_PORT=3100` → الاتصال بـ blood-api المحلي (بدل السحابة).
- `BLOOD_BOT_CLOUD=0` مع `BLOOD_BOT_PORT` للاتصال المحلي.
- `BLOOD_BOT_ASSETS=<path>` لتحديد مجلد الموارد يدويًا.
- `BLOOD_BOT_DEBUG=1` لطباعة لوج التشخيص.
