# Terminal lokal di HP (APK eksperimental, sejak 0.4.0; terbundel sejak 0.6.0)

> **Status: eksperimental.** Jalur utama AllBot adalah server + web/PWA
> dengan CLI resmi login lokal di mesin server pengguna — lihat
> [ARCHITECTURE.md](ARCHITECTURE.md) dan [ENGINES.md](ENGINES.md).
> Terminal lokal ini adalah eksperimen APK agar CLI resmi yang sama bisa
> jalan di HP pengguna sendiri; belum teruji live di HP fisik (lihat
> "Batas yang jujur" di bawah) dan prioritasnya belakangan
> ([ROADMAP.md](ROADMAP.md)).

APK AllBot punya **terminal Linux lokal di HP pengguna sendiri**.
CLI resmi provider (Claude Code, Codex, Antigravity/Gemini, Copilot, …)
dipasang dan login **di HP itu**, lalu UI chat AllBot menjadi jembatan
ramah di atasnya. Tidak ada VPS pemilik yang dipakai orang lain; tiap
pengguna memakai HP, RAM, penyimpanan, dan akunnya sendiri.

## Pengalaman pengguna (login tidak terasa seperti terminal)

1. Install APK, buka AllBot. Terminal lokal **sudah terbundel di dalam
   APK** dan diekstrak lokal sekali di belakang layar (tanpa unduh setup).
   Bot bawaan hanya **Chief** + **Research**, plus tombol **＋ Custom bot**.
2. Buka **🔑 Akun AI**, pilih provider, ketuk **Login …** (tombol besar).
3. Untuk CLI terbundel (Codex, Gemini CLI, Copilot) login resmi langsung
   dibuka. Untuk CLI yang lisensinya melarang bundel (Claude Code,
   Antigravity, Grok, Muse), AllBot mengunduhnya sekali dari sumber
   resmi provider, lalu membuka login resminya.
4. Pengguna login seperti biasa — **via Google, email, atau akun lain** —
   di situs resmi provider (atau memasukkan kode perangkat yang
   ditampilkan). Sesudah login berhasil, Chief/Research otomatis
   diarahkan ke CLI itu bila belum terkonfigurasi lebih baik.
5. Kembali ke AllBot: status dibaca dari CLI lokal (terpasang / sudah
   login) dan Chief/Research otomatis memakai CLI yang baru login.
   Bot custom bisa diarahkan manual ke mode **CLI resmi … (HP ini)**.
   Prompt dikirim ke CLI lokal, jawaban streaming ke bubble chat,
   folder kerja per bot ada di penyimpanan aplikasi (`/workspace`).

Terminal mentah tetap tersedia di **Akun AI → Terminal lokal (lanjutan,
opsional)** untuk yang mau melihat ke dalam. Itu bukan jalur utama.

## Cara kerja teknis

- APK membundel **PRoot** arm64 sebagai native library
  (`libproot.so` + loader + dependensi, lihat `android/licenses/NOTICE.md`).
  Android modern hanya mengizinkan eksekusi binary dari
  `nativeLibraryDir`, jadi PRoot harus dibundel; ukurannya ~360 KB.
- APK membundel **rootfs siap pakai** sebagai aset
  (`assets/rootfs.tar.gz`, dibangun `android/make-rootfs.sh`):
  **Alpine Linux 3.24.4 aarch64 + Node.js 24/npm + git/bash/curl/dll**
  dan CLI yang lisensinya mengizinkan redistribusi — **Muse**
  (Apache-2.0), **Gemini CLI** (Apache-2.0), dan **GitHub Copilot CLI**
  utuh (lisensinya mengizinkan bundel utuh di dalam aplikasi yang lebih
  besar, salinan lisensi dipertahankan). Daftar paket + lisensi ada di
  `android/licenses/NOTICE.md` dan di dalam rootfs
  (`usr/share/allbot/BUNDLED.md`). Buka pertama mengekstrak aset ini
  lokal dengan progres persen; tidak ada unduhan setup.
