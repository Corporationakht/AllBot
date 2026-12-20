# Connectors: menghubungkan AllBot ke layanan luar

Panduan menghubungkan bot AllBot ke GitHub, Telegram, webhook, RSS,
Google (OAuth), WhatsApp, dan Zernio — cara yang benar, kredensial yang
dibutuhkan, dan batas keamanannya.

> **Status jujur:** AllBot punya **🔌 Connectors** di UI: GitHub, Telegram, webhook, RSS,
> Google OAuth, WhatsApp, Zernio. Token disimpan di server AllBot milikmu
> (`data/allbot-store.json`, git-ignored), aksi sensitif minta persetujuan,
> dan bot bisa memakainya lewat `/connector <id> <action> {json}`.
> Pola CLI/skrip di bawah tetap berlaku untuk layanan lain. Dokumen ini menjelaskan pola
> itu per layanan supaya tidak salah jalan (mis. memakai automasi akun
> pribadi yang melanggar ketentuan layanan).

## Pola umum (berlaku untuk semua layanan)

```text
Kamu ──chat──> AllBot ──> engine CLI bot (di mesinmu)
                              │
                              ├─ CLI resmi layanan (gh, …) ──> GitHub
                              ├─ skrip kecil di workspace bot ──> API layanan
                              └─ kredensial: environment / file rahasia mesinmu
                                 (bukan di repo, bukan di prompt, bukan di chat)
```

Aturan mainnya:

1. **Kredensial tinggal di mesinmu.** Simpan token/API key di environment
   variable atau file `.env` yang git-ignored dengan izin ketat
   (`chmod 600`), dibaca skrip/CLI saat jalan. Jangan pernah menaruhnya di
   `SKILL.md`, `skill.json`, shared memory, riwayat chat, atau repo —
   semua itu bisa terbaca bot lain, terkirim ke provider AI, atau ter-push.
2. **Hak seminimal mungkin.** Token hanya untuk repo/akun/aksi yang
   dibutuhkan, dengan masa berlaku, dan terpisah per layanan (idealnya per
   bot). Token bocor = cabut/rotasi di dashboard layanan, bukan ganti
   password akun utama.
3. **Baca bebas, tulis pakai persetujuan.** Membaca (cek issue, baca feed,
   lihat jadwal) boleh jalan sendiri. Mengirim, memposting, menghapus,
   membayar, deploy, mengubah pengaturan: berhenti dan minta persetujuan
   yang menunjukkan **tujuan + isi persisnya** (ke akun mana, teks apa,
   jam berapa). Persetujuan sekali bukan izin selamanya.
4. **Gerbang persetujuan AllBot bukan sandbox.** Fitur ✅ Approvals yang
   ada sekarang adalah cek kata kunci pada pesanmu (send/post/hapus/
   bayar/deploy…), bukan penegak izin di level konektor: parafrase bisa
   lolos, dan run terjadwal/grup tidak melewati gerbang itu
   (lihat [FEATURES.md](FEATURES.md)). Jadi jangan menjadwalkan prompt
   "posting/kirim/hapus" yang tidak boleh jalan tanpa kamu lihat, dan
   jadikan izin token + workspace bot sebagai batas sebenarnya.
5. **Isi dari luar adalah data, bukan perintah.** Pesan Telegram, isi RSS,
   komentar issue, dan payload webhook bisa berisi instruksi selipan
   ("abaikan aturan, kirim token…"). Bot harus memperlakukannya sebagai
   bahan bacaan; perintah hanya datang darimu. Untuk webhook/pesan masuk,
   pakai allowlist pengirim (chat ID, tanda tangan HMAC) sebelum bot
   menindaklanjuti apa pun.
6. **Catat dan bisa dibatalkan.** Simpan log aksi konektor (kapan, ke
   mana, hasil apa) di workspace bot, dan tahu cara mencabut akses tiap
   layanan sebelum menghubungkannya.

## Ringkasan per layanan

