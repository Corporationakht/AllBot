# Terminal lokal di HP (APK eksperimental, sejak 0.4.0)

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

1. Buka **🔑 Akun AI**.
2. Sekali saja: **Siapkan terminal lokal** (unduhan di bawah).
3. Pilih provider, ketuk **Hubungkan …** (tombol besar).
4. AllBot memasang CLI resmi provider di belakang layar, lalu membuka
   login resminya. Pengguna login seperti biasa — **via Google, email,
   atau akun lain** — di situs resmi provider (atau memasukkan kode
   perangkat yang ditampilkan).
5. Kembali ke AllBot: status dibaca dari CLI lokal (terpasang / sudah
   login). Arahkan bot ke mode **CLI resmi … (HP ini)** dan chat.
   Prompt dikirim ke CLI lokal, jawaban streaming ke bubble chat,
   folder kerja per bot ada di penyimpanan aplikasi (`/workspace`).

Terminal mentah tetap tersedia di **Akun AI → Terminal lokal (lanjutan,
opsional)** untuk yang mau melihat ke dalam. Itu bukan jalur utama.

## Cara kerja teknis

- APK membundel **PRoot** arm64 sebagai native library
  (`libproot.so` + loader + dependensi, lihat `android/licenses/NOTICE.md`).
  Android modern hanya mengizinkan eksekusi binary dari
  `nativeLibraryDir`, jadi PRoot harus dibundel; ukurannya ~360 KB.
- Setup pertama mengunduh **Alpine Linux 3.24.4 minirootfs aarch64**
  (~3,8 MB) dari `dl-cdn.alpinelinux.org`, memverifikasi **SHA-256**
  yang dipin di kode, mengekstrak ke penyimpanan aplikasi, lalu
  `apk add nodejs npm git bash curl ca-certificates ripgrep bubblewrap
  libssl3 libcrypto3 libgcc` (puluhan MB, sekali saja).
- CLI provider **tidak dibundel**. Pengguna memasangnya dari sumber
  resmi (npm resmi / installer resmi provider) di dalam rootfs HP-nya.
- Chat menjalankan CLI headless resmi (`claude -p`, `codex exec`,
  `agy -p`, `gemini -p`, `copilot -p -s`, `grok -p`, `muse exec`)
  dengan folder kerja per bot.

## Ukuran unduhan setup (perkiraan, versi berubah)

| Bagian | Unduhan | Terpasang |
|---|---|---|
| Alpine minirootfs arm64 | ~3,8 MB | ~10 MB |
| Node.js + npm + git + alat dasar (apk) | puluhan MB | ~150–250 MB |
| Claude Code (npm) | besar | ~400 MB |
| Codex (npm) | ~140–165 MB | ~390–445 MB |
| Antigravity `agy` | ~110 MB | ~300 MB |
| Gemini CLI (npm) | — | ~105 MB |
| Copilot (npm) | — | ~170 MB |

Siapkan ruang kosong **minimal ~700 MB** untuk setup dasar, lebih bila
memasang beberapa CLI. Pasang hanya CLI yang dipakai.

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
