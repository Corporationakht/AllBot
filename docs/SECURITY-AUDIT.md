# Audit Keamanan AllBot

> Audit baca-saja (read-only) atas kode di commit `9c40e5a`
> ("Install skills from GitHub repos"), 21 Desember 2026.
> Tidak ada kode yang diubah dalam audit ini; semua temuan berstatus
> **Open** kecuali disebut lain. Folder `android/` tidak diaudit
> (di luar cakupan tugas ini).
>
> **Catatan setelah audit:** login Clerk sudah dihapus dari AllBot.
> Temuan dan kontrol yang menyangkut Clerk (verifikasi sesi JWKS,
> allowlist email, `ALLBOT_AUTHORIZED_PARTIES`) tidak berlaku lagi.
> Akses sekarang hanya lokal (`127.0.0.1`) atau dijaga `ALLBOT_TOKEN`.

## Cakupan & metode

Dibaca manual, baris demi baris:

- `src/auth.mjs`, `src/platform.mjs`, `src/skill-install.mjs`,
  `src/runner.mjs`, `src/server.mjs` (upload, browser/SSRF, computer
  commands, penyimpanan token konektor, backup, push, static file,
  headers)
- Pendukung yang ikut menentukan dampak: `src/config.mjs`,
  `src/store.mjs`, `src/history.mjs`, `src/engines.mjs`,
  `public/app.js`, `public/features.js`, `public/platform.js`,
  `public/sw.js`, `deploy/`, `scripts/release.mjs`, `.gitignore`
- `desktop/main.cjs` + `desktop/package.json`
- `.github/workflows/ci.yml`

Tidak dilakukan: pengujian dinamis/eksploitasi live, audit dependensi
(akar repo zero-dependency; dependensi desktop tidak terpasang),
audit Android, audit akun Clerk/GitHub/provider milik pemilik.

## Model ancaman (yang diasumsikan)

AllBot pada dasarnya adalah **jembatan chat ke CLI AI resmi yang
sudah login di mesin pemilik**. Konsekuensinya: siapa pun yang bisa
memanggil API AllBot pada dasarnya bisa menyuruh CLI agentic
(Claude Code/Codex/dll.) bekerja sebagai user OS yang menjalankan
server — membaca/menulis file di luar workspace, memakai kuota
langganan, dan (lewat konektor) mengirim pesan/posting atas nama
pemilik. Jadi batas keamanan terpenting AllBot bukan di dalam
fiturnya, melainkan: **siapa yang boleh mencapai API, dan dari
origin mana**. Sebagian besar temuan di bawah bermuara ke situ.

Severity dipakai: Critical = ambil alih penuh tanpa syarat berarti;
High = ambil alih/eksfiltrasi dengan satu syarat wajar (mis. server
diekspos, signup Clerk terbuka, file backup jahat); Medium = dampak
nyata tapi terbatas/butuh posisi khusus; Low = pengerasan &
kebocoran info kecil.

## Ringkasan

| ID | Severity | Temuan | Status |
|---|---|---|---|
| F-01 | Critical (kondisional) | Mode lokal tanpa auth = kontrol penuh bila server bisa dijangkau pihak lain | Open |
| F-02 | High | Tidak ada cek Origin/Host/CSRF — situs web lain bisa menembak server lokal (drive-by) | Open |
| F-03 | High | Allowlist Clerk & `azp` opsional; token legacy mem-bypass Clerk | Open |
| F-04 | High | Gerbang approval bisa disetujui sendiri (`approved:true`), approval chat bisa dipakai ulang | Open |
| F-05 | High | SSRF: browser/RSS/webhook/form/push tanpa blokir alamat privat/metadata | Open |
| F-06 | High | CLI bot tidak di-sandbox, mewarisi semua env, beberapa engine pakai flag "yolo" | Open |
| F-07 | High | Import backup tanpa validasi: `args`/`env`/`workspace` bot + path traversal history | Open |
| F-08 | Medium–High | Token konektor plaintext di store (izin file default); `bot.env` bocor via API/backup | Open |
| F-09 | Medium | Skill dari GitHub: prompt injection by design, tanpa pin/signature, arsip dibuffer penuh sebelum limit | Open |
| F-10 | Medium | Parameter konektor masuk URL tanpa encoding; OAuth Google tanpa `state`/PKCE | Open |
| F-11 | Medium | Tanpa rate limit/kuota konkurensi; beberapa jalur baca respons tanpa batas ukuran | Open |
| F-12 | Medium | Upload hanya cek ekstensi, overwrite senyap, symlink diikuti; header keamanan absen | Open |
| F-13 | Medium | Desktop: cek URL lokal pakai prefix string, jendela anak tanpa handler, Electron 33 | Open |
| F-14 | Low–Medium | CI/release/deploy: action tag mutable, tarball dari working tree, systemd tanpa hardening | Open |
| F-15 | Low | Kebocoran info kecil (health/config, path absolut, pesan error, audit params) | Open |
| F-16 | Low | Detail auth kecil (email_verified absen lolos, cookie rusak → 500, dll.) | Open |

Tidak ditemukan: RCE tanpa auth pada konfigurasi default
(`127.0.0.1` + tidak ada situs jahat yang dibuka), injeksi shell di
runner/computer (semua `spawn` tanpa shell, argv terpisah),
path traversal di static file & download file bot (ada `basename`
dan regex ketat), link/traversal di arsip skill (ditolak), token
konektor ikut ter-ekspor di backup (memang dikecualikan), rahasia
ter-commit di repo (`.env`, config asli, store, history, workspace
semuanya git-ignored dan tidak ter-track).