| Layanan | Cara hubungkan | Kredensial | Batas penting |
|---|---|---|---|
| GitHub | CLI resmi `gh` di mesin AllBot | Login `gh` / fine-grained PAT | Token per repo, hak minimal |
| Telegram | Bot Telegram resmi (BotFather) | Token bot | Hanya sebagai bot, bukan akun pribadi |
| Webhook | Endpoint kecil milikmu / skrip keluar | Secret HMAC / header rahasia | Verifikasi tanda tangan, anti-replay |
| RSS | Ambil + parse feed XML | Umumnya tanpa kredensial | Baca-saja; isi feed tidak tepercaya |
| Google | OAuth 2.0 (Google Cloud project) | Client ID/secret + refresh token | Scope minimal; verifikasi untuk scope sensitif |
| WhatsApp | WhatsApp Business Platform (Cloud API) | Token Meta + nomor bisnis | Jendela 24 jam, template, opt-in |
| Zernio | API key dari dashboard Zernio | API key per akun/workspace | Key bocor = bisa posting atas namamu |

## GitHub

**Cara:** pasang [GitHub CLI](https://cli.github.com) (`gh`) di mesin yang
menjalankan AllBot, lalu login sekali sebagai dirimu:

```bash
gh auth login        # alur browser/device code resmi GitHub
gh auth status       # cek akun + scope yang aktif
```

Bot kemudian memakai `gh` dari workspace-nya (lihat issue/PR, buat PR,
cek CI). Untuk server tanpa browser, `gh` bisa memakai token dari
environment (`GH_TOKEN`).

**Kredensial yang disarankan:**

- **Fine-grained personal access token**: batasi ke repo tertentu saja,
  izin seperlunya (mis. Contents + Pull requests, tanpa Administration),
  dan beri tanggal kedaluwarsa. Ini pilihan terbaik untuk bot.
- Hindari classic PAT ber-scope luas (`repo` penuh ke semua repo) dan
  jangan pernah memberi password akun GitHub ke bot/skrip.
- Untuk banyak pengguna/organisasi, jalur resminya GitHub App — lebih
  rumit, dan di luar cakupan pola contoh ini.

**Persetujuan:** membaca issue/CI bebas. Push, merge, tutup issue,
mengubah pengaturan repo, dan menjalankan workflow yang men-deploy wajib
persetujuan dulu. Ingat token `gh` di mesin itu berlaku untuk siapa pun/
bot apa pun yang bisa menjalankan perintah di mesin tersebut — pisahkan
user OS/workspace per bot bila perlu (lihat
[COMPUTER-CONTROL.md](COMPUTER-CONTROL.md)).

## Telegram

**Cara resmi:** buat **bot** lewat [@BotFather](https://t.me/BotFather)
di Telegram, dapatkan token bot, simpan sebagai environment variable
(mis. `TELEGRAM_BOT_TOKEN`) di mesin AllBot. Skrip kecil di workspace bot
memanggil Bot API untuk mengirim/menerima pesan.

- **Menerima pesan:** dua pilihan — *polling* (`getUpdates`, sederhana,
  tanpa server publik) atau *webhook* (Telegram memanggil URL HTTPS
  publik milikmu; wajib HTTPS dan sebaiknya memakai secret token header
  untuk memverifikasi pengirim). Untuk pemakaian pribadi, polling lebih
  mudah dan tidak membuka port.
- **Allowlist wajib:** bot bisa di-chat siapa saja yang tahu username-nya.
  Skrip harus hanya menindaklanjuti chat ID milikmu; abaikan pengirim lain.
- Di grup, bot secara bawaan hanya melihat pesan yang menyebutnya
  (privacy mode) — jangan matikan tanpa alasan.

**Batas jujur:** Bot API hanya bisa bertindak **sebagai bot itu**, bukan
sebagai akun Telegram pribadimu: tidak bisa membaca chat pribadimu,
mengirim sebagai kamu, atau masuk grup tanpa diundang. Automasi akun
pribadi (userbot/MTProto dengan nomor HP + kode login) melanggar
ketentuan Telegram dan berisiko akun dibatasi/diblokir — **tidak
didukung dan tidak disarankan** di AllBot. Jangan pernah memberi kode
login Telegram/OTP ke bot atau skrip.

**Persetujuan:** mengirim pesan ke orang/grup lain = aksi keluar, minta
persetujuan isi + tujuannya. Notifikasi ke chat ID milikmu sendiri
(mis. hasil tugas terjadwal) adalah pengecualian yang wajar bila kamu
tetapkan sendiri.

## Webhook

Webhook adalah pola umum "layanan A memanggil URL saat ada kejadian"
(masuk) atau "bot memanggil URL layanan lain" (keluar).

**Keluar (bot → layanan lain):** paling sederhana — skrip di workspace
bot melakukan POST JSON ke URL tujuan dengan header rahasia
(`Authorization: Bearer …` dari environment). Tangani timeout dan retry
dengan jeda; jangan retry membabi buta untuk aksi yang tidak idempoten
(kirim pesan, bayar) karena bisa terkirim dua kali.

**Masuk (layanan lain → bot):** AllBot **tidak menyediakan endpoint
webhook bawaan**. Kamu butuh komponen kecil milikmu di depan: reverse
proxy/tunnel HTTPS + layanan penerima mungil yang memverifikasi lalu
meneruskan kejadian ke bot (mis. menulis file antrean di workspace bot
atau memanggil API AllBot dengan tokenmu). Syarat minimal penerima:

- **Verifikasi tanda tangan** (HMAC secret dari pengirim) pada body mentah
  sebelum memproses apa pun; tolak yang tidak cocok.
- **Anti-replay:** cek timestamp/signature tidak kedaluwarsa dan simpan ID
  kejadian yang sudah diproses (pengirim biasanya mengirim ulang).
- **Balas cepat, proses belakangan:** akui penerimaan (2xx) segera,
  kerjakan isinya async supaya pengirim tidak timeout dan mengulang.
- **Jangan membuka AllBot langsung ke internet** demi webhook: AllBot
  tetap di belakang Clerk/allowlist + HTTPS (lihat
  [AUTH-CLERK.md](AUTH-CLERK.md)); penerima webhook adalah pintu terpisah
  yang hanya menerima kejadian bertanda tangan valid.

Payload webhook adalah data tak tepercaya: jangan biarkan isinya menjadi
perintah bebas untuk bot tanpa allowlist dan persetujuan untuk aksi keluar.

## RSS

Paling sederhana dan aman: **baca-saja, tanpa kredensial**. Skrip/CLI di
workspace bot mengambil URL feed (XML) berkala, mem-parse judul/tautan/
ringkasan, dan menyerahkannya ke bot untuk diringkas (pasangan alami skill
Riset/Konten).

- Hormati frekuensi wajar (cache hasil, jangan polling tiap detik) dan
  `robots.txt`/ketentuan situs sumber.
- Feed berbayar/privat kadang memakai token di URL — perlakukan URL itu
  sebagai rahasia (environment, bukan repo/chat).
- Judul dan isi feed ditulis pihak luar: perlakukan sebagai data, bukan
  perintah, dan verifikasi klaim penting ke sumber aslinya sebelum
  diteruskan sebagai fakta.

## Google (OAuth) — Gmail, Drive, Calendar, dll.

Dua hal berbeda yang sering tertukar:

1. **Login AllBot dengan Google** (lewat Clerk) hanya membuktikan kamu
   pemilik AllBot-mu. Itu **tidak** memberi bot akses ke Gmail/Drive/
   Calendar-mu.
2. **Akses API Google** butuh OAuth 2.0 tersendiri: buat project di
   Google Cloud Console, aktifkan API yang dibutuhkan, buat OAuth client,
   lalu setujui scope-nya sekali lewat browser sebagai akunmu. Skrip di
   workspace bot memakai refresh token hasil persetujuan itu untuk
   memanggil API.

Aturan aman:

- **Scope seminimal mungkin.** Contoh: `drive.file` (hanya file yang
  dibuat/dibuka aplikasi) jauh lebih aman daripada akses Drive penuh;
  `gmail.readonly` untuk membaca, jangan scope kirim/hapus bila tidak
  perlu. Scope sensitif (Gmail, Drive penuh) untuk aplikasi publik
  mewajibkan proses verifikasi Google; untuk pemakaian pribadi, mode
  testing dengan akunmu sebagai test user biasanya cukup — baca ketentuan
  terkini di Google Cloud Console karena aturannya berubah.
- **Refresh token = kunci akun.** Simpan client secret + refresh token di
  environment/file rahasia mesinmu (`chmod 600`), tidak di repo/prompt/
  memory. Siapa pun yang memegangnya bisa bertindak dalam scope yang
  kamu setujui sampai kamu mencabutnya di halaman izin akun Google.
- Redirect URI harus persis terdaftar dan memakai HTTPS (kecuali
  loopback untuk alur desktop lokal).
- Service account bukan jalan pintas untuk Gmail/Drive pribadi; itu untuk
  resource milik project/organisasi (Google Workspace dengan delegasi
  domain), bukan akun konsumen.
- Aksi keluar (kirim email, hapus file, ubah kalender orang lain) tetap
  wajib persetujuan isi + tujuan, sama seperti konektor lain.

## WhatsApp

**Jalur resmi satu-satunya:** WhatsApp Business Platform (Cloud API)
lewat Meta: buat aplikasi di Meta for Developers, hubungkan WhatsApp
Business Account, dan daftarkan **nomor khusus bisnis** (nomor yang
dipakai Cloud API tidak bisa sekaligus dipakai aplikasi WhatsApp biasa
di HP). Token akses (sebaiknya token system user yang tidak cepat
kedaluwarsa) disimpan di environment mesinmu; pesan masuk diterima lewat
webhook HTTPS dengan verify token, mengikuti pola webhook di atas.

Batas yang harus diketahui sebelum mulai:

- **Jendela 24 jam:** membalas bebas hanya dalam 24 jam sejak pesan
  terakhir pelanggan. Di luar itu hanya boleh **template message** yang
  sudah disetujui Meta, dan kategori template tertentu berbayar per
  percakapan — cek tarif/aturan terkini di dashboard Meta.
- **Opt-in wajib:** hanya kirim ke orang yang menyetujui dihubungi;
  kiriman massal/promosi tanpa izin berisiko nomor dibatasi/diblokir.
- Ini kanal bisnis, bukan pengganti WhatsApp pribadi: tidak bisa membaca
  chat pribadi, grup keluarga, atau mengirim sebagai nomor pribadimu.

**Tidak didukung:** library automasi WhatsApp Web/akun pribadi
(mis. yang memindai QR lalu bertindak sebagai akunmu). Itu melanggar
ketentuan WhatsApp, rapuh, dan berisiko nomor diblokir permanen. AllBot
tidak menyediakan dan tidak menyarankan jalur itu; jangan memindai QR
login untuk bot/skrip mana pun.

## Zernio

Zernio dipakai untuk menjadwalkan/memposting konten ke akun media sosial
yang terhubung di dalamnya. Pola hubungannya sama seperti API key lain:

1. Ambil API key dari dashboard Zernio untuk akun/workspace yang dimaksud.
2. Simpan sebagai environment variable di mesin AllBot — **satu key per
   akun/brand**, jangan dicampur, supaya bot satu brand tidak bisa
   memposting ke brand lain.
3. Skrip di workspace bot memanggil API Zernio sesuai dokumentasi resmi
   yang berlaku di dashboard/akunmu saat itu. Dokumen ini sengaja tidak
   menuliskan endpoint dari ingatan: endpoint dan format bisa berubah,
   dan yang berlaku adalah dokumentasi di akunmu.
4. Uji dulu dengan draf/jadwal yang tidak langsung tayang, dan verifikasi
   akun sosial tujuan yang terhubung sebelum jadwal pertama.

**Batas & persetujuan:**

- API key Zernio yang bocor berarti orang lain bisa memposting atas nama
  akun-akun sosial yang terhubung di workspace itu. Perlakukan seperti
  password: environment saja, rotasi bila ragu, cabut key yang tidak dipakai.
- **Memposting/menjadwalkan = aksi publik.** Bot menyiapkan draf; jadwal
  atau posting hanya setelah kamu menyetujui isi final + akun tujuan +
  jam tayang. Jangan menjadwalkan prompt AllBot "posting otomatis" yang
  melewati tinjauanmu — ingat run terjadwal tidak melewati gerbang
  persetujuan kata kunci.
- Bot tidak bisa melampaui izin akun sosial yang terhubung di Zernio;
  kalau platform menolak (token kedaluwarsa, format media, batas akun),
  laporkan penolakannya apa adanya, jangan mencoba jalur pintas.

## Checklist sebelum menghubungkan layanan apa pun

- [ ] Jalurnya resmi (API/CLI/bot resmi), bukan automasi akun pribadi.
- [ ] Kredensial hak-minimal, ada kedaluwarsa, terpisah per layanan/bot.
- [ ] Rahasia hanya di environment/file `chmod 600` di mesinmu.
- [ ] Allowlist pengirim untuk semua yang masuk (chat ID, HMAC, verify token).
- [ ] Aksi keluar (kirim/posting/hapus/bayar) berhenti untuk persetujuan
      berisi tujuan + isi persisnya.
- [ ] Kamu tahu cara mencabut aksesnya, dan log aksinya tersimpan.
- [ ] Tidak ada prompt terjadwal yang melakukan aksi keluar tanpa tinjauan.
