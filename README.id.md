# AllBot 🤖

**Satu aplikasi chat untuk tim bot AI — tiap bot memakai langganan AI yang sudah kamu bayar.**

AllBot jalan di VPS sendiri. Tiap bot digerakkan lewat CLI resmi penyedianya,
login dengan akunmu sendiri: Claude Code, Codex, Muse, Antigravity (Gemini),
Copilot, Grok Build, Cursor, OpenCode, Kimi, Amp, Kiro, Cline, dan lainnya.
Buka satu aplikasi di HP, pilih bot, chat.

## Mulai cepat

```bash
git clone https://github.com/Corporationakht/AllBot.git
cd AllBot
cp config/allbot.config.example.json config/allbot.config.json
npm start            # http://127.0.0.1:8787
npm run check-engines
```

Tanpa dependensi. Node.js ≥ 20 saja.

## Bot contoh

Ketua (Claude Code), Konten (Claude Code), Server (Codex), Riset
(Antigravity), Coding (Codex), Demo (mock, tanpa akun). Ubah di
`config/allbot.config.json`: nama, emoji, engine, instruksi peran, folder
kerja sendiri per bot.

## Login langganan

Login sekali per engine di mesin AllBot lewat CLI resminya. AllBot tidak
pernah melihat/menyimpan kredensialmu. Daftar lengkap + cara login:
[docs/ENGINES.md](docs/ENGINES.md).

Di APK, layar **🔑 Akun AI** juga bisa login langganan langsung di HP
(ChatGPT, Claude, Gemini, Copilot, Grok, Muse): token terenkripsi
hanya di HP pengguna, chat jalan lokal dari HP. Ini bukan jalur resmi
pihak ketiga dan berisiko suspend — baca
[docs/SUBSCRIPTION-LOGIN.md](docs/SUBSCRIPTION-LOGIN.md) dulu.

## Aplikasi HP

- Web/PWA: buka URL server di HP, "Tambah ke layar utama".
- APK Android native (bukan WebView): bot, riwayat, dan pengaturan
  tersimpan di SQLite HP; API key terenkripsi Android KeyStore. Bot jalan
  langsung dari HP pakai API key milikmu sendiri (OpenAI-compatible,
  Anthropic, Gemini API, streaming), atau lewat server AllBot milikmu
  sendiri untuk CLI langganan yang tidak bisa jalan di Android. Tiap
  pengguna pakai HP, key, dan servernya sendiri — VPS pemilik proyek
  tidak dipakai orang lain. Login Clerk lewat browser sistem. Build:
  `android/build-apk-manual.sh` (JDK 17 + Android SDK 34).

## Login pengguna (Clerk)

Login AllBot memakai [Clerk](https://clerk.com): Google, GitHub, email,
dan provider lain yang diaktifkan di dashboard Clerk. Plan Hobby gratis
(50.000 monthly retained users, maks. 3 social connection, dicek Des 2026)
cukup untuk pemakaian pribadi. Isi `CLERK_PUBLISHABLE_KEY` +
`ALLBOT_ALLOWED_EMAILS` agar hanya kamu yang bisa memakai bot. Tanpa
Clerk, AllBot mode lokal/demo dengan peringatan — hanya untuk
`127.0.0.1`. Token lama `ALLBOT_TOKEN` tetap didukung.
Panduan lengkap: [docs/AUTH-CLERK.md](docs/AUTH-CLERK.md).

## Keamanan

CLI dijalankan tanpa shell, prompt satu argumen, folder kerja per bot,
timeout, batas output, login Clerk terverifikasi di server (RS256/JWKS),
allowlist email, token lama `ALLBOT_TOKEN`, riwayat JSON lokal.

Lisensi MIT © Ahmad Hirzi Ainul Amin