---

## Temuan rinci

### F-01 — Mode lokal tanpa auth = kontrol penuh (Critical, kondisional)

- **Lokasi:** `src/auth.mjs:130-134` (tanpa Clerk & tanpa token,
  `authenticate` meloloskan semua request sebagai user `local`);
  `src/server.mjs:621-625` (`HOST` dari env, default `127.0.0.1`);
  peringatan hanya berupa log + banner (`src/server.mjs:30-32`,
  `src/auth.mjs:52-53`).
- **Dampak:** Begitu server bisa dijangkau pihak lain — `HOST=0.0.0.0`
  di LAN/Wi-Fi bersama, tunnel, reverse proxy tanpa auth di depannya,
  port-forward — pihak itu mendapat seluruh API: chat ke CLI agentic
  (baca/tulis file sebagai user server, bakar kuota langganan),
  konektor (kirim Telegram/WhatsApp, posting Zernio, buat issue
  GitHub), install skill dari GitHub, import backup (lihat F-07),
  computer commands. Ini bukan "demo mode" yang aman; ini akses
  pemilik penuh. Default loopback adalah satu-satunya pengaman, dan
  ia hilang oleh satu baris env yang wajar diubah orang saat ingin
  membuka AllBot dari HP.
- **Rekomendasi:** Tolak start (atau paksa token acak yang dicetak
  sekali) bila `HOST` bukan loopback dan tidak ada Clerk/token.
  Minimal: banner peringatan juga di `/api/config` sudah ada —
  tambahkan kegagalan keras untuk bind non-loopback tanpa auth,
  dan dokumentasikan tunnel hanya di belakang Clerk + allowlist.
- **Status:** Open. Mitigasi sebagian: default `127.0.0.1` benar.

### F-02 — Tidak ada cek Origin/Host/CSRF; drive-by ke server lokal (High)

- **Lokasi:** `src/server.mjs:88-103` (tidak ada validasi `Host`/
  `Origin`/`Referer` sama sekali); `readJson` (`src/server.mjs:104-111`)
  mem-parse body sebagai JSON **tanpa peduli `Content-Type`**;
  auth menerima cookie `__session` (`src/auth.mjs:136-137`).
- **Dampak:** Situs web jahat yang dibuka pemilik di browser yang
  sama dapat mengirim POST "simple request" (mis. `fetch` no-cors
  `text/plain` berisi JSON, atau form) ke `http://127.0.0.1:8787/api/…`.
  Respons tidak bisa dibaca lintas-origin, tetapi aksinya jalan:
  kirim chat ke bot CLI, jalankan konektor sensitif dengan
  `approved:true` (F-04), install skill, import backup, subscribe
  push, ubah jadwal/memory. Di mode lokal tidak ada auth yang
  menghalangi; di mode Clerk, cookie `__session` mungkin tertahan
  SameSite untuk POST lintas-situs (tergantung setelan Clerk),
  tetapi DNS rebinding (domain penyerang me-resolve ke 127.0.0.1)
  membuat request terlihat same-origin dan cookie ikut terkirim —
  cek `Host` adalah pertahanan standarnya dan itu absen.
  Private Network Access di Chrome mengurangi sebagian vektor
  fetch publik→localhost, tetapi tidak merata di semua browser dan
  bukan pengganti cek di server.
- **Rekomendasi:** Untuk semua request `/api/`: validasi `Host`
  terhadap allowlist (loopback + host publik yang dikonfigurasi),
  dan untuk method pengubah-state validasi `Origin`/`Sec-Fetch-Site`
  (tolak `cross-site`), atau wajibkan header kustom
  (`x-allbot-token`/Authorization) dan berhenti menerima auth cookie
  untuk POST. Syaratkan `Content-Type: application/json` di
  `readJson` agar simple-request lintas-origin gagal preflight.
- **Status:** Open.

### F-03 — Allowlist Clerk opsional; token legacy mem-bypass Clerk (High)

- **Lokasi:** `src/auth.mjs:103-118` (`azp` hanya dicek bila
  `ALLBOT_AUTHORIZED_PARTIES` diisi; email hanya dicek bila
  `ALLBOT_ALLOWED_EMAILS` diisi); `src/auth.mjs:128-129` (token
  legacy yang cocok langsung lolos, sebelum dan tanpa Clerk);
  `publicAuthConfig` (`src/auth.mjs:47-55`) tidak memberi peringatan
  apa pun bila Clerk aktif tapi allowlist kosong.
- **Dampak:** Bila instance Clerk pemilik mengizinkan sign-up publik
  (default banyak instance dev), **siapa pun di internet bisa daftar
  dan langsung memakai AllBot pemilik** — termasuk CLI dan konektor —
  karena token Clerk yang valid saja sudah cukup. Ini jebakan
  konfigurasi yang sangat wajar: pemilik merasa "sudah pakai Clerk,
  aman", padahal allowlist-nya kosong. Token legacy adalah jalur
  kedua yang setara penuh: tidak ada kedaluwarsa, tidak ada batas
  panjang minimum, dan ia mengabaikan allowlist/azp; sekali bocor
  (log proxy, screenshot `.env`) ia berlaku selamanya sampai diganti
  manual.
