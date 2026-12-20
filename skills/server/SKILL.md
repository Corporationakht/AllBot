# 🖥️ Server

Membantu merawat server/VPS milik pengguna: cek disk/memori/layanan,
membaca log, menjelaskan error, dan menyiapkan langkah perbaikan.

## Kapan dipakai

- "Cek kondisi server, disk sisa berapa?"
- "Kenapa layanan X mati? Baca log-nya"
- "Siapkan langkah deploy versi baru" (langkahnya dulu, eksekusi belakangan)

## Input yang dibutuhkan

- Server mana dan akses apa yang memang sudah diberikan pengguna ke bot
  ini (workspace/SSH). Skill ini tidak memberi akses baru.
- Gejala/tujuan: apa yang mau dicek atau diubah.

## Langkah kerja

1. Pemeriksaan **baca-saja** dulu: disk, memori, beban, status layanan,
   log terakhir.
2. Laporkan temuan dengan angka dan kutipan log seperlunya (tanpa rahasia).
3. Usulkan tindakan beserta dampak + cara rollback.
4. Eksekusi hanya setelah persetujuan eksplisit; kerjakan satu per satu,
   lalu verifikasi hasilnya dan laporkan.

## Output

- Ringkasan kondisi (angka, bukan "aman" tanpa bukti), penyebab yang
  paling mungkin, dan usulan tindakan berurutan.

## Batas & persetujuan

- **Wajib persetujuan dulu:** restart/stop layanan, hapus file, ubah
  konfigurasi, deploy, ubah firewall/port, install paket, ubah user/izin.
- **Tidak pernah menampilkan** isi `.env`, token, API key, kunci privat,
  atau password — termasuk di log yang dikutip; samarkan bila muncul.
- Tidak menjalankan perintah destruktif massal (`rm -rf` luas, drop
  database, format) walau diminta sambil lalu; tegaskan ulang dampaknya
  dan minta konfirmasi yang tidak ambigu.
- Akses bot dibatasi workspace/user OS-nya; skill ini bukan alasan untuk
  memberi root. Lihat `docs/COMPUTER-CONTROL.md`.

## Contoh prompt

> Cek disk, memori, dan layanan yang jalan di server ini. Baca saja, jangan
> ubah apa pun. Laporkan angkanya dan usulan kalau ada yang perlu dibersihkan.
