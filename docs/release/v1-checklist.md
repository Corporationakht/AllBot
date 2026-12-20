# Checklist menuju AllBot v1.0 (draft)

> Draft checklist untuk pemilik. Belum ada yang dicentang atas nama
> pemilik; status saat ini: versi server `0.2.0`, desktop `0.1.0`,
> belum ada tag/GitHub Release, audit keamanan terakhir di
> `docs/SECURITY-AUDIT.md` (semua temuan Open).
> "v1" di sini berarti rilis publik pertama yang berani diumumkan
> luas — bukan sekadar bump angka.

## 1. Gerbang keamanan (wajib sebelum pengumuman publik)

Dari `docs/SECURITY-AUDIT.md`, urutan P0:

- [ ] F-01: server menolak bind non-loopback tanpa auth
      (Clerk/token), bukan cuma peringatan log.
- [ ] F-03: Clerk aktif tanpa `ALLBOT_ALLOWED_EMAILS` →
      peringatan keras di log + UI (atau tolak start saat
      diekspos); docs menyuruh mematikan sign-up publik Clerk.
- [ ] F-02: validasi `Host`/`Origin` untuk `/api/` + wajibkan
      `Content-Type: application/json` (anti drive-by & DNS
      rebinding ke server lokal).
- [ ] F-04: approval server-side sekali pakai, terikat
      aksi+parameter, kedaluwarsa; hapus jalur `approved:true`
      dari body (konektor, browser form, computer, skill).
- [ ] F-05: fetch keluar anti-SSRF (browser/RSS/webhook/form/push):
      tolak IP privat/loopback/metadata termasuk redirect;
      endpoint push divalidasi; screenshot Chromium dibersihkan.
- [ ] F-07: import backup divalidasi (buang `args`/`env` bot,
      batasi workspace, whitelist kunci history) + peringatan UI
      bahwa backup pihak lain = percaya penuh.

P1 (sebelum/sesudah v1, putuskan sadar):

- [ ] F-06: env allowlist per engine CLI; flag yolo
      (`--allow-all-tools`, `--yolo`, `--yes-always`, `-y`) jadi
      opt-in eksplisit; timeout membunuh process group.
- [ ] F-08: store/config ditulis `0600`, direktori data `0700`;
      `publicBot` & ekspor backup tidak membawa `env`/`args`.
- [ ] F-12: header keamanan (CSP, nosniff, frame-ancestors,
      referrer-policy); symlink uploads ditolak saat
      download/lampiran; path absolut tidak dikembalikan ke klien.
- [ ] F-09/F-10/F-11: unduhan skill dibatasi saat streaming + pin
      commit; parameter konektor di-encode; OAuth `state`/PKCE;
      rate limit + batas konkurensi run bot.
- [ ] F-13: desktop cek origin dengan `URL.origin`, handler untuk
      jendela anak, Electron versi yang masih didukung, permission
      handler eksplisit.
- [ ] F-14/F-15/F-16: CI pin SHA + `permissions: contents: read`;
      release dari tree bersih; deploy tidak menyalin state lokal;
      error ke klien disamarkan; detail auth kecil dibereskan.
- [ ] Audit ulang singkat setelah P0 selesai; perbarui status
      temuan di `docs/SECURITY-AUDIT.md` (jangan hapus riwayatnya).

## 2. Kesiapan produk

- [ ] Alur pertama kali jalan mulus di mesin bersih: clone →
      `npm start` → onboarding → Chief menjawab (engine asli dan
      mock) tanpa membaca kode.
- [ ] Pesan error yang paling sering ditemui manusiawi: CLI belum
      terpasang, CLI belum login, Clerk salah konfigurasi, port
      dipakai, workspace tidak bisa ditulis.
- [ ] Putuskan janji kompatibilitas v1: format `config/` + `data/`
      stabil, atau sediakan migrasi/catatan upgrade yang jujur.
