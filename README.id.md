<div align="center">

**Unduh v1.0.0:** [GitHub Release](https://github.com/Corporationakht/AllBot/releases/tag/v1.0.0) — APK Android, Windows, macOS, Linux, tarball sumber, checksum SHA-256.
<img src="public/icons/icon-192.png" width="96" height="96" alt="Logo AllBot">

# AllBot

**Satu aplikasi chat untuk tim bot AI — tiap bot memakai langganan AI yang sudah kamu bayar.**

Login dengan cara yang ramah (Google / email). Di belakang layar, **CLI resmi**
tiap provider yang login dan jalan **lokal di perangkatmu sendiri**.
AllBot hanya jembatan + UI chat — semua tetap lokal, dan tiap pengguna memakai
akun, RAM, dan penyimpanannya sendiri.

[![Lisensi: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Node.js ≥ 20](https://img.shields.io/badge/node-%E2%89%A520-brightgreen.svg)](https://nodejs.org)
[![Tanpa dependensi](https://img.shields.io/badge/dependencies-0-blue.svg)](package.json)
[![Status: beta](https://img.shields.io/badge/status-beta-orange.svg)](#roadmap)
[![PR diterima](https://img.shields.io/badge/PRs-welcome-6d4aff.svg)](CONTRIBUTING.md)

[English](README.md) · **Bahasa Indonesia**

<img src="docs/assets/allbot-ui.svg" width="920" alt="UI desktop AllBot: bot Chief dan Research, tombol fitur, chat, dan panel akun AI / notifikasi / usage / sync (tema terang)">

<sub>Mock UI aplikasi web — daftar Chief + Research, tombol fitur, chat, dan panel akun/notifikasi/usage/sync (tema terang; tema gelap juga tersedia). Logo dan ikon tiap bot: artwork bubble gradasi dari pemilik (master di `brand/`).</sub>

</div>

---

## Kenapa AllBot?

Kamu mungkin membayar beberapa paket AI — Claude, ChatGPT, Gemini, Copilot…
Masing-masing tinggal di aplikasinya sendiri, dengan riwayatnya sendiri dan
tanpa konteks bersama. AllBot menyatukannya dalam **satu daftar bot**, tiap bot
punya nama, peran, dan folder kerjanya sendiri:

| Bot | Engine | Tugas |
|---|---|---|
| <img src="public/bots/chief.png" width="28" height="28" alt=""> **Chief** | Claude Code | Chat awal; merencanakan, mendelegasikan, menggabungkan hasil |
| <img src="public/bots/research.png" width="28" height="28" alt=""> **Research** | Antigravity | Fakta, sumber, cek klaim |

AllBot mulai hanya dengan **Chief** dan **Research**, dan chat langsung
terbuka ke Chief. Pakai **＋ Custom bot** di bawah daftar bot untuk menambah
botmu sendiri (nama, tugas, engine, model, folder kerja). Chief
mendelegasikan subtugas yang cocok ke Research/custom bot lalu
menggabungkan hasilnya.

## Fitur

- 🤖 **Tim, bukan deretan tab** — banyak bot bernama, tiap bot terikat ke satu
  engine (CLI provider), prompt peran, folder kerja, dan riwayat chatnya sendiri.
- 🔑 **Langgananmu, lewat jalur resmi** — bot berjalan lewat CLI resmi tiap
  provider, login dengan akun *kamu sendiri*. AllBot tidak pernah melihat,
  menyalin, atau mem-proxy kredensialmu.
- 💬 **UI chat sungguhan** — aplikasi web / PWA responsif dengan daftar bot,
  avatar, bubble, jawaban streaming, dan tema terang/gelap. Tambahkan ke layar
  utama HP-mu.
- 🔐 **Login ramah** — login [Clerk](https://clerk.com) (Google, GitHub,
  email…) terverifikasi di server, dengan allowlist email opsional agar hanya
  kamu yang bisa memakai botmu.
- 🏠 **Lokal & self-hosted** — jalan di laptop, server rumah, atau VPS milikmu
  sendiri. Riwayat berupa JSON biasa di diskmu. Tanpa cloud AllBot, tanpa
  telemetri, tanpa server orang lain di tengah.
- 🪶 **Tanpa dependensi** — hanya standard library Node.js ≥ 20, untuk server
  maupun UI. `git clone`, `npm start`, selesai.
- 🛡️ **Aman sejak desain** — CLI dijalankan **tanpa shell** (prompt adalah satu
  argumen argv), dengan folder kerja per bot, timeout keras, dan batas ukuran
  output.
- 🧠 **Memori bersama** — simpan fakta/preferensi sekali; semua bot (Chief,
  Research, custom, grup, terjadwal) membacanya di prompt mereka.
- ⏰ **Tugas terjadwal + notifikasi** — prompt harian / mingguan / interval
  per bot; hasilnya masuk ke chat bot itu dan panel 🔔 notifikasi.
- 📎 **Lampiran file & gambar** — unggah ke folder kerja bot dan lampirkan
  ke pesanmu (file teks dibaca langsung; gambar/PDF dibuka CLI bot bila
  engine-nya mendukung), plus daftar file per bot untuk diunduh.
- 🎤 **Suara masuk, suara keluar** — dikte browser ke kotak pesan dan
  jawaban yang dibacakan (API speech browser; input perlu Chrome/Edge).
- 🎙️ **Suara live**
- 🧩 **Pengelolaan MCP**
- 🔀 **Custom provider** — banyak endpoint OpenAI-compatible (OpenRouter, 9router, FreeLLM, Ollama, LM Studio, Groq, DeepSeek, custom): tes koneksi, ambil daftar `/models`, pilih provider+model per bot, delegasi Chief/fallback bisa memakainya, streaming + tool calling, API key lokal dan tersamar. Lihat [docs/PROVIDERS.md](docs/PROVIDERS.md). — tambah server MCP sekali (katalog, manual stdio/HTTP/SSE, atau impor JSON `mcpServers`), tes tools/resources/prompts, pilih per bot, AllBot menyinkronkan config resmi Claude Code, Codex, Gemini/Antigravity, Copilot, Cursor, OpenCode, Qwen, Kimi, Cline, dll — config lamamu dipertahankan + dibackup, perintah lokal hanya setelah persetujuan. Lihat [docs/MCP.md](docs/MCP.md). — ngobrol hands-free, balasan diucapkan sambil streaming,
  bisa jeda dan barge-in (langsung bicara untuk menyela).
- 🖥️ **Berbagi layar** — kirim frame layar ke bot dengan izinmu; Chief bisa
  minta tangkapan, kamu yang menyetujui, semua tercatat di audit log.
- 🔐 **Sinkron terenkripsi** — backup terenkripsi passphrase (PBKDF2 → AES-GCM
  di browser); server hanya menyimpan ciphertext.
- 🔌 **API publik + webhook** — token `abt_…` ber-scope untuk
  `/api/v1/bots|chat|tasks` ([OpenAPI](docs/openapi.yaml)) dan webhook
  bertanda tangan HMAC.
- 🧩 **Plugin SDK** — template konektor/skill, validator, contoh jalan di
  [`sdk/`](sdk/README.md).
- 📈 **Analitik lokal** — grafik SVG run/estimasi token per bot, engine,
  jenis, dan hari, plus ekspor CSV.
- ♿ **Aksesibel + ringan** — fokus keyboard, ARIA, kontras, reduced motion,
  panel fitur lazy-load (~33 KB gzip halaman awal).
- 👥 **Group chat** — beberapa bot dalam satu ruang, Chief jadi moderator,
  tiap bot menjawab bergiliran dengan sudut pandangnya.
- ✅ **Persetujuan aksi** — pesan yang terkesan kirim/posting/hapus/bayar/
  deploy berhenti dulu menunggu setuju/tolak darimu sebelum apa pun jalan.
- 🔍 **Pencarian riwayat** — cari teks pesan di semua bot sekaligus.
- 🧩 **Template bot** — sekali klik jadi bot Konten, Server, Riset
  Mendalam, Coding, Penulis, dan Data (nama + peran + preset engine).
- 📊 **Estimasi usage & kuota** — jumlah run dan estimasi token per
  engine, dengan opsi Chief otomatis memilih engine yang lebih longgar
  bila melewati kuota yang kamu tetapkan. (Hanya estimasi lokal — AllBot
  tidak bisa membaca kuota langganan provider.)
- 🎒 **Skill dari GitHub** — tempel `owner/repo` atau URL repo/subfolder di
  dialog 🎒 Skills, pilih skill dari repo multi-skill, update/hapus kapan
  saja. Script di dalam skill tidak pernah jalan otomatis dan butuh
  persetujuan sebelum skill diaktifkan.
- 🔄 **Sync HP ↔ laptop** — akun Clerk yang sama + server milikmu sendiri
  = bot, riwayat, memori, dan jadwal yang sama di semua layar.
- 🧪 **Coba sebelum menghubungkan** — bot mock bawaan untuk menjelajahi UI
  tanpa akun, dan `npm run check-engines` untuk melihat CLI mana yang sudah
  terpasang dan login.

Tur lengkap beserta batas jujur tiap fitur: **[docs/FEATURES.md](docs/FEATURES.md)**
(bahasa Inggris).

## Cara kerja

```mermaid
flowchart LR
    U["👤 Kamu<br/>login via Google / email (Clerk)"] --> UI["💬 UI chat AllBot<br/>web / PWA"]
    UI --> S["🌉 Server AllBot<br/>hanya jembatan — tanpa kredensial"]
    S --> C1["claude -p …<br/>CLI resmi Claude Code"]
    S --> C2["codex exec …<br/>CLI resmi Codex"]
    S --> C3["agy -p … · copilot -p … · …<br/>CLI resmi lainnya"]
    C1 --> A1["Akun Claude kamu"]
    C2 --> A2["Akun ChatGPT kamu"]
    C3 --> A3["Akun lain milikmu"]
```

1. **Kamu login dengan cara ramah.** Login AllBot sendiri memakai Clerk —
   Google, GitHub, atau email, sesuai yang kamu aktifkan. Tidak perlu mengetik
   di terminal untuk masuk.
2. **CLI resmi yang bekerja sungguhan.** Saat kamu mengirim pesan, AllBot
   menjalankan CLI resmi provider secara headless di mesin yang sama
   (`claude -p "…"`, `codex exec "…"`, `agy -p "…"`, …). CLI itu sudah login
   dengan langgananmu, persis seperti yang dimaksud provider.
3. **AllBot hanya jembatan + UI chat.** Ia menyusun prompt (peran bot +
   riwayat terakhir + pesanmu), mengalirkan jawaban ke bubble chat, dan
   menyimpan riwayat secara lokal. Ia tidak pernah membaca atau menyimpan
   token provider.
4. **Semua lokal, per pengguna.** Server jalan di perangkat *kamu* atau VPS
   *kamu*, memakai akun, RAM, dan penyimpanan *kamu*. Kalau temanmu memasang
   AllBot, ia login dengan akunnya sendiri di mesinnya sendiri — server
   pemilik proyek tidak pernah dipakai orang lain.

> **Catatan jujur:** langganan konsumen (Claude Pro, ChatGPT Plus, Gemini
> Advanced…) bukan API key. Cara yang didukung untuk memakainya dari mesinmu
> sendiri adalah CLI resmi provider — dan itulah yang digerakkan AllBot.
> Baca [Risiko langganan](#️-risiko-langganan-baca-dulu) di bawah.

## Provider

AllBot membawa registry 20 engine. Petunjuk login lengkap, perintah headless,
dan tautan dokumentasi vendor: **[docs/ENGINES.md](docs/ENGINES.md)**
(diverifikasi Des 2026).

| Jenis login | Engine |
|---|---|
| **Langganan** (login CLI resmi) | Claude Code (Anthropic) · Muse (OpenAI) · Meta Muse · Antigravity CLI (Google) · Muse · Grok Build (xAI) · Cursor Agent · OpenCode · Qwen Code · Kimi Code · Amp · Kiro CLI · Cline CLI |
| **API key** (kunci milikmu) | Gemini CLI · Crush · Goose · Aider · API OpenAI-compatible apa pun |
| **Lokal / bawaan** (tanpa akun) | Ollama · Mock (demo/tes) |

> ⚠️ API key di environment biasanya **mengalahkan** login langganan di CLI-CLI
> ini (mis. `ANTHROPIC_API_KEY` menang atas login Claude di mode `-p`). Hapus
> kunci yang tidak ingin kamu tagihkan.

## Mulai cepat (server / web)

Syarat: **Node.js ≥ 20**. Itu saja — tanpa `npm install`, tanpa build.

```bash
git clone https://github.com/Corporationakht/AllBot.git
cd AllBot
cp config/allbot.config.example.json config/allbot.config.json
npm start                 # → http://127.0.0.1:8787
```

Buka URL-nya, pilih bot **Demo**, dan chat — tanpa akun. Lalu hubungkan
langganan aslimu:

```bash
npm run check-engines     # CLI mana yang terpasang / sudah login?
npm test                  # jalankan test suite
```

### Menghubungkan langgananmu

Login **sekali per engine, di mesin yang menjalankan AllBot**, lewat CLI resmi
tiap provider (OAuth browser atau kode perangkat):

```bash
claude          # Claude Pro/Max (di server: claude setup-token)
codex login     # paket ChatGPT (atau: codex login --device-auth)
agy             # Continue with Google (SSH: agy login --no-browser)
copilot         # lalu /login dengan akun GitHub Copilot kamu
```

Run headless memakai ulang login yang tersimpan itu. Detail tiap provider:
[docs/ENGINES.md](docs/ENGINES.md).

### Konfigurasi

Tim botmu ada di `config/allbot.config.json`:

```jsonc
{
  "bots": [
    {
      "id": "chief",
      "name": "Chief",
      "emoji": "🧭",
      "engine": "claude-code",          // id engine apa pun dari docs/ENGINES.md
      "role": "You are the chief of staff. Break goals into tasks…"
    }
    // …tambah bot sebanyak yang kamu mau
  ],
  "timeoutMs": 300000,                  // timeout keras per jawaban
  "maxOutputBytes": 1048576             // batas ukuran output
}
```

Pengaturan server berasal dari environment variable — lihat
[`.env.example`](.env.example) (`HOST`, `PORT`, kunci Clerk, allowlist, …).
Server secara bawaan bind ke `127.0.0.1:8787`.

### Login dengan Clerk (disarankan sebelum diekspos)

AllBot memakai [Clerk](https://clerk.com) untuk login pengguna: Google,
GitHub, email, dan provider lain yang kamu aktifkan di dashboard Clerk. Plan
Hobby gratis (50.000 monthly retained users, maks. 3 social connection —
dicek Des 2026) lebih dari cukup untuk pemakaian pribadi.

```bash
CLERK_PUBLISHABLE_KEY=pk_…                 # dari Clerk Dashboard → API keys
ALLBOT_ALLOWED_EMAILS=kamu@example.com     # hanya email ini yang boleh memakai botmu
npm start
```

Sesi diverifikasi di server (RS256 terhadap JWKS Clerk, cek issuer / expiry /
authorized-party, allowlist email opsional). Tanpa Clerk, AllBot berjalan
dalam mode lokal/demo dengan peringatan keras — aman di `127.0.0.1`, **jangan
pernah diekspos seperti itu**. Token bersama lama `ALLBOT_TOKEN` tetap bekerja
sebagai alternatif. Panduan lengkap: [docs/AUTH-CLERK.md](docs/AUTH-CLERK.md).

### Deploy di VPS milikmu sendiri

[`deploy/`](deploy/) berisi unit systemd dan skrip instalasi untuk Ubuntu.
Pertahankan bind di `127.0.0.1`, letakkan di belakang reverse proxy atau tunnel
dengan HTTPS, aktifkan login Clerk + allowlist email, baru kemudian ekspos.
Setelah itu login ke tiap CLI engine sebagai user service (alur kode perangkat
/ `--no-browser` bila tersedia).

### Pakai di HP

- **Web / PWA (disarankan saat ini):** buka URL servermu di HP dan pilih
  "Tambah ke layar utama". Kamu dapat UI chat penuh, termasuk streaming.
  Login dengan akun Clerk yang sama seperti di laptop dan semuanya
  tersinkron — bot, riwayat, memori, jadwal — karena semuanya tinggal di
  satu server milikmu (panel 🔄 Sync menampilkan perangkat yang terlihat).
  Login CLI provider tetap di mesin server, tempat bot benar-benar jalan.
- **Aplikasi Android — 🧪 eksperimental / beta:** APK native (bukan WebView)
  ada di [`android/`](android/). Sejak 1.0.0 APK-nya siap pakai: terminal
  lokal (Alpine + Node + CLI yang lisensinya mengizinkan bundel — Codex,
  Gemini CLI, Copilot) sudah di dalam APK, jadi install langsung login
  resmi Google/email tanpa unduh setup; Claude Code/Antigravity/Grok/Muse
  tetap unduhan resmi sekali ketuk (lisensinya melarang bundel). Ia juga
  bisa memakai API key milikmu, atau terhubung ke
  server AllBot milikmu. Statusnya masih matang-mematangkan — wajar ada bagian
  kasar, dan baca batas jujurnya di
  [docs/TERMINAL-LOKAL.md](docs/TERMINAL-LOKAL.md) sebelum mengandalkannya.
  Jalur server/web di atas adalah yang stabil.

## Keamanan & privasi

- **Kredensial tetap di CLI resmi.** AllBot tidak pernah membaca, menyalin,
  atau mem-proxy token, password, atau cookie provider.
- **Tanpa shell, selamanya.** CLI engine dijalankan langsung; promptmu adalah
  satu argumen argv, jadi teks chat tidak bisa menyuntikkan perintah shell.
- **Isolasi per bot.** Tiap bot punya folder kerja dan file riwayatnya sendiri;
  gabungkan dengan user OS/container bila ingin isolasi keras.
- **Pagar pengaman.** Timeout keras dan batas output di setiap run; bind
  bawaan hanya localhost.
- **Datamu tetap milikmu.** Riwayat chat berupa JSON biasa di `data/history/`,
  dan memori/jadwal/grup/persetujuan/usage di `data/allbot-store.json`, di
  mesinmu. Tanpa analitik, tanpa telemetri, tanpa panggilan pihak ketiga
  selain Clerk (login) dan provider yang kamu hubungkan.
- **Kontrol akses.** Login Clerk terverifikasi di server + allowlist email
  opsional; token bersama lama (`ALLBOT_TOKEN`) tetap didukung.

## ⚠️ Risiko langganan (baca dulu)

Jalur utama AllBot — menggerakkan **CLI resmi** tiap provider di mesinmu
sendiri, login dengan akunmu sendiri — adalah cara alat-alat itu memang
dimaksudkan untuk dipakai. Meski begitu, sadari:

- Provider yang menetapkan aturan paket mereka (rate limit, fair use,
  kebijakan otomasi) dan bisa mengubahnya. Pemakaian otomatis yang berat atas
  paket konsumen bisa diperlambat atau ditandai; kamu bertanggung jawab tetap
  berada dalam ketentuan tiap provider.
- Login OAuth langganan **eksperimental** di dalam aplikasi (beta Android)
  memakai ulang `client_id` publik milik CLI resmi. Tidak ada provider yang
  resmi membuka jalur itu bagi aplikasi pihak ketiga, dan sebagian — terutama
  Anthropic sejak 2026 — aktif menegakkan larangan token langganan di alat
  pihak ketiga. **Akun bisa dibatasi atau disuspend.** Fitur ini opt-in,
  diperingatkan jelas di aplikasi, dan **bukan** jalur yang disarankan. Baca
  [docs/SUBSCRIPTION-LOGIN.md](docs/SUBSCRIPTION-LOGIN.md) sebelum
  menyentuhnya.
- Opsi aman yang resmi tetap: **CLI resmi di mesinmu sendiri** (jalur README
  ini) atau **API key milikmu sendiri**.

AllBot adalah proyek open source independen, tidak berafiliasi dengan
Anthropic, OpenAI, Google, Meta, GitHub, xAI, atau provider mana pun. Semua
nama produk adalah milik pemiliknya masing-masing.

## Roadmap

- [x] MVP: daftar bot, chat streaming, registry engine, riwayat, UI PWA
- [x] Login Clerk (Google/GitHub/email) + allowlist email
- [x] Delegasi Chief: Chief membagi subtugas ke Research/custom bot
- [x] Memori bersama yang disuntikkan ke prompt semua bot
- [x] Group chat: beberapa bot dalam satu ruang, Chief jadi moderator
- [x] Tugas terjadwal per bot (harian/mingguan/interval) + notifikasi
- [x] Lampiran file/gambar + unduh file per bot
- [x] Input suara + jawaban dibacakan (API speech browser)
- [x] Persetujuan aksi untuk permintaan sensitif (kirim/posting/hapus/bayar…)
- [x] Pencarian riwayat antar-bot, template bot
- [x] Sync HP ↔ laptop via Clerk + server milikmu sendiri
- [x] Estimasi usage/kuota + Chief otomatis memilih engine yang lebih longgar
- [ ] Resume sesi engine, bukan memutar ulang riwayat
- [ ] Multi-user dengan daftar bot per pengguna
- [ ] Installer VPS satu perintah dengan tunnel + HTTPS
- [ ] 🧪 Aplikasi Android: naik kelas dari eksperimental/beta ke rilis bertanda tangan

Daftar lengkap: [docs/ROADMAP.md](docs/ROADMAP.md).

## Dokumentasi

| Dokumen | Isinya |
|---|---|
| [docs/FEATURES.md](docs/FEATURES.md) | Semua fitur, cara kerjanya, batas jujurnya (Inggris) |
| [docs/ENGINES.md](docs/ENGINES.md) | Semua AI yang bisa kamu login-i, caranya, dan tautan vendor |
| [docs/AUTH-CLERK.md](docs/AUTH-CLERK.md) | Setup login Clerk |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Bagaimana server, runner, dan auth saling terhubung |
| [docs/TERMINAL-LOKAL.md](docs/TERMINAL-LOKAL.md) | 🧪 Beta Android: terminal lokal di HP-mu |
| [docs/SUBSCRIPTION-LOGIN.md](docs/SUBSCRIPTION-LOGIN.md) | ⚠️ OAuth langganan eksperimental + risikonya |
| [docs/MARKETPLACE.md](docs/MARKETPLACE.md) | Marketplace skill/konektor, install satu klik |
| [docs/TEAM.md](docs/TEAM.md) | Peran tim, undangan, bot bersama/pribadi |
| [docs/I18N.md](docs/I18N.md) | Bahasa UI (id/en/es/ja) |
| [docs/DEVICE-TESTING.md](docs/DEVICE-TESTING.md) | Matriks uji perangkat + smoke test |
| [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) | Audit keamanan + perbaikan |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Yang sudah jadi, yang berikutnya |
| [README.md](README.md) | README ini dalam bahasa Inggris |

## Kontribusi

Kontribusi diterima — terutama engine baru. Tambahkan engine ke
`src/engines.mjs` dengan perintah headless resmi dan cara loginnya, lalu
dokumentasikan di `docs/ENGINES.md` dengan tautan ke dokumentasi vendor.
**Hanya CLI/API resmi — tanpa token scraping.** Pertahankan server hanya
Node stdlib dan UI tanpa dependensi, pastikan `npm test` lolos, dan jaga PR
kecil serta fokus. Lihat [CONTRIBUTING.md](CONTRIBUTING.md).

## Lisensi

[MIT](LICENSE) © Ahmad Hirzi Ainul Amin
