# Computer control: bot yang mengendalikan komputer

Tingkatan kendali bot atas mesin yang menjalankan AllBot — dari sekadar
chat sampai menggerakkan mouse/keyboard — apa yang sudah ada hari ini,
dan pagar pengaman untuk tiap tingkatan.

> **Status jujur:** AllBot punya **🖥️ Computer** bawaan berupa daftar perintah aman
> (date/disk/memory/uptime/git-status/list-files), persetujuan tiap jalan,
> dan audit log. Tidak ada kendali mouse/keyboard/GUI dan tidak ada shell
> bebas. Bot juga berjalan lewat engine CLI resmi di workspace-nya. Dokumen ini
> menjelaskan tingkatan kendali itu dan cara membatasinya, termasuk bila
> kamu menambahkan automasi GUI sendiri.

## Tingkatan kendali

| Tingkat | Kemampuan | Contoh | Risiko |
|---|---|---|---|
| 0. Chat saja | Menjawab teks | Mock bot, tanya-jawab | Rendah |
| 1. Baca file | Membaca workspace bot | Ringkas dokumen, baca log | Kebocoran isi file ke provider AI |
| 2. Tulis workspace | Membuat/mengubah file di workspace bot | Draf naskah, hasil riset, kode | File tertimpa/rusak di workspace itu |
| 3. Terminal terbatas | Menjalankan perintah di workspace bot | Tes kode, `gh`, skrip konektor | Perintah bisa keluar workspace bila izin OS longgar |
| 4. Administrasi sistem | Paket, layanan, jaringan, user | Restart layanan, deploy, firewall | Gangguan layanan, lubang keamanan |
| 5. GUI penuh | Mouse/keyboard/layar seperti manusia | Operasikan aplikasi desktop | Semua di atas + salah klik di aplikasi apa pun |

Prinsipnya: **beri tingkat terendah yang menyelesaikan tugas.** Kebanyakan
tugas konten/riset/coding cukup tingkat 1–3 di workspace bot. Tingkat 4
hanya untuk bot Server yang memang ditugaskan, tingkat 5 hanya bila
aplikasinya benar-benar tidak punya CLI/API.

## Yang sudah dilakukan AllBot hari ini

- Server menjalankan engine CLI **tanpa shell** untuk prompt-nya (prompt
  adalah satu argumen, bukan perintah yang dirakit), di folder workspace
  per bot, dengan batas waktu dan batas ukuran output
  (lihat [ARCHITECTURE.md](ARCHITECTURE.md)).
- Tiap bot punya workspace dan riwayat sendiri; lampiran masuk ke
  workspace bot itu.
- Gerbang ✅ Approvals menghentikan pesan yang mengandung kata kunci aksi
  sensitif (kirim/posting/hapus/bayar/deploy/restart…) untuk persetujuanmu.

Batas jujurnya:

- **Gerbang kata kunci bukan sandbox.** Ia memeriksa pesanmu, bukan
  tindakan bot di tengah jalan; parafrase bisa lolos, dan run terjadwal/
  grup tidak melewatinya (lihat [FEATURES.md](FEATURES.md)).
- **Batas sebenarnya adalah izin engine CLI + izin OS.** Kalau CLI bot
  boleh menjalankan perintah dan user OS-nya bisa membaca seluruh disk,
  maka bot secara teknis bisa membaca seluruh disk — apa pun kata
  prompt/skill-nya. Instruksi di `SKILL.md`/`skill.json` adalah panduan
  perilaku, bukan penegak izin.
- Isi workspace dan shared memory yang masuk prompt terkirim ke provider
  AI engine tersebut. Jangan simpan rahasia di tempat yang dibaca bot.

## Pagar pengaman yang disarankan

1. **User OS khusus, bukan root/admin.** Jalankan AllBot dan bot-nya
   sebagai user biasa yang hanya punya akses ke folder yang dibutuhkan.
   Untuk bot berisiko (terminal, server), pertimbangkan container/VM
   terpisah per bot atau per tugas.
