# Skills AllBot (contoh format)

Folder ini berisi **contoh sistem skill**: paket instruksi siap pakai yang
bisa ditempelkan ke sebuah bot (Chief, Research, atau custom bot) supaya bot
itu bekerja dengan cara yang konsisten untuk satu bidang, misalnya konten
atau coding.

> **Status jujur:** server AllBot **memuat skill otomatis** dari folder ini. Aktifkan per
> bot lewat **🎒 Skills** di UI; isi `SKILL.md` skill aktif masuk ke prompt
> bot. `tools` adalah deklarasi kemampuan, bukan izin otomatis.

## Struktur satu skill

```text
skills/
  README.md            <- file ini
  konten/
    SKILL.md           <- panduan manusia: kapan dipakai, langkah, batas
    skill.json         <- metadata mesin: id, name, description, icon, prompt, tools
  saham/
    SKILL.md
    skill.json
  server/
    SKILL.md
    skill.json
  coding/
    SKILL.md
    skill.json
  riset/
    SKILL.md
    skill.json
```

Nama folder = `id` skill: huruf kecil, angka, dan tanda hubung saja
(`^[a-z0-9-]+$`), unik, tidak berubah setelah dibagikan.

## Format `skill.json`

```json
{
  "id": "konten",
  "name": "Konten",
  "description": "Satu-dua kalimat: skill ini untuk apa.",
  "icon": "🎬",
  "prompt": "Instruksi peran yang disuntikkan ke prompt bot…",
  "tools": ["chat", "files.read", "files.write", "web.search"]
}
```

| Field | Wajib | Isi |
|---|---|---|
| `id` | ya | Sama dengan nama folder. Dipakai sebagai kunci unik. |
| `name` | ya | Nama tampil di UI/daftar bot. |
| `description` | ya | Ringkasan singkat untuk manusia memilih skill. |
| `icon` | ya | Satu emoji (atau nama ikon) untuk daftar bot. |
| `prompt` | ya | Instruksi peran lengkap. Ini yang benar-benar memengaruhi bot. Tulis sebagai perintah ke bot, bukan deskripsi tentang bot. |
| `tools` | ya | Daftar kemampuan yang **diminta** skill ini (lihat di bawah). Boleh kosong `[]` untuk skill murni teks. |

Tidak ada field lain yang dikenal format contoh ini. Kalau menambah field
sendiri, anggap field itu diabaikan sampai loader-nya benar-benar dibuat.

## Format `SKILL.md`

Dokumen untuk manusia (dan untuk bot yang membaca file di workspace).
Struktur yang dipakai contoh-contoh di folder ini:

```markdown
# <Nama Skill>

Satu paragraf: skill ini membantu apa, untuk siapa.

## Kapan dipakai
- Pemicu / contoh permintaan pengguna.

## Input yang dibutuhkan
- Data yang harus ada sebelum mulai; tanya kalau belum ada.

## Langkah kerja
1. Urutan kerja bot, dari awal sampai hasil.

## Output
- Bentuk hasil akhir yang diserahkan ke pengguna.

## Batas & persetujuan
- Yang tidak boleh dilakukan skill ini.
- Aksi yang wajib berhenti dan minta persetujuan dulu
  (kirim/posting/hapus/bayar/deploy/restart, dll).

## Contoh prompt
> Contoh kalimat pengguna yang memicu skill ini.
```

`SKILL.md` dan `prompt` di `skill.json` harus konsisten: `prompt` adalah
versi padat yang disuntikkan ke bot, `SKILL.md` versi lengkap yang dibaca
manusia. Kalau mengubah aturan penting, ubah dua-duanya.

## `tools`: deklarasi, bukan izin

`tools` menyatakan kemampuan yang skill ini **harapkan** tersedia. Nama
yang dipakai contoh-contoh di sini:

| Nama | Artinya |
|---|---|
| `chat` | Menjawab di chat saja. |
| `files.read` | Membaca file di workspace bot. |
| `files.write` | Menulis/mengubah file di workspace bot. |
| `web.search` | Mencari di web (bila engine CLI bot mendukungnya). |
| `web.fetch` | Membuka/membaca halaman web tertentu. |
| `shell` | Menjalankan perintah terminal di mesin AllBot. |
| `browser` | Mengendalikan browser (lihat `docs/BROWSER-AGENT.md`). |
| `connectors.*` | Layanan luar, mis. `connectors.github`, `connectors.telegram` (lihat `docs/CONNECTORS.md`). |

Penting:

- Menulis `"shell"` atau `"connectors.telegram"` di `skill.json` **tidak
  memberi izin apa pun** dan tidak menghubungkan layanan apa pun. Kemampuan
  nyata bot ditentukan engine CLI-nya, izin OS/workspace-nya, dan konektor
  yang benar-benar kamu pasang sendiri.
- Skill yang meminta tool berbahaya (`shell`, `browser`, konektor yang bisa
  mengirim/menghapus) harus menulis di bagian **Batas & persetujuan** aksi
  mana yang wajib disetujui pengguna dulu.
- Jangan pernah menaruh token/API key/password di `SKILL.md` atau
  `skill.json`. Skill boleh dibagikan; rahasia tinggal di environment
  mesinmu (lihat `docs/CONNECTORS.md`).

## Skill contoh di folder ini

| Skill | Untuk |
|---|---|
| 🎬 [Konten](konten/SKILL.md) | Ide, naskah, caption, jadwal posting konten pendek. |
| 📈 [Saham](saham/SKILL.md) | Membaca data saham/forex, ringkasan, risiko — bukan nasihat investasi, tidak mengeksekusi order. |
| 🖥️ [Server](server/SKILL.md) | Cek kesehatan server, log, disk, deploy dengan persetujuan. |
| 💻 [Coding](coding/SKILL.md) | Menulis, me-review, dan mengetes kode di workspace bot. |
| 🔎 [Riset](riset/SKILL.md) | Riset bersumber, cek klaim, bandingkan pilihan. |

## Membuat skill sendiri

1. Salin folder skill contoh yang paling dekat, ganti nama foldernya
   (= `id` baru).
2. Ubah `skill.json`: `id`, `name`, `description`, `icon`, `prompt`,
   `tools` seperlunya saja — minta tool seminimal mungkin.
3. Tulis ulang `SKILL.md` mengikuti struktur di atas, terutama bagian
   **Batas & persetujuan**.
4. Pakai hari ini dengan menyalin `prompt`-nya ke role custom bot baru.
5. Uji dengan 2–3 contoh prompt; perbaiki `prompt` kalau bot melanggar
   batas atau format output.


## Install dari repo GitHub

Di UI AllBot: **🎒 Skills** → tempel `owner/repo` atau URL repo/subfolder
GitHub → **Install from GitHub**. Repo berisi banyak skill akan menampilkan
pilihan skill mana yang dipasang. Skill terpasang disimpan lokal di
`skills-installed/` (tidak masuk git) lengkap dengan sumber + commit, bisa
di-update/dihapus dari dialog yang sama. Arsip divalidasi (batas ukuran/jumlah
file, path traversal dan symlink ditolak). Script di dalam skill **tidak
pernah dijalankan otomatis**; mengaktifkan skill berisi script butuh
persetujuan eksplisit setelah daftar scriptnya ditampilkan.
