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

## Aplikasi HP

- Web/PWA: buka URL server di HP, "Tambah ke layar utama".
- APK Android: folder [`android/`](android/), build dengan
  `android/build-apk.sh` (JDK 17 + Android SDK).

## Keamanan

CLI dijalankan tanpa shell, prompt satu argumen, folder kerja per bot,
timeout, batas output, token opsional `ALLBOT_TOKEN`, riwayat JSON lokal.

Lisensi MIT © Ahmad Hirzi Ainul Amin