2. **Workspace sempit per bot.** Satu folder per bot; file penting di luar
   workspace tidak terbaca user bot. Cadangkan (backup/snapshot) sebelum
   memberi tingkat tulis/terminal ke folder yang isinya berharga.
3. **Rahasia di luar jangkauan baca bot** sebisa mungkin: environment
   variable yang hanya dibaca skrip konektor, file `chmod 600`, dan tidak
   pernah di workspace yang diringkas/dikirim bot ke provider.
   Lihat [CONNECTORS.md](CONNECTORS.md).
4. **Persetujuan untuk aksi yang mengubah keadaan:** hapus file, ubah
   konfigurasi, install paket, restart layanan, ubah jaringan/firewall,
   commit/push/deploy, kirim/posting ke luar. Persetujuan menunjukkan
   perintah/isi persisnya dan dampaknya; satu persetujuan = satu aksi.
5. **Uji kering (dry-run) dan diff dulu.** Untuk perubahan file/konfigurasi,
   bot menunjukkan diff/rencana sebelum menerapkan. Untuk perintah
   destruktif, bot menyebutkan persis apa yang akan hilang dan cara
   membatalkannya — dan berhenti bila tidak ada cara batal.
6. **Catatan audit.** Simpan log perintah/aksi penting bot (kapan, apa,
   hasil) di luar workspace yang bisa diubah bot itu sendiri bila
   memungkinkan, supaya bisa ditelusuri setelah kejadian.
7. **Tombol berhenti.** Kamu harus selalu bisa menghentikan bot/server
   dengan cepat (stop proses/layanan) dan mencabut kredensialnya.
   Tugas terjadwal tidak boleh melakukan aksi tingkat 3–5 yang mengubah
   keadaan tanpa tinjauan — jadwalkan pemeriksaan/laporan, bukan eksekusi
   buta.
8. **Jaringan seperlunya.** Bot yang tidak perlu internet tidak perlu
   akses keluar bebas; bot yang perlu hanya ke layanan yang disepakati.
   Mengunduh lalu menjalankan kode asing adalah aksi tingkat tinggi:
   jelaskan sumbernya dan minta persetujuan.

## Automasi GUI (tingkat 5) bila kamu menambahkannya sendiri

Menggerakkan mouse/keyboard berdasarkan screenshot (alat automasi desktop
apa pun) adalah tingkat paling rapuh dan paling luas jangkauannya:

- Bot melihat layar seperti manusia: salah fokus jendela = ketikan masuk
  ke aplikasi yang salah, termasuk terminal dan aplikasi perbankan.
  Gunakan desktop/VM khusus bot, bukan desktop harianmu yang sedang
  terbuka semua akunnya.
- Setiap aksi penentu (kirim, bayar, hapus, simpan pengaturan) berhenti
  untuk persetujuan dengan screenshot keadaan terakhir — sama seperti
  [BROWSER-AGENT.md](BROWSER-AGENT.md).
- Bot tidak mengetik password/PIN/OTP dan tidak menyelesaikan CAPTCHA;
  login dan verifikasi adalah pekerjaan manusia.
- Aplikasi yang punya CLI/API resmi selalu lebih aman dan lebih stabil
  daripada diklik-klik. GUI adalah jalan terakhir.

## Aturan ringkas

- Tingkat kendali seminimal mungkin, workspace sesempit mungkin,
  kredensial sependek umurnya.
- Baca boleh sendiri; mengubah keadaan (file penting, sistem, dunia luar)
  pakai persetujuan berisi rincian persisnya.
- Prompt/skill membimbing perilaku; izin OS/container yang menegakkan batas.
- Kalau ragu apakah sebuah aksi aman: berhenti, jelaskan, tanya. Bot yang
  berhenti dan bertanya jauh lebih murah daripada bot yang percaya diri
  dan salah.
