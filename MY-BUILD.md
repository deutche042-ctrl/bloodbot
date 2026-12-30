# BloodBot — نسختنا الجاهزة

- **الريبو:** https://github.com/deutche042-ctrl/bloodbot
- **التطبيق شغال أونلاين (WASM):** https://deutche042-ctrl.github.io/bloodbot/ → اضغط **Launch Demo**
- **البناء الآلي:** `.github/workflows/build-all.yml` — بيعمل build لكل الأهداف على سيرفرات GitHub Actions:
  1. `blood-api` (Binary أصلي لـ Linux x86_64 + اختبار `/health`)
  2. `blood-web` (WASM) + نشر تلقائي على GitHub Pages
  3. `Blood Bot.app` (تطبيق macOS arm64 الأصلي)
- **آخر run ناجح:** https://github.com/deutche042-ctrl/bloodbot/actions/runs/52838204869

## الملفات المتنزّلة محليًا
- `builds/blood-web-dist/` — نسخة الويب كاملة (تشتغل أوفلاين)
- `builds/blood-api-linux/blood-api` — سيرفر الـ API
- `builds/blood-bot-macos-arm64/Blood-Bot-macOS-arm64.zip` — تطبيق macOS

## تشغيل نسخة الويب محليًا بدون تثبيت أي حاجة
Python موجود على الجهاز بالفعل:

```powershell
python -m http.server 4173 --bind 127.0.0.1 --directory builds\blood-web-dist
```

وبعدها افتح http://127.0.0.1:4173

## إعادة البناء
أي push على `main` بيشغّل البناء تلقائيًا، أو يدويًا:

```powershell
gh workflow run build-all.yml --repo deutche042-ctrl/bloodbot
```

## اللغة
المشروع مبني بلغة **Blood** (`0.0.28`) — لغة أنظمة جديدة مكتوبة بلغة C ومعتمدة على LLVM، مع واجهة أصلية Metal على macOS وWebAssembly للويب.
