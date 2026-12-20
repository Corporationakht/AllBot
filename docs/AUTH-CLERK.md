# Login AllBot dengan Clerk

AllBot memakai [Clerk](https://clerk.com) untuk login pengguna: Google,
GitHub, email, dan provider sosial lain yang kamu aktifkan di dashboard
Clerk. Clerk adalah layanan SaaS (bukan open source, tidak dipasang di
server sendiri), tetapi gratis untuk pemakaian pribadi dan tidak membebani
VPS: AllBot hanya memverifikasi token sesi Clerk di backend.

> Login Clerk ini untuk **pengguna AllBot**. Login langganan AI
> (Claude Code, Codex, Muse, Gemini, dst.) tetap lewat CLI resmi tiap
> engine di server — lihat [ENGINES.md](ENGINES.md). Keduanya terpisah.

## Free tier (dicek 20 Des 2026)

Dari halaman [pricing Clerk](https://clerk.com/pricing):

- Plan **Hobby gratis**, tanpa kartu kredit.
- **50.000 monthly retained users (MRU) per aplikasi** — pengguna dihitung
  bila kembali minimal 24 jam setelah daftar.
- **Maksimal 3 social connection** di plan gratis (mis. Google + GitHub +
  satu lagi). Email/password tidak dihitung sebagai social connection.
- Aplikasi tidak terbatas jumlahnya.

Untuk AllBot pribadi (1 pengguna) ini jauh lebih dari cukup. Harga dan
batas bisa berubah; cek halaman pricing sebelum mengandalkan angkanya.

## 1. Buat aplikasi Clerk

1. Daftar di [dashboard.clerk.com](https://dashboard.clerk.com) (bisa
   login dengan Google/GitHub).
2. **Create application**, beri nama mis. `AllBot`.
3. Saat pembuatan, centang metode login yang diinginkan: **Google**,
   **GitHub**, dan **Email** (password atau kode email). Ingat batas
   3 social connection di plan gratis — pilih yang benar-benar dipakai.
4. Metode lain bisa diubah kapan saja di **Configure → User & authentication**
   (email, username, phone) dan **Configure → SSO connections**
   (Google, GitHub, Apple, Microsoft, Facebook, Discord, dll.).

## 2. Ambil API keys

Di **Configure → API keys** ada dua kunci:

| Kunci | Untuk apa | Rahasia? |
|---|---|---|
| **Publishable key** (`pk_test_…` / `pk_live_…`) | Dimuat frontend, AllBot menyajikannya lewat `/api/config` | Tidak, aman di browser |
| **Secret key** (`sk_test_…` / `sk_live_…`) | Backend API Clerk | **Ya.** AllBot saat ini tidak membutuhkannya (verifikasi token memakai JWKS publik). Bila diisi, hanya di environment server, jangan pernah ke frontend/repo |

Mulai dengan instance **Development** (`pk_test_`) untuk mencoba, lalu
buat instance **Production** (`pk_live_`) dengan domainmu untuk pemakaian
sehari-hari.

## 3. Isi environment AllBot

Salin `.env.example` dan isi di environment server / unit systemd:

```bash
CLERK_PUBLISHABLE_KEY=pk_test_xxxxxxxx
# Opsional; diturunkan otomatis dari publishable key bila kosong.
# CLERK_FRONTEND_API_URL=https://nama-instance.clerk.accounts.dev
# Opsional, server saja, tidak wajib:
# CLERK_SECRET_KEY=sk_test_xxxxxxxx

# Sangat disarankan: hanya email ini yang boleh memakai AllBot.
ALLBOT_ALLOWED_EMAILS=emailkamu@gmail.com
# Opsional: origin yang boleh muncul di klaim azp token.
ALLBOT_AUTHORIZED_PARTIES=https://allbot.domainmu.id,http://localhost:8787
```

Jalankan dengan env tersebut, mis. `node --env-file=.env src/server.mjs`
atau `Environment=` / `EnvironmentFile=` di systemd (lihat
[`deploy/allbot.service`](../deploy/allbot.service)).

Tanpa `CLERK_PUBLISHABLE_KEY`, AllBot jalan dalam **mode lokal/demo**:
semua yang bisa menjangkau server bisa memakai bot, dan UI menampilkan
peringatan. Mode ini hanya untuk mencoba di `127.0.0.1`. Token bersama
lama (`ALLBOT_TOKEN`) tetap didukung sebagai alternatif/bypass.

## 4. Allowlist email (penting)

Siapa pun bisa daftar di aplikasi Clerk-mu bila sign-up terbuka, jadi
batasi siapa yang boleh memakai bot/langgananmu:

1. Isi `ALLBOT_ALLOWED_EMAILS` dengan emailmu (pisahkan koma bila lebih
   dari satu).
2. Token sesi Clerk bawaan **tidak** membawa email. Tambahkan klaim email:
   dashboard Clerk → **Sessions → Customize session token → Edit**, isi
   Claims:

   ```json
   {
     "email": "{{user.primary_email_address}}",
     "email_verified": "{{user.email_verified}}"
   }
   ```

   Lalu **Save**. Token baru (refresh ±60 detik / login ulang) akan
   membawa klaim tersebut.
3. Bila allowlist terisi tetapi token tidak punya klaim email, AllBot
   menolak dengan pesan yang menjelaskan langkah di atas (fail-closed,
   bukan diam-diam mengizinkan).

Alternatif tambahan: matikan sign-up publik di dashboard Clerk setelah
akunmu dibuat, atau pakai mode restricted/invitation bila tersedia di
plan-mu.

## 5. Domain, origin, dan APK

- **Development**: instance `*.clerk.accounts.dev` bisa dipakai dari
  `http://localhost:8787` dan URL tunnel untuk mencoba.
- **Production**: Clerk meminta domain sendiri. Di **Configure → Domains**
  ikuti petunjuk DNS untuk subdomain Frontend API (mis.
  `clerk.domainmu.id`), dan sajikan AllBot lewat HTTPS di domain/subdomain
  yang sama keluarga, mis. `https://allbot.domainmu.id` di belakang
  reverse proxy/tunnel. Isi origin itu di `ALLBOT_AUTHORIZED_PARTIES`.
- **APK Android (eksperimental)**: APK adalah aplikasi native (bukan
  WebView); login Clerk dibuka lewat browser sistem HP lalu kembali ke
  aplikasi lewat deep link. Jalur utama AllBot tetap server + web/PWA —
  APK masih eksperimental dan belakangan, lihat
  [ARCHITECTURE.md](ARCHITECTURE.md) dan [ROADMAP.md](ROADMAP.md).
  Login Clerk ini juga terpisah dari login langganan AI di APK
  ([TERMINAL-LOKAL.md](TERMINAL-LOKAL.md),
  [SUBSCRIPTION-LOGIN.md](SUBSCRIPTION-LOGIN.md)).
- Jangan membuka AllBot ke internet tanpa Clerk + allowlist (atau token
  lama yang panjang): bot menjalankan CLI dengan akun langgananmu.

## Cara kerja di AllBot

- Frontend mengambil publishable key dari `GET /api/config` (secret key
  tidak pernah dikirim), memuat ClerkJS + UI resmi dari Frontend API
  instance-mu (`@clerk/clerk-js@6`, `@clerk/ui@1`), dan menampilkan
  komponen SignIn bawaan Clerk. Provider yang tampil mengikuti pengaturan
  dashboard.
- Setiap panggilan API mengirim `Authorization: Bearer <session token>`.
- Backend Node (stdlib saja, tanpa SDK) memverifikasi token secara manual:
  signature **RS256** terhadap JWKS
  `https://<frontend-api>/.well-known/jwks.json` (di-cache, refresh saat
  rotasi kunci), `iss` harus instance-mu, `exp`/`nbf` dicek, `azp` dicek
  bila `ALLBOT_AUTHORIZED_PARTIES` diisi, lalu allowlist email.
- Semua `/api/*` dilindungi kecuali `/api/health` dan `/api/config`.
  Tanpa token → `401`; email di luar allowlist → `403`.

## Troubleshooting

| Gejala | Penyebab / perbaikan |
|---|---|
| Layar login tidak muncul, mode lokal | `CLERK_PUBLISHABLE_KEY` belum terbaca server; cek env systemd lalu restart |
| `401 Sign in with Clerk…` | Sesi kedaluwarsa; login ulang |
| `403 …no email claim` | Klaim email belum ditambah (langkah 4) atau token lama; login ulang |
| `403 not on the allowlist` | Email login berbeda dari `ALLBOT_ALLOWED_EMAILS` |
| `401 …origin that is not allowed` | Origin AllBot belum ada di `ALLBOT_AUTHORIZED_PARTIES` |
| Login Clerk di APK gagal kembali ke aplikasi | APK eksperimental; pakai web/PWA di browser HP, atau provider lain (GitHub/email) |
| `503 Cannot reach Clerk JWKS` | Server tidak bisa menjangkau Frontend API Clerk; cek jaringan/DNS VPS |

## Referensi

- Clerk pricing: https://clerk.com/pricing
- JavaScript quickstart: https://clerk.com/docs/js-frontend/getting-started/quickstart
- Customize session token: https://clerk.com/docs/guides/sessions/customize-session-tokens
- Manual JWT verification: https://clerk.com/docs/guides/sessions/manual-jwt-verification