- CLI tanpa izin redistribusi **tidak dibundel**: Claude Code
  (Anthropic, all rights reserved), Antigravity `agy` (Google), Grok
  Build (xAI), Muse (Meta). Jalur sah terdekat: ketuk hubungkan →
  unduh sekali dari sumber resmi (npm/installer provider) ke rootfs
  HP pengguna → login resmi. Itu satu-satunya unduhan CLI.
- Build dev tanpa aset rootfs tetap bisa: setup fallback mengunduh
  Alpine dari `dl-cdn.alpinelinux.org` (SHA-256 dipin) lalu `apk add`
  Node dll, seperti versi lama.
- Chat menjalankan CLI headless resmi (`claude -p`, `codex exec`,
  `agy -p`, `gemini -p`, `copilot -p -s`, `grok -p`, `muse exec`)
  dengan folder kerja per bot.

## Ukuran (0.6.0, versi berubah)

| Bagian | Di dalam APK | Terpasang di HP |
|---|---|---|
| Rootfs terbundel (Alpine + Node + alat) | termasuk di bawah | ~105 MB |
| Muse terbundel | termasuk | ~414 MB |
| GitHub Copilot CLI terbundel | termasuk | ~235 MB |
| Gemini CLI terbundel | termasuk | ~123 MB |
| **Total aset rootfs / APK debug** | **~393 MB / ~394 MB** | **~877 MB** |
| Claude Code (unduh resmi, tidak terbundel) | — | ~400 MB |
| Antigravity `agy` (unduh resmi) | — | ~300 MB |

APK memang besar karena siap pakai tanpa unduh setup. Siapkan ruang
kosong **minimal ~1,3 GB** sebelum buka pertama, lebih bila memasang
CLI unduhan tambahan.

## Risiko: kenapa jalur ini lebih aman

Jalur lama (login OAuth langganan oleh aplikasi pihak ketiga, mode
`sub-*`) kini ditandai **eksperimental**: provider tidak membuka jalur
itu resmi untuk aplikasi pihak ketiga, dan Anthropic secara eksplisit
melarang token langganan di tool pihak ketiga sejak 2026.

Jalur terminal lokal berbeda: yang login dan yang berjalan adalah
**CLI resmi provider itu sendiri**, di perangkat pengguna, melalui alur
login resmi provider (browser/kode perangkat). AllBot hanya jembatan
UI. Ini meminimalkan risiko suspend, tapi bukan jaminan nol risiko:
tetap ikuti ketentuan provider, pakai akunmu sendiri, jangan berbagi
akun, dan jangan mengotomatisasi secara abusif.

## Batas yang jujur

- **Hanya HP arm64** (arm64-v8a) untuk saat ini, Android 8+.
- **Belum teruji live di HP fisik** dari lingkungan build ini: PRoot,
  rootfs, dan CLI perlu uji perangkat nyata. Pesan error ditampilkan di
  aplikasi; laporkan bila gagal.
- **Grok** resmi membutuhkan glibc ≥2.28; Alpine/musl tidak didukung,
  kemungkinan gagal di terminal lokal ini.
- **Muse** sandbox-nya membutuhkan build non-musl; di Alpine bisa
  gagal. Eksperimental.
- **Antigravity `agy`** punya build arm64-musl, tapi belum terverifikasi
  installer resminya memilih build itu di Alpine, dan penyimpanan
  kredensialnya (keyring) adalah titik rawan di Android.
- Sandbox bubblewrap (Codex/Muse) di dalam PRoot tanpa user-namespace
  bisa gagal walau binary-nya jalan.
- Login interaktif CLI yang butuh PTY penuh bisa berperilaku beda di
  pipa biasa; jalur kode perangkat (Codex/Copilot/Grok) paling ramah.
- PRoot bukan sandbox keamanan keras: CLI berjalan dengan izin aplikasi
  AllBot di HP pengguna. Hanya pasang CLI resmi yang kamu percaya.
