# Draft pengumuman AllBot (belum diterbitkan)

> DRAFT untuk ditinjau dan disetujui pemilik. Jangan posting sebelum
> rilis/tag benar-benar dibuat dan item P0 keamanan diputuskan
> (lihat `docs/SECURITY-AUDIT.md` dan `v1-checklist.md`).
> Placeholder bertanda `[…]` wajib diisi/dihapus sebelum tayang.
> Versi Indonesia untuk audiens pemilik; versi Inggris untuk
> GitHub/README/komunitas open source.

---

## Versi Indonesia (Threads/IG/TikTok/Telegram)

Kenalin **AllBot** 🤖 — satu aplikasi chat buat tim AI kamu sendiri.

Kalau kamu langganan Claude, ChatGPT, Gemini, dan kawan-kawan, kamu
pasti capek pindah-pindah aplikasi. AllBot menyatukannya: kamu chat
ke **Chief**, dia bagi tugas ke **Research** dan bot custom buatanmu,
lalu menggabungkan hasilnya.

Cara kerjanya jujur dan sederhana:

- AllBot jalan di komputer/server **kamu sendiri** (self-hosted,
  open source, gratis). Nggak ada cloud AllBot.
- Tiap bot memakai **CLI resmi provider** yang sudah kamu login
  pakai langgananmu sendiri. AllBot cuma jembatan + UI chat-nya.
- Ada memori bersama, jadwal tugas, lampiran file, grup chat
  antar-bot, konektor (GitHub, Telegram, Google, dll.), browser
  agent, dan skill yang bisa dipasang dari GitHub.
- Login ramah pakai Clerk (Google/email) + allowlist, jadi HP dan
  laptop bisa membuka server yang sama.

Yang perlu kamu tahu sebelum coba (biar nggak kaget):

- Ini masih **beta** dan ditujukan buat yang nyaman jalanin server
  sendiri (Node.js ≥ 20 + CLI provider terpasang & sudah login).
- Sync = satu server, banyak layar. Bukan peer-to-peer, bukan
  offline.
- Bot **tidak di-sandbox**: CLI-nya jalan sebagai user di mesinmu.
  Jangan pernah buka AllBot ke internet tanpa Clerk + allowlist
  email + HTTPS.
- Desktop masih scaffold (build sendiri, belum signed); Android
  jalur terpisah.

Repo: [link repo] · Panduan mulai: [link docs] · Demo: [link video]

Coba jalanin lokal dulu, kenalan sama Chief & Research. Feedback dan
issue sangat diterima 🙏

---

## English version (GitHub release / community posts)

Introducing **AllBot** 🤖 — one chat app for your own team of AI bots.

If you pay for Claude, ChatGPT, Gemini, and friends, you know the
tab-switching fatigue. AllBot puts them in one place: you talk to
**Chief**, it delegates to **Research** and your custom bots, then
combines the results into one answer.

How it works, honestly:

- AllBot runs on **your own machine/server** (self-hosted, open
  source, MIT). There is no AllBot cloud and no AllBot account.
- Each bot runs the **provider's official CLI**, already signed in
  with your own subscription on your machine. AllBot is the bridge
  and the chat UI — it does not provide AI access itself.
- Shared memory, scheduled tasks, file attachments, group chat,
  connectors (GitHub, Telegram, Google read-only, WhatsApp, Zernio,
  webhook, RSS), a browser agent, a safe-list computer panel, and
  skills installable from public GitHub repos.
- Friendly Clerk sign-in (Google/email) with an email allowlist, so
  your phone and laptop can open the same server.

Before you try it:

- This is a **beta** for people comfortable running their own server
  (Node.js ≥ 20 plus at least one provider CLI installed and signed
  in; a built-in mock engine lets you look around first).
- Sync means one server, many screens — not peer-to-peer, no
  offline chat. Provider sign-ins live on the server machine.
- Bots are **not sandboxed**: their CLIs run as your OS user. Never
  expose AllBot to the internet without Clerk, an email allowlist,
  and HTTPS. Anyone who can call the API should be treated as the
  machine owner.
- Usage numbers are local estimates (AllBot cannot read provider
  quota), approvals are keyword-based reminders rather than a
  security boundary, desktop builds are unsigned scaffolds, and the
  Android app is a separate track.

Repo: [repo link] · Getting started: [docs link] · Demo: [video link]

Run it locally first and meet Chief & Research. Issues and feedback
welcome 🙏

---

## Catatan pemakaian draft

- Jangan sebut nomor versi/tag/unduhan sebelum rilisnya benar-benar
  ada; sesuaikan dengan `changelog-draft.md` saat itu.
- Jangan klaim afiliasi resmi dengan Anthropic/OpenAI/Google/Meta/
  GitHub/dll.; nama provider disebut hanya untuk menjelaskan CLI
  mana yang didukung.
- Bila item P0 audit keamanan belum selesai saat pengumuman tayang,
  pertahankan paragraf peringatan apa adanya — jangan dilembutkan.
- Screenshot/video pendamping: pakai naskah `demo-video-script.md`,
  pastikan tidak ada token/email/file pribadi yang terlihat.