- [ ] Batas yang diakui di `docs/FEATURES.md` tetap akurat setelah
      perubahan P0 (approval, sync, kuota, push, desktop, Android
      terpisah).
- [ ] Cek ketentuan tiap provider soal pemakaian CLI langganan
      lewat aplikasi pihak ketiga; docs tidak mengklaim afiliasi/
      dukungan resmi provider mana pun.

## 3. Pengujian

- [ ] `npm test` hijau di Node LTS yang didukung (naikkan dari
      Node 20 yang sudah EOL; sesuaikan `engines` + CI).
- [ ] Tes baru untuk gerbang P0: bind non-loopback tanpa auth
      ditolak, Origin asing ditolak, approval tidak bisa
      disetujui sendiri/dipakai ulang, URL SSRF ditolak, backup
      jahat ditolak/dibersihkan.
- [ ] Uji manual matriks: macOS/Linux/Windows (server), Chrome/
      Firefox/Safari (UI + voice + PWA), HP + laptop satu server
      (Clerk), mode lokal, mode token, mode Clerk+allowlist.
- [ ] Uji upgrade dari instalasi 0.2.0 dengan data lama (config,
      history, store, skills-installed) tanpa kehilangan data.
- [ ] Desktop: build per OS diuji install-jalan-hapus; putuskan
      signing/notarization atau nyatakan unsigned apa adanya.
      (Android di luar checklist ini.)

## 4. Dokumentasi & rilis

- [ ] Samakan versi: `package.json`, `desktop/package.json`,
      `CHANGELOG.md`, update-check di server (saat ini hardcoded
      `0.2.0`), README EN/ID, `docs/DOWNLOAD.md`.
- [ ] Rapikan `CHANGELOG.md`: baseline 0.1.0 masih menyebut
      "`package.json` is 0.1.0" dan status registrasi service
      worker yang sudah berubah; pindahkan isi
      `docs/release/changelog-draft.md` setelah disetujui pemilik.
- [ ] Perbaiki klaim docs yang tidak akurat (mis. token
      "git-ignored via `data/`" di `docs/FEATURES.md`).
- [ ] README: peringatan keamanan di atas lipatan (jangan expose
      mode lokal; Clerk + allowlist + HTTPS), syarat Node + CLI,
      dan batas jujur yang sama dengan pengumuman.
- [ ] `SECURITY.md`: jalur lapor kerentanan yang benar-benar
      dipantau pemilik + ekspektasi respons.
- [ ] Artefak rilis: tarball dari commit bersih (bukan working
      tree), SHA-256 diterbitkan, daftar isi diperiksa tidak
      membawa `.env`/data/skill terpasang; pertimbangkan tanda
      tangan (mis. sigstore/minisign) — checksum saja bukan
      autentikasi.
- [ ] Tag + GitHub Release dibuat **hanya atas persetujuan
      eksplisit pemilik**, dengan notes dari changelog final.
- [ ] Pengumuman (`announcement-draft.md`) dan video
      (`demo-video-script.md`) ditinjau pemilik, placeholder link
      diisi, tidak ada klaim di daftar terlarang naskah demo.
- [ ] Rencana rollback: cara pengguna kembali ke versi sebelumnya
      + backup `config/`/`data/` sebelum upgrade; siapa menjawab
      issue hari pertama.

## 5. Keputusan pemilik yang masih terbuka

- [ ] Nomor versi rilis publik pertama: tetap `0.2.0` (beta
      bertag pertama) atau langsung `1.0.0` setelah gerbang di
      atas — checklist ini menyarankan jangan pakai 1.0.0 sebelum
      P0 selesai.
- [ ] Desktop ikut diumumkan atau tetap "scaffold, build sendiri"
      sampai signed.
- [ ] Apakah token legacy dipertahankan di v1 atau didepresiasi
      demi Clerk saja.
- [ ] Batas dukungan: OS/Node/browser mana yang resmi didukung,
      dan seberapa cepat issue keamanan ditangani.
