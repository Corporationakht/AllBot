# AllBot Android (APK siap pakai, 0.6.0)

Native APK (no WebView), arm64-v8a, Android 8+. Default bots are only
**Chief** + **Research** with a **＋ Custom bot** button; owner logo and
bot icons come from `../brand/` (see `../scripts/make-icons.py`).

The local terminal ships **inside the APK**: PRoot (native lib) + a
bundled rootfs asset with Alpine Linux, Node.js, and the provider CLIs
whose licenses allow redistribution (Muse and Gemini CLI under
Apache-2.0; GitHub Copilot CLI unmodified under its
bundled-redistribution grant). First launch extracts the asset locally
with progress — **no setup download** — then bundled providers go
straight to the official Google / email / device-code login. The
terminal stays behind the scenes; raw terminal is under
🔑 Akun AI → Lainnya (advanced only).

Claude Code, Antigravity, Grok Build, and Muse have **no redistribution
grant**, so they are not bundled: tapping connect downloads them once
from the provider's official source into the local rootfs, then opens
the official login. Details: [`licenses/NOTICE.md`](licenses/NOTICE.md)
and [`../docs/TERMINAL-LOKAL.md`](../docs/TERMINAL-LOKAL.md).

The APK is large on purpose (~394 MB debug; ~877 MB extracted, keep
~1,3 GB free). Everything runs and stays on the user's own phone with
their own accounts.

## Build

```bash
# 1) Bundled rootfs asset (build-time downloads from official sources:
#    dl-cdn.alpinelinux.org + registry.npmjs.org; needs curl, tar,
#    python3, npm). Generated asset is git-ignored.
./make-rootfs.sh

# 2a) Debug APK without Gradle (JDK 17 + Android SDK platform 34)
JAVA_HOME=/path/to/jdk-17 ANDROID_HOME=$HOME/android-sdk ./build-apk-manual.sh

# 2b) …or with Gradle
./build-apk.sh
```

Output: `app/build/outputs/apk/debug/app-debug.apk`. Verify with
`apksigner verify --verbose` and `aapt2 dump badging`.
Without step 1 the APK still builds, but falls back to the old
download-on-setup flow.
