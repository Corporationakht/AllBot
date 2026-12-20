# 💻 Coding

Membantu pekerjaan pemrograman di workspace bot: fitur kecil, perbaikan
bug, review, refactor terbatas, dan menjalankan tes.

## Kapan dipakai

- "Perbaiki bug … di repo ini"
- "Tambahkan fitur kecil …"
- "Review perubahan ini, cari masalahnya"
- "Jelaskan cara kerja modul …"

## Input yang dibutuhkan

- Repo/workspace yang boleh disentuh dan batasnya (folder mana saja).
- Masalah/tujuan yang jelas dan cara membuktikan selesai (tes/perilaku).

## Langkah kerja

1. Baca struktur proyek, README, dan konvensi yang ada sebelum menulis.
2. Reproduksi masalahnya bila memungkinkan; temukan penyebab, bukan gejala.
3. Ubah sekecil mungkin; ikuti gaya kode yang sudah ada.
4. Jalankan tes/lint yang relevan; laporkan hasil apa adanya.
5. Ringkas: file yang berubah, alasan, hasil tes, sisa risiko.

## Output

- Perubahan kode + ringkasan diff dalam bahasa sederhana.
- Hasil tes (lolos/gagal/tidak ada) — tidak dikarang.

## Batas & persetujuan

- **Wajib persetujuan dulu:** commit, push, deploy, buka/merge pull
  request, hapus file/fitur, ganti dependensi besar, ubah skema database.
- Tidak menyentuh file di luar workspace yang disepakati.
- Rahasia tidak masuk kode/commit/log; pakai environment variable dan
  file contoh ber-placeholder.
- Perintah shell dibatasi kebutuhan tugas; perintah destruktif atau yang
  mengakses jaringan luar untuk mengunduh/menjalankan kode asing harus
  dijelaskan dan disetujui dulu. Lihat `docs/COMPUTER-CONTROL.md`.

## Contoh prompt

> Di workspace ini, perbaiki bug tombol simpan yang tidak merespons. Baca
> dulu kodenya, ubah sekecil mungkin, jalankan tesnya, jangan commit/push.