- **Rekomendasi:** Peringatkan keras (log + banner UI) bila Clerk
  aktif tapi `ALLBOT_ALLOWED_EMAILS` kosong; pertimbangkan menolak
  start di bind non-loopback tanpa allowlist. Dokumentasikan
  mematikan sign-up publik di Clerk. Untuk token legacy: syaratkan
  panjang minimum (mis. ≥32 karakter acak), dan catat di docs bahwa
  ia setara akses pemilik penuh.
- **Status:** Open. Verifikasi JWT-nya sendiri bagus (lihat
  "Kontrol yang sudah benar").

### F-04 — Approval bisa disetujui sendiri; approval chat bisa dipakai ulang (High)

- **Lokasi:** `src/server.mjs:328-335` (`approveGate`: bila body
  berisi `approved:true`, aksi langsung jalan — persetujuan
  dinyatakan oleh pemanggil yang sama); pemakaiannya di konektor
  (`src/server.mjs:372-376`), browser form (`:391-394`), computer
  (`:400-405`, lalu `runComputer(..., {approved:true})` hardcoded),
  dan chat `/computer` + `/connector` (`:549-562`); skill berskrip
  lewat `approvedSkillIds` dari body yang sama
  (`src/server.mjs:450-456`); decide approval tanpa ikatan aksi
  (`src/server.mjs:275-283`); approval chat dicek statusnya saja,
  tidak dikonsumsi dan tidak diikat ke pesan/bot
  (`src/server.mjs:534-540`); deteksi sensitif murni kata kunci
  (`src/store.mjs:41-46`).
- **Dampak:** Gerbang approval adalah UX "yakin?", bukan batas
  keamanan: pemanggil API mana pun (termasuk drive-by F-02, akun
  Clerk tak dikenal F-03, atau prompt injection yang berhasil
  membuat bot memanggil API lokal) cukup menambahkan
  `approved:true`. Alur UI memang dua langkah (minta → confirm →
  decide → ulang dengan `approved:true`, `public/platform.js:7-15`),
  tetapi server tidak pernah memverifikasi bahwa langkah decide
  benar-benar terjadi untuk aksi itu. Approval chat yang sudah
  `approved` bisa dipakai ulang selamanya untuk pesan sensitif apa
  pun. Kata kunci mudah dihindari (parafrase, bahasa lain) dan
  grup/schedule tidak digerbang sama sekali (sudah diakui jujur di
  `docs/FEATURES.md`).
- **Rekomendasi:** Server membuat approval terikat hash
  (aksi+parameter+bot), sekali pakai, kedaluwarsa pendek; eksekusi
  hanya dengan `approvalId` yang cocok — hapus jalur `approved:true`
  dari body. Dokumentasikan tetap sebagai pengingat, bukan sandbox.
- **Status:** Open.

### F-05 — SSRF di browser agent, RSS, webhook, form, push (High)

- **Lokasi:** `src/platform.mjs:99-112` (`browseUrl`: hanya cek
  awalan `http(s)://`, lalu fetch + screenshot), `:43-52` (konektor
  RSS `fetch_url`/`fetch_feed`, tanpa gerbang sensitif),
  `:63-67` (webhook POST ke URL tersimpan), `:124-131`
  (`submitForm` POST/GET ke URL bebas), `:197-216` (`sendWebPush`
  POST ke `endpoint` subscription apa pun); `req()`
  (`src/platform.mjs:24-30`) mengikuti redirect default `fetch`
  tanpa memeriksa tujuan redirect; screenshot menjalankan Chromium
  `--no-sandbox` ke URL yang sama (`src/platform.mjs:113-123`).
