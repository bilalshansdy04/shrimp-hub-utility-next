# Rencana Perombakan Landing Page — ShrimpHub

> **Status**: Draft Plan (belum dieksekusi)  
> **Target File**: `resources/js/pages/Welcome.tsx` & komponen pendukung (`FeatureCarousel.tsx`)  
> **Prinsip Desain**: *Paper & Ink* (`unslop`), mudah dipahami orang awam, interaktif, dan tanpa istilah teknis yang membingungkan.

---

## 1. Perombakan Copywriting (Ramah Orang Awam)

Mengganti istilah teknis (`Zero upload · Rust WASM & Web Workers`) dengan bahasa sehari-hari yang langsung meyakinkan pengguna awam bahwa file mereka aman:

| Bagian | Sebelumnya | Sesudah (Rencana Baru) |
| --- | --- | --- |
| **Badge Hero** | `Zero upload · Rust WASM & Web Workers` | `Aman di HP & Laptop · File tidak pernah dikirim ke internet` |
| **Headline Hero** | `Olah dokumen dan media langsung di perangkatmu` | `Edit PDF, scan dokumen, dan rapikan foto langsung di perangkatmu.` |
| **Subhead Hero** | `Gabung PDF, kompres gambar, hingga transkrip konten tanpa mengunggah satu byte pun ke server.` | `File pribadimu tidak pernah dikirim ke server atau cloud mana pun. Semua dikerjakan langsung di browser — cepat, gratis, dan aman untuk KTP, kontrak, atau tugas.` |
| **CTA Utama** | `Buka alat PDF` | `Mulai Scan Dokumen` (`/tools/scan-dokumen`) |
| **CTA Sekunder** | `Lihat semua grup` | `Jelajahi Semua Alat` (`#grup-alat`) |
| **Quick Dropzone** | `Tidak ada koneksi upload ke server — cek tab Network browser` | `File hanya dibuka di perangkatmu — tidak dikirim ke mana-mana` |

### Penjelasan Privasi "Bahasa Sederhana" (3 Kartu Jaminan)
1. **Tidak Pernah Keluar dari HP / Laptop**  
   File Anda tidak diunggah ke server mana pun. Ibarat mengedit di meja kerja sendiri, bukan menitipkan dokumen ke orang lain.
2. **Bisa Dipakai Tanpa Kuota / Offline**  
   Setelah halaman terbuka, alat PDF, scan dokumen, dan studio gambar tetap berjalan lancar meski internet dimatikan.
3. **Tanpa Daftar & Tanpa Batas**  
   Tidak perlu buat akun, tidak ada watermark, dan tidak ada batas jumlah file per hari.

---

## 2. Carousel Fitur Interaktif (`FeatureCarousel.tsx`)

Menambahkan carousel interaktif yang elegan di Landing Page (sesuai desain *Paper & Ink* tanpa gradien/glow berlebihan) untuk memasarkan dan menjelaskan tiap fitur utama:

- **Navigasi**: Tab kategori di atas + tombol Prev/Next + indikator titik + dukungan swipe/klik.
- **5 Slide Utama**:
  1. **Scan Dokumen (CamScanner di Browser)** — Simulasi visual kertas miring 4-sudut yang diluruskan dengan filter `Magic Color`, tombol langsung ke `/tools/scan-dokumen`.
  2. **Olah & Gabung PDF** — Simulasi gabung/kompres/tanda tangan PDF dengan perbandingan ukuran sebelum vs sesudah, tombol ke `/tools/merge-pdf`.
  3. **Studio Gambar & Hapus Latar** — Simulasi kompres/konversi WebP & hapus background, tombol ke `/tools/compress-image`.
  4. **Downloader & Transkrip Sosmed** — Penjelasan singkat tempel link TikTok/IG/YouTube untuk unduh foto carousel atau ambil transkrip, tombol ke `/tools/ig-image-downloader`.
  5. **Utilitas Harian** — QR Code siap cetak, Formatter JSON/Markdown, Potong Audio/Video, tombol ke `/tools/qr-generator`.

---

## 3. Quick Dropzone Cerdas & Direktori Fitur Lengkap
- **Quick Dropzone di Hero**: Saat pengguna menjatuhkan file:
  - Jika **PDF**: langsung menyarankan tombol *Gabungkan PDF*, *Kompres PDF*, atau *PDF ke JPG*.
  - Jika **Gambar (JPG/PNG/WebP)**: langsung menyarankan tombol *Scan Dokumen* atau *Kompres Gambar*.
- **Direktori 5 Grup Alat**: Menampilkan penjelasan manfaat tiap grup dengan bahasa yang mudah dipahami serta daftar alat yang bisa langsung diklik.
