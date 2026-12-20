# Naskah video demo AllBot (draft, ±90–120 detik)

> Draft naskah untuk ditinjau pemilik — belum direkam, belum
> diposting. Tujuan: menunjukkan AllBot apa adanya (self-hosted,
> bot Chief + Research, CLI langganan sendiri), bukan menjanjikan
> fitur yang belum ada. Narasi Bahasa Indonesia santai; teks layar
> singkat supaya enak dibaca di HP.

## Persiapan sebelum rekam (checklist)

- [ ] Server jalan lokal (`npm start`, `127.0.0.1:8787`), UI bersih:
      tidak ada token, email pribadi, nama file pribadi, atau
      notifikasi pribadi yang ikut terekam.
- [ ] Minimal satu engine CLI asli sudah login (untuk adegan chat
      nyata), atau pakai engine **mock** dan katakan di video bahwa
      itu mode demo. Jangan pura-pura balasan mock adalah AI asli.
- [ ] Siapkan 1 custom bot contoh (mis. "Konten") dan 1 file contoh
      aman untuk lampiran (bukan dokumen pribadi).
- [ ] Matikan notifikasi OS; rekam layar 16:9 untuk YouTube dan/atau
      crop 9:16 untuk Shorts/Reels/TikTok dari rekaman yang sama.
- [ ] Jangan tampilkan `.env`, halaman token konektor yang sudah
      terisi, atau alamat server pribadi/VPS.

## Naskah per adegan

### 0:00–0:08 — Hook

- **Layar:** UI AllBot terbuka, sidebar Chief + Research terlihat,
  logo jelas. Zoom pelan ke daftar bot.
- **Narasi:** "Punya langganan Claude, ChatGPT, Gemini, tapi
  pindah-pindah aplikasi terus? Ini AllBot: satu aplikasi chat buat
  tim AI kamu sendiri."
- **Teks layar:** `AllBot — satu app, semua AI langgananmu`

### 0:08–0:25 — Konsep jujur

- **Layar:** Klik panel "AI accounts & CLI status", tunjukkan engine
  yang Ready. Lalu kembali ke chat Chief.
- **Narasi:** "AllBot jalan di komputer atau server kamu sendiri.
  Tiap bot memakai CLI resmi provider yang sudah kamu login pakai
  langgananmu. Nggak ada cloud AllBot, nggak ada akun baru."
- **Teks layar:** `Self-hosted · CLI resmi provider · data di mesinmu`

### 0:25–0:45 — Chief + Research kerja bareng

- **Layar:** Ketik ke Chief contoh nyata, mis.
  "@Research cek fakta terbaru soal … lalu ringkas buat saya."
  Tunjukkan indikator delegasi, lalu jawaban gabungan Chief.
  (Potong waktu tunggu dengan jump-cut; jangan percepat sampai
  terkesan instan.)
- **Narasi:** "Awalnya cuma dua bot: Chief yang mengatur dan
  menggabungkan hasil, Research yang cek fakta. Kamu chat ke Chief,
  dia yang bagi tugas."
- **Teks layar:** `Chief bagi tugas → Research cek fakta → Chief ringkas`

### 0:45–1:00 — Custom bot + template

- **Layar:** Klik ＋ Custom bot, isi nama "Konten", pilih engine,
  simpan. Sekilas buka Templates.
- **Narasi:** "Butuh bot khusus? Tambah sendiri, pilih engine-nya,
  atau mulai dari template. Tiap bot punya riwayat dan folder
  kerjanya sendiri."
- **Teks layar:** `＋ Custom bot · template siap pakai`

### 1:00–1:15 — Fitur pendukung (montase cepat)

- **Layar:** Bergantian 2–3 detik: Memory, Schedules, lampiran file
  di composer, grup chat, Skills (install dari GitHub — cukup
  tampilkan dialognya, jangan install repo acak saat rekam).
- **Narasi:** "Ada memori bersama buat semua bot, jadwal tugas
  otomatis, lampiran file, grup chat antar-bot, sampai skill yang
  bisa dipasang dari GitHub."
- **Teks layar:** `Memory · Schedules · Files · Group chat · Skills`

### 1:15–1:30 — Batas yang jujur + keamanan

- **Layar:** Tunjukkan dialog Approvals atau panel Sync; teks layar
  yang menonjol.
- **Narasi:** "Jujur aja: ini masih beta. Sync-nya satu server buat
  HP dan laptop, bukan peer-to-peer. Dan karena bot jalan di
  mesinmu, jangan pernah buka AllBot ke internet tanpa login Clerk
  dan allowlist email."
- **Teks layar:** `Beta · satu server, banyak layar · jangan expose tanpa auth`

### 1:30–1:45 — Penutup / CTA

- **Layar:** Kembali ke chat Chief, logo, alamat repo (placeholder
  sampai rilis resmi ada).
- **Narasi:** "AllBot open source dan gratis. Link repo ada di
  deskripsi — coba jalanin lokal dulu, kenalan sama Chief dan
  Research."
- **Teks layar:** `github.com/Corporationakht/AllBot` *(placeholder —
  pastikan repo publik & rilis siap sebelum video tayang)*

## Yang tidak boleh diklaim di video

- "Semua AI dalam satu langganan" — tiap bot tetap memakai
  langganan/akun provider masing-masing; AllBot tidak menyediakan
  akses AI.
- "Aman dibuka ke internet" / "sandbox" — bot CLI tidak di-sandbox;
  mode lokal tanpa auth hanya untuk `127.0.0.1`.
- "Sinkron otomatis antar perangkat" tanpa menyebut satu server;
  "push notification" tanpa menyebut syarat VAPID + HTTPS.
- "Desktop/Android siap unduh" — desktop masih scaffold unsigned,
  Android jalur terpisah; sebut hanya bila build resminya memang
  sudah diterbitkan pemilik.
- Angka kuota/provider seolah dibaca AllBot — panel usage hanya
  estimasi lokal.
- Logo/merek provider seolah AllBot berafiliasi resmi dengan
  Anthropic/OpenAI/Google/dll.

## Varian pendek (30 detik, opsional)

Hook (0:00–0:05) → Chief delegasi ke Research (0:05–0:18) →
montase fitur (0:18–0:25) → CTA repo (0:25–0:30), dengan teks layar
yang sama dan satu baris kejujuran: `Beta · self-hosted · pakai
langgananmu sendiri`.