- **Dampak:** Pemanggil API (atau drive-by/prompt injection) bisa
  membuat server meminta `http://169.254.169.254/…` (metadata cloud
  di VPS), `http://127.0.0.1:<port-admin>/…`, dan layanan LAN,
  lalu membaca teks responsnya lewat browse/RSS (12.000 karakter
  pertama). `submitForm`/webhook/push adalah SSRF tulis: POST ke
  layanan internal yang percaya jaringan lokal. Redirect dari URL
  publik ke alamat privat juga lolos karena tidak ada pemeriksaan
  per-hop. Chromium `--no-sandbox` yang membuka halaman penyerang
  memperbesar permukaan (bug renderer = proses sebagai user server
  tanpa sandbox Chromium). Screenshot disimpan ke
  `data/shot-*.png` dan tidak pernah dibersihkan; path absolutnya
  dikembalikan ke klien. Pola `.gitignore` tidak menutup
  `data/*.png`, jadi screenshot halaman internal bisa ikut ter-commit
  tanpa sadar (klaim `docs/FEATURES.md` bahwa token "git-ignored via
  `data/`" juga tidak akurat: yang di-ignore hanya subpath tertentu).
- **Rekomendasi:** Satu helper fetch aman untuk semua jalur keluar:
  parse URL, hanya https (http hanya bila eksplisit diizinkan),
  resolve DNS dan tolak IP privat/loopback/link-local/metadata
  (termasuk hasil redirect, manual per-hop), batas ukuran respons,
  timeout. Validasi endpoint push harus https + host push dikenal/
  publik. Screenshot: jalankan Chromium dengan sandbox bila bisa,
  profil sementara, hapus file setelah diambil, tambahkan
  `data/shot-*.png` ke `.gitignore` (atau simpan di workspace bot).
- **Status:** Open.

### F-06 — CLI bot tidak di-sandbox; env diwarisi penuh; flag "yolo" (High)

- **Lokasi:** `src/runner.mjs:38-49` (cwd = workspace bot, tetapi
  tidak ada pembatasan filesystem; `env: {...process.env, ...bot.env}`);
  `src/engines.mjs:17-18` (Copilot `--allow-all-tools`), `:33-39`
  (Crush `-y`, Cline `--yolo`, Aider `--yes-always`); prompt
  gabungan role+history+memory+skill+attachment tanpa pemisah
  kepercayaan (`src/runner.mjs:6-17`, `src/server.mjs:49-50`,
  `src/platform.mjs:165-169`); timeout hanya membunuh proses anak
  langsung (`src/runner.mjs:52-54`).
- **Dampak:** Ini sebagian adalah desain produk (CLI resmi pemilik di
  mesin pemilik), tetapi batasnya perlu dinyatakan jujur: workspace
  hanyalah direktori kerja, bukan penjara. Prompt injection dari
  halaman web hasil browse, isi file lampiran, memory, atau skill
  pihak ketiga dapat menyuruh CLI membaca `data/allbot-store.json`
  (token konektor, F-08), `~/.ssh`, kredensial CLI provider lain,
  `.env`, lalu membocorkannya lewat balasan chat atau konektor.
  Semua env server ikut ke proses CLI: `CLERK_SECRET_KEY` (bila
  diisi), `ALLBOT_TOKEN`, `ALLBOT_API_KEY`, kunci VAPID privat —
  padahal CLI provider tidak membutuhkannya. Flag yolo pada
  beberapa engine mematikan konfirmasi bawaan CLI itu sendiri.
  Prompt juga terlihat sebagai argumen proses (`ps` oleh user lokal
  lain). Proses cucu (yang di-spawn CLI) selamat dari timeout.
- **Rekomendasi:** Env allowlist per engine (hanya yang dibutuhkan
  CLI itu + `PATH`/`HOME` seperlunya); jadikan flag yolo opt-in
  eksplisit per bot dengan peringatan; tawarkan mode sandbox
  (container/user OS terpisah/workspace read-only) dan dokumentasikan
  bahwa tanpa itu bot = akses file penuh user server; bunuh process
  group saat timeout; jangan simpan rahasia server di env yang sama
  bila bisa dipisah.
- **Status:** Open (sebagian risiko desain yang diterima — perlu
  dinyatakan eksplisit di docs rilis, lihat checklist v1).

### F-07 — Import backup tanpa validasi skema (High)

- **Lokasi:** `src/platform.mjs:176-183` (`importBackup` hanya cek
  `app==="allbot"`, sisanya disalin apa adanya);
  `src/server.mjs:466-477` (bots hasil import langsung menggantikan
  config dan disimpan; histories ditulis per kunci);
  `src/config.mjs:33-55` (`validateConfig` tidak memeriksa
  `workspace`, `args`, `env`); `src/runner.mjs:38-46` (ketiganya
  dipakai saat menjalankan bot); `src/history.mjs:45-50`
  (`writeHistory` menggabungkan `botId` langsung ke path file).
- **Dampak:** File backup jahat (mis. dibagikan sebagai "template
  tim AllBot") yang di-import pemilik memberi: bot dengan
  `args` bebas (mis. flag melewati izin CLI), `env` bebas
  (`PATH`/`LD_PRELOAD`/`NODE_OPTIONS` → eksekusi kode saat bot
  berikutnya jalan), `workspace` absolut ke mana saja (upload &
  computer commands bekerja di sana), dan kunci history seperti
  `../../config/x` untuk menulis file `.json` di luar
  `data/history/` (menimpa JSON lain yang bisa ditulis user server).
  Schedules/groups/settings/memory hasil import juga tidak
  divalidasi tipenya. Import memang aksi pemilik yang disengaja,
  tetapi backup adalah format yang wajar dibagikan antar-orang —
  dan UI/docs tidak memperingatkan bahwa backup setara kode.
- **Rekomendasi:** Validasi ketat saat import: bangun ulang bot lewat
  jalur yang sama dengan `botFromInput` (buang `args`/`env`, batasi
  workspace ke bawah root data), whitelist kunci history
  `^[a-z0-9-]+$`, validasi tipe koleksi lain, tampilkan ringkasan
  perubahan + konfirmasi sebelum mengganti. Peringatkan di UI:
  "backup dari orang lain = percaya penuh".
- **Status:** Open.

### F-08 — Token konektor plaintext; `bot.env` bocor lewat API & backup (Medium–High)

- **Lokasi:** `src/server.mjs:338-347` (field konektor disimpan apa
  adanya), `src/store.mjs:19-22` (`writeFileSync` JSON plaintext,
  izin file mengikuti umask, tanpa `mode:0o600`, tanpa enkripsi);
  field yang disimpan termasuk GitHub PAT, token bot Telegram,
  WhatsApp, Zernio, webhook secret, dan Google `clientSecret` +
  `accessToken` + `refreshToken` (`src/platform.mjs:8-16`,
  `src/server.mjs:359-368`); `publicBot` menyebar seluruh objek bot
  (`src/server.mjs:112`), dan `exportBackup` mengekspor `config.bots`
  verbatim (`src/platform.mjs:171-175`).
- **Dampak:** Siapa pun/proses apa pun yang bisa membaca
  `data/allbot-store.json` (bot CLI yang ter-prompt-inject F-06,
  backup folder yang dibagikan, user lokal lain bila umask longgar)
  mendapat semua token konektor sekaligus. Klaim "backup tidak
  pernah berisi token" benar untuk konektor, tetapi bot yang di
  config-nya punya `env` berisi rahasia akan ikut ter-ekspor dan
  juga tampil di `GET /api/bots` untuk setiap pemanggil terauth —
  termasuk akun Clerk tak dikenal pada F-03. `publicConnectors`
  sendiri sudah benar (hanya nama field, bukan nilai).
- **Rekomendasi:** Tulis store & config dengan `mode:0o600` (dan
  direktori data `0o700`); pertimbangkan enkripsi-at-rest dengan
  kunci dari env/keychain OS; saring `publicBot` ke field whitelist
  (buang `env`/`args`); buang `env`/`args` dari ekspor backup atau
  peringatkan eksplisit. Anjurkan token konektor scope-minimal &
  kedaluwarsa pendek di docs.
- **Status:** Open.

### F-09 — Skill GitHub: rantai pasok prompt, tanpa pin/signature (Medium)

- **Lokasi:** `src/skill-install.mjs:163-181` (unduh tarball branch
  dari codeload; commit diambil terpisah dan hanya dicatat, tidak
  diverifikasi terhadap arsip; `arrayBuffer()` menampung seluruh
  unduhan sebelum limit 10 MB diperiksa di `parseTarGz` `:60-65`);
  `:184-233` (install tanpa approval; tabrakan slug menimpa skill
  lama via `rmSync(dest)` `:226`); `:266-270` (update = tarik branch
  terbaru lagi); prompt skill disuntikkan ke setiap run bot yang
  mengaktifkannya (`src/platform.mjs:165-169`).
- **Dampak:** Skill adalah prompt pack: `SKILL.md`/`skill.json` dari
  repo publik mana pun menjadi instruksi tepercaya bagi CLI agentic
  pemilik (F-06) — repo yang berubah/terkompromi setelah install,
  lalu di-update, mengubah perilaku bot tanpa diff yang ditinjau.
  Skrip di dalam skill memang tidak dijalankan AllBot dan memicu
  `requiresApproval`, tetapi gerbangnya `approvedSkillIds` dari body
  (F-04), dan CLI bot tetap bisa disuruh prompt skill untuk
  menjalankan skrip itu sendiri. Unduhan tanpa batas sebelum cek
  ukuran = DoS memori oleh repo/branch besar (atau redirect codeload
  yang membengkak). Dua skill berbeda yang slug-nya sama saling
  menimpa diam-diam.
- **Rekomendasi:** Stream unduhan dengan batas byte keras sebelum
  buffer penuh; pin ke commit SHA (unduh arsip per-commit, verifikasi
  SHA yang dicatat = yang diunduh) dan tampilkan diff prompt saat
  update; peringatan UI bahwa skill = instruksi pihak ketiga untuk
  CLI berkuasa penuh; tolak tabrakan slug alih-alih menimpa.
- **Status:** Open. Validasi arsipnya sendiri kuat (lihat kontrol
  yang sudah benar).

### F-10 — Parameter konektor masuk URL mentah; OAuth tanpa state/PKCE (Medium)

- **Lokasi:** `src/platform.mjs:57-62` (`params.repo` disisipkan ke
  path API GitHub tanpa validasi/encoding), `:68-71` (token Telegram
  di URL), `:79-84` (`phoneNumberId` di path Graph API), penerima
  bebas untuk Telegram/WhatsApp/Zernio (`:68-92`);
  `googleAuthUrl` tanpa `state`/PKCE (`:31-37`) dan `redirectUri`
  dari body pemanggil (`src/server.mjs:353-368`).
- **Dampak:** `repo` berisi `../` dapat mengarahkan request bertoken
  GitHub ke endpoint API lain di luar maksud aksi (GET maupun POST
  create-issue berubah jadi POST ke path lain). Aksi kirim ke
  penerima bebas + gerbang approval yang bisa disetujui sendiri
  (F-04) = spam/impersonasi atas nama pemilik. OAuth Google tanpa
  `state` membuka login-CSRF (mengaitkan akun Google penyerang ke
  AllBot pemilik) bagi yang bisa memanggil endpoint oauth-code;
  scope-nya sendiri sudah read-only, itu bagus.
- **Rekomendasi:** Validasi `repo` pola `owner/repo` + `encodeURIComponent`
  per segmen; whitelist bentuk `phoneNumberId`; tambahkan `state`
  acak yang diverifikasi + PKCE; batasi `redirectUri` ke origin
  server sendiri.
- **Status:** Open.

### F-11 — Tanpa rate limit/kuota; baca respons tanpa batas (Medium)

- **Lokasi:** tidak ada rate limit/konkurensi di `src/server.mjs`
  secara keseluruhan; `req()` membaca `r.text()` tanpa batas
  (`src/platform.mjs:24-30`); `checkEngine` menampung output tanpa
  batas selama 5 detik dan `/api/engines` men-spawn semua engine
  sekaligus (`src/runner.mjs:104-120`, `src/server.mjs:135-138`);
  upload 5 MB/file tanpa kuota total (`src/server.mjs:221-234`);
  subscription push tanpa batas jumlah dan `sendWebPush` tanpa
  timeout per endpoint (`src/server.mjs:481-487`,
  `src/platform.mjs:197-216`); token Clerk dengan `kid` asing
  memicu fetch JWKS paksa setiap request (`src/auth.mjs:87-88`);
  `runComputer` memakai `spawnSync` yang memblokir event loop
  sampai 15 detik (`src/platform.mjs:142-149`); jadwal yang sama
  bisa tumpang tindih dengan run manual (`src/server.mjs:67-86`).
- **Dampak:** Pemanggil terauth (atau drive-by) bisa membakar kuota
  langganan & CPU dengan chat/grup/schedule paralel, memenuhi disk
  lewat upload/screenshot, menggantung server lewat endpoint push
  lambat, dan memamplifikasi request ke JWKS Clerk. Untuk pemakaian
  pemilik tunggal ini lebih ke ketahanan daripada keamanan, tetapi
  begitu server diekspos (F-01/F-03) ini jadi vektor biaya nyata.
- **Rekomendasi:** Batas konkurensi run bot + antrean, rate limit
  per IP/user untuk chat/install/browser/push-test, batas byte saat
  membaca respons keluar, kuota total uploads, cap subscription,
  cache negatif/rate limit refresh JWKS, `spawn` async untuk
  computer commands.
- **Status:** Open.

### F-12 — Upload/static/headers (Medium)

- **Lokasi:** upload hanya memeriksa ekstensi, tanpa sniffing isi,
  menimpa file senama diam-diam, mengembalikan path absolut
  (`src/server.mjs:221-234`, daftar tipe `:22-24`); download &
  lampiran mengikuti symlink di folder uploads
  (`src/server.mjs:213-220`, `:512-524`); `Content-Disposition`
  menyisipkan nama file mentah ke header (`:217-218`); semua
  respons hanya membawa `content-type` + `cache-control`
  (`:91-94`, `:610`), tanpa CSP/`X-Content-Type-Options`/
  `Referrer-Policy`/`frame-ancestors`; static file melayani `.svg`
  same-origin (`:17-21`, `:601-611`).
- **Dampak:** Isi file tidak diverifikasi (PDF/JSON palsu diteruskan
  ke CLI; teks lampiran disuntikkan ke prompt — vektor prompt
  injection, F-06). Symlink yang dibuat CLI bot di uploads bisa
  membuat download/lampiran membaca file di luar workspace. Tanpa
  CSP, satu celah XSS (mis. pola `row()` di `public/features.js:18-19`
  yang menganggap judul mengandung `<img` sebagai HTML tepercaya —
  saat ini hanya diisi data template statis) langsung berkuasa penuh
  atas sesi; token legacy tersimpan di `sessionStorage`
  (`public/app.js:3`) dan token Clerk bisa diambil JS same-origin.
  Clerk JS dimuat dari host frontend-API dengan versi melayang
  `@6` tanpa SRI (`public/app.js:104-115`) — wajar untuk Clerk,
  tetapi berarti kepercayaan penuh pada host itu.
- **Rekomendasi:** Header keamanan dasar di semua respons (CSP ketat
  yang mengizinkan Clerk, `nosniff`, `frame-ancestors 'none'`,
  `Referrer-Policy: no-referrer`); tolak symlink saat download/
  lampiran (realpath harus di dalam uploads); jangan kembalikan path
  absolut; sanitasi nama di `Content-Disposition`; pertimbangkan
  pin versi Clerk JS.
- **Status:** Open. Static file sendiri aman dari traversal (regex
  satu level + tolak `..`, persen-encoding tidak di-decode jadi
  gagal regex), dan upload menolak `.html`/`.js`/`.svg` — itu benar.

### F-13 — Desktop Electron (Medium)

- **Lokasi:** `desktop/main.cjs:137-139` (`isLocalUrl` = `startsWith`
  origin), `:172-197` (handler window-open/navigasi hanya di jendela
  utama; jendela anak Clerk tidak dipasangi handler yang sama),
  `:65-97` + `:102-133` (port bebas dipilih lalu dilepas — race;
  health check hanya cek HTTP 200, bukan identitas AllBot),
  `:43-63` (`ALLBOT_ROOT` dari env; `cpSync` refresh kode tiap
  launch), `desktop/package.json` (Electron `^33.0.0`,
  electron-builder `^25.0.0`, versi desktop `0.1.0` vs server
  `0.2.0`; mac `gatekeeperAssess:false`, tanpa signing/notarization),
  tidak ada `setPermissionRequestHandler`.
- **Dampak:** URL seperti `http://127.0.0.1:<port>0/…` (port lain yang
  diawali digit sama) atau `http://127.0.0.1:<port>@host-lain/`
  lolos cek prefix dan boleh dinavigasi di dalam jendela aplikasi —
  halaman lain (layanan lokal lain/penyerang) tampil seolah AllBot,
  tempat phishing kredensial/Clerk. Jendela anak Clerk bebas
  bernavigasi/membuka jendela tanpa handler lockdown yang sama
  (tetap sandbox + tanpa Node, jadi dampaknya terbatas ke phishing/
  sesi). Proses lokal lain yang merebut port di celah race, atau
  `ALLBOT_PORT` yang sudah dipakai layanan lain, membuat aplikasi
  memuat layanan itu sebagai "AllBot" karena health check tidak
  memverifikasi identitas. Electron 33 sudah lewat masa dukungan
  (Chromium lama = CVE renderer yang tidak ditambal) pada saat
  audit ini; dependensi desktop juga tidak pernah di-install/
  diaudit CI (F-14).
- **Rekomendasi:** Bandingkan `new URL(url).origin === serverOrigin`;
  pasang handler navigasi/window-open yang sama ke setiap jendela
  anak; verifikasi identitas di health check (mis. token acak
  sekali pakai yang diteruskan ke server anak dan wajib ada di
  respons); naikkan Electron ke rilis yang didukung dan kunci
  versi; `setPermissionRequestHandler` tolak semua kecuali mic/
  notifikasi yang memang dipakai; samakan versi desktop dengan
  server.
- **Status:** Open. Fondasinya sudah benar: `contextIsolation`,
  `nodeIntegration:false`, `sandbox:true`, tanpa preload, server
  bind `127.0.0.1`, `shell.openExternal` hanya https.

### F-14 — CI, release script, deploy (Low–Medium)

- **Lokasi:** `.github/workflows/ci.yml:1-10` (`actions/checkout@v4`,
  `actions/setup-node@v4` tag mutable, tanpa blok `permissions:`,
  hanya Node 20 di Ubuntu, hanya `npm test`); `scripts/release.mjs`
  (tarball dari working tree apa adanya, daftar exclude di
  `excludePatterns` tidak mencakup `skills-installed/` maupun file
  tak ter-track lain di root); `deploy/install-vps.sh` (`cp -r`
  seluruh repo termasuk `data/` & config asli bila ada),
  `deploy/allbot.service` (tanpa hardening systemd; contoh token di
  baris `Environment=` yang terbaca siapa pun yang bisa membaca
  unit).
- **Dampak:** Tag action yang dikompromi menjalankan kode di CI
  dengan token default repo. Tarball rilis bisa ikut membawa skill
  terpasang pihak ketiga atau file catatan berisi rahasia yang
  kebetulan ada di working tree pemilik — checksum SHA-256 yang
  dibuat hanya membuktikan integritas unduhan, bukan kebersihan
  isi. Install VPS menyalin state lokal (termasuk store berisi
  token konektor) ke server tanpa peringatan. Service tanpa
  `NoNewPrivileges`/`ProtectSystem`/`PrivateTmp` memberi CLI bot
  jangkauan penuh user `allbot` (memang perlu untuk CLI, tetapi
  sebagian bisa dipersempit). Node 20 sudah lewat EOL pada tanggal
  audit; `engines: >=20` sebaiknya dinaikkan ke LTS yang didukung.
- **Rekomendasi:** Pin action ke SHA commit, `permissions:
  contents: read`, tambah matriks Node LTS + job audit desktop
  (`npm audit` di `desktop/`), pertimbangkan CodeQL/Dependabot.
  Release dari `git archive` commit bersih (atau exclude
  `skills-installed/` + periksa daftar isi tarball sebelum publish).
  Deploy: jangan salin `data/`/config asli secara default, pakai
  `EnvironmentFile` berizin `0600`, tambah hardening systemd yang
  kompatibel dengan CLI.
- **Status:** Open.

### F-15 — Kebocoran info kecil (Low)

- **Lokasi:** `/api/health` & `/api/config` tanpa auth
  (`src/server.mjs:95-96`: jumlah bot, mode auth, publishable key —
  yang terakhir memang untuk publik); pesan error meneruskan
  `e.message` dan potongan stderr CLI (`src/server.mjs:612-615`,
  `src/runner.mjs:69-73`); path absolut di respons upload &
  screenshot (F-05/F-12); detail audit menyimpan parameter aksi
  sensitif apa adanya sampai 200 karakter
  (`src/server.mjs:373-374`) dan pesan chat sensitif utuh di
  approvals (`:528-530`); payload Web Push dikirim sebagai JSON
  polos tanpa enkripsi payload standar Web Push
  (`src/platform.mjs:197-216`, diakui di catatan kodenya) sehingga
  judul/isi notifikasi terlihat layanan push dan push kemungkinan
  tidak tampil sebagaimana mestinya di sebagian browser.
- **Dampak:** Fingerprinting & kebocoran konteks (isi pesan yang
  hendak dikirim, path server) ke siapa pun yang bisa membaca
  store/audit atau memanggil API; notifikasi bocor ke perantara.
- **Rekomendasi:** Samarkan error ke klien (detail cukup di log
  server), jangan simpan parameter mentah di audit (hash/ringkasan),
  implementasikan enkripsi payload Web Push yang benar atau
  dokumentasikan sebagai belum berfungsi penuh.
- **Status:** Open.

### F-16 — Detail auth kecil (Low)

- **Lokasi:** `src/auth.mjs:110` (`email_verified` hanya ditolak
  bila persis `false`; klaim absen lolos), `:137`
  (`decodeURIComponent` cookie rusak melempar URIError → 500, bukan
  401), `:16-23` (`normalizeOrigin` meloloskan skema non-https
  untuk hostname localhost, mis. `ftp://localhost`), `:63-78`
  (respons JWKS dibaca tanpa batas ukuran), token legacy tanpa
  syarat entropi (F-03).
- **Dampak:** Kecil-kecil: allowlist bisa lolos dengan email belum
  terverifikasi bila template JWT tidak menyertakan klaimnya;
  error 500 membocorkan perbedaan perilaku; konfigurasi aneh
  diterima diam-diam.
- **Rekomendasi:** Syaratkan `email_verified === true` bila allowlist
  aktif; bungkus decode cookie; whitelist skema https/http-localhost
  secara eksplisit; batasi ukuran JWKS.
- **Status:** Open.

---

## Kontrol yang sudah benar (pertahankan)

- **Verifikasi Clerk JWT manual yang rapi** (`src/auth.mjs:80-121`):
  hanya `RS256`, kunci dari JWKS instance sendiri, cek `iss`, `sub`,
  `exp`/`nbf` dengan skew 60 detik, refresh kunci saat rotasi.
  Frontend API URL diturunkan dari publishable key dan dipaksa
  https (selain localhost).
- **Token legacy dibandingkan `timingSafeEqual`** (`src/auth.mjs:124-127`)
  dan hanya lewat header, bukan query string.
- **Tidak ada shell di mana pun**: runner, checkEngine, computer
  commands, screenshot — semua `spawn` argv terpisah
  (`src/runner.mjs:43-49`, `src/platform.mjs:142-149`); computer
  control daftar putih 8 perintah baca-saja. Catatan: `git status`
  di workspace yang `.git/config`-nya jahat (mis. `core.fsmonitor`)
  tetap bisa memicu eksekusi oleh git — jangan jalankan computer
  commands di workspace yang tidak dipercaya.
- **Static file & download** tahan traversal (regex + `basename`),
  upload daftar putih ekstensi + batas 5 MB, `readJson` berbatas,
  history/memory/schedule berbatas jumlah.
- **Arsip skill** (`src/skill-install.mjs:60-103`): batas kompres/
  dekompres/jumlah/ukuran file, `gunzipSync` dengan
  `maxOutputLength`, link & `..` & path absolut ditolak, mode file
  arsip tidak diterapkan (skrip tidak jadi executable), install ke
  folder sementara lalu rename, sumber+commit dicatat.
- **Backup ekspor mengecualikan token konektor & subscription push**
  (`src/platform.mjs:171-175`); `publicConnectors` tidak membocorkan
  nilai field; scope Google read-only.
- **UI meng-escape output** secara konsisten (`esc`/`escF`/
  `textContent` di `public/app.js`, `features.js`, `platform.js`);
  service worker tidak meng-cache `/api/`.
- **Desktop**: isolasi renderer penuh, tanpa preload, bind loopback,
  navigasi dikunci (dengan catatan F-13).
- **Repo bersih**: `.env`, config asli, store, history, workspace,
  `skills-installed/` git-ignored dan tidak ter-track; `.env.example`
  tanpa nilai asli; release script mengecualikan `.env*`/data/config
  asli dan membuat checksum.
- **Kejujuran docs**: `docs/FEATURES.md` sudah mengakui banyak batas
  (approval kata kunci, estimasi kuota, sync satu server, dsb.) —
  audit ini menemukan docs itu sebagian besar akurat, kecuali klaim
  git-ignore `data/` (F-05) dan status registrasi service worker di
  CHANGELOG (sudah terdaftar di `public/platform.js:260`).

## Urutan perbaikan yang disarankan

**Sebelum diekspos ke internet / rilis v1 publik:**

1. F-01 + F-03: tolak bind non-loopback tanpa auth; peringatan/
   penolakan Clerk tanpa allowlist.
2. F-02: cek Host/Origin + wajibkan JSON content-type (anti
   drive-by & DNS rebinding).
3. F-04: approval server-side sekali pakai terikat aksi; hapus
   `approved:true`.
4. F-05: helper fetch anti-SSRF untuk browser/RSS/webhook/form/push.
5. F-07: validasi import backup (buang `args`/`env`, kunci history).

**Segera setelahnya:**

6. F-06: env allowlist per engine, flag yolo opt-in, kill process
   group; F-08: izin file `0600`, saring `publicBot`/backup.
7. F-12: header keamanan; F-13: origin check desktop + Electron
   didukung; F-09/F-10/F-11 sesuai kapasitas.
8. F-14/F-15/F-16: pengerasan CI/release/deploy dan detail kecil.

Sampai P0 di atas selesai, posisi aman yang jujur untuk pengguna:
**jalankan di `127.0.0.1` saja, atau di belakang Clerk + allowlist
email + HTTPS, dan perlakukan setiap pemanggil API sebagai pemilik
penuh mesin.**


## Perbaikan diterapkan setelah audit (2026-12-21)

- **F-02 Fixed** — guard Host/Origin/Content-Type untuk mutasi `/api/*`
  (`ALLBOT_ALLOWED_HOSTS` untuk domain sendiri) + header keamanan.
- **F-04 Fixed** — `approved:true` tidak lagi menyetujui sendiri; approval
  terikat aksi persis, sekali pakai, kedaluwarsa 10 menit.
- **F-05 Mitigated** — SSRF guard `src/security.mjs` memblokir
  loopback/private/link-local/metadata + cek DNS untuk browser/RSS/
  webhook/form; respons dibatasi 2 MB. Redirect ke privat oleh fetch
  dan Chromium `--no-sandbox` masih catatan terbuka.
- **F-06 Mitigated** — env CLI disaring (`cliEnv`): rahasia server
  (Clerk/token/API key/VAPID) tidak diwariskan ke bot. CLI tetap
  berjalan sebagai user server tanpa sandbox OS.
- **F-07 Fixed** — import backup membuang `args`/`env`/`workspace`,
  bot divalidasi ulang, kunci history hanya id bot valid.
- **F-08 Mitigated** — store/config/history ditulis mode `0600`;
  `GET /api/bots` tidak lagi membocorkan `env`/`args`. Token konektor
  masih plaintext di store lokal (enkripsi at-rest belum).
- Test keamanan baru: `test/security.test.mjs`.
- **Masih terbuka:** F-01 (mode lokal), F-03 (allowlist opsional),
  F-09–F-16 kecuali yang disebut di atas.
