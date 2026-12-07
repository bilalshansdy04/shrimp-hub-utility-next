# Product Requirements Document (PRD) — ShrimpHub

> **Nama Produk:** **ShrimpHub** (`shrimphub`)  
> **Status:** Draft v1.1  
> **Tanggal:** 2026-12-03  
> **Prinsip Utama:** 100% Client-Side Processing — *File pengguna tidak pernah diunggah ke server.*

---

## 1. Visi & Ringkasan Produk

**ShrimpHub** adalah platform web utilitas serbaguna (*all-in-one*) untuk kebutuhan pengolahan dokumen, media, transkrip, dan utilitas harian. Seluruh pemrosesan file (PDF, gambar, audio, video, teks) berjalan langsung di browser pengguna menggunakan **WebAssembly (Rust/WASM)** dan **Web Workers**, sehingga cepat, privat, dan dapat bekerja secara *offline* (PWA).

### Nilai Utama (Value Proposition)
1. **Privasi Tanpa Kompromi:** Dokumen sensitif (KTP, kontrak, laporan keuangan) tidak pernah meninggalkan perangkat pengguna.
2. **Satu Atap Terstruktur:** Menggabungkan 5 kategori besar alat kerja dalam satu antarmuka dengan navigasi grup yang jelas (*Grouped Navbar*).
3. **Zero Upload Wait:** Tidak ada waktu tunggu unggah/unduh file besar ke server; kecepatan bergantung pada perangkat lokal.
4. **Tanpa Login / Tanpa Batas Harian:** Tidak ada paywall per file atau batas kuota server.

---

## 2. Target Pengguna

| Segmen | Kebutuhan Utama |
| :--- | :--- |
| **Mahasiswa & Peneliti** | Gabung/kompres PDF tugas, OCR buku scan, transkrip video kuliah YouTube/TikTok, rangkum PDF. |
| **Pekerja Kantoran & Legal** | Tanda tangan PDF, samarkan (redact) data sensitif, proteksi/buka kunci PDF, konversi gambar ke PDF. |
| **Kreator Konten & Social Media** | Download video/gambar IG & TikTok tanpa watermark, transkrip konten video menjadi teks/caption. |
| **Developer & Umum** | Kompres/konversi gambar WebP/AVIF, potong audio/video cepat, QR generator, JSON/Markdown/Diff tools. |

---

## 3. Struktur Grup & Daftar Fitur Lengkap

Aplikasi dipisahkan menjadi **5 Grup Utama** pada *Grouped Navbar*:

### Grup 1: Dokumen & PDF (30+ Fitur)

| Sub-Grup | Fitur | Deskripsi Fungsional | Engine Client-Side |
| :--- | :--- | :--- | :--- |
| **Organize PDF** | **Merge PDF** | Gabung banyak PDF dengan drag-and-drop urutan halaman. | Rust WASM (`lopdf`) / `pdf-lib` |
| | **Split PDF** | Pecah PDF berdasarkan rentang halaman atau per halaman. | Rust WASM / `pdf-lib` |
| | **Remove Pages** | Hapus halaman tertentu secara visual via thumbnail. | `pdfjs-dist` + `pdf-lib` |
| | **Extract Pages** | Ekstrak halaman pilihan menjadi file PDF baru. | `pdf-lib` |
| | **Organize PDF** | Susun ulang, sisipkan halaman kosong/PDF lain, hapus visual. | `pdfjs-dist` + `pdf-lib` |
| | **Scan to PDF** | Ambil foto dari kamera/webcam perangkat & crop perspektif ke PDF. | `getUserMedia` + Canvas + `pdf-lib` |
| **Optimize PDF** | **Compress PDF** | Kompresi stream, subset font, dan downsample gambar di dalam PDF. | Rust WASM + Canvas/OffscreenCanvas |
| | **Repair PDF** | Rekonstruksi xref table & struktur PDF yang corrupt ringan. | Rust WASM (`lopdf` recovery) |
| | **OCR PDF** | Ekstrak teks dari PDF scan/gambar menjadi searchable PDF/teks. | `tesseract.js` (WASM) |
| **Convert to PDF** | **JPG/PNG/WebP to PDF** | Gabung gambar ke PDF dengan atur margin, ukuran kertas, orientasi. | `pdf-lib` |
| | **Word (.docx) to PDF** | Konversi DOCX ke PDF di browser (best-effort layout rendering). | `mammoth.js` / `docx-preview` -> print/canvas PDF |
| | **Excel (.xlsx) to PDF** | Render tabel spreadsheet ke halaman PDF rapi. | `SheetJS (xlsx)` -> HTML Table -> PDF |
| | **PowerPoint (.pptx) to PDF** | Render slide dasar ke PDF (best-effort client-side). | `pptx` XML parser -> Canvas/SVG -> PDF |
| | **HTML to PDF** | Konversi kode HTML/Markdown lokal atau URL (via CORS/extension). | DOM/Canvas/Print engine |
| **Convert from PDF** | **PDF to JPG/PNG** | Render setiap halaman ke gambar resolusi tinggi (ZIP jika banyak). | `pdfjs-dist` + `jszip` |
| | **PDF to Word (.docx)** | Ekstrak teks & struktur paragraf dasar ke `.docx`. | `pdfjs-dist` + `docx` |
| | **PDF to Excel (.xlsx)** | Deteksi koordinat tabel teks dan ekspor ke `.xlsx`. | `pdfjs-dist` + `SheetJS` |
| | **PDF to PowerPoint (.pptx)** | Ekspor halaman sebagai slide gambar/teks ke `.pptx`. | `pdfjs-dist` + `pptxgenjs` |
| | **PDF to PDF/A** | Tambah metadata XMP & embed font dasar standar arsip. | `pdf-lib` / Rust WASM |
| **Edit PDF** | **Rotate PDF** | Putar halaman 90°/180°/270° satuan atau massal. | `pdf-lib` |
| | **Add Page Numbers** | Sisipkan nomor halaman (posisi, font, format `1/N`). | `pdf-lib` |
| | **Add Watermark** | Tempel teks atau logo PNG dengan opacity, rotasi, dan posisi. | `pdf-lib` |
| | **Crop PDF** | Potong margin / MediaBox & CropBox secara visual. | `pdf-lib` |
| | **Edit & Annotate PDF** | Tambah teks, gambar, bentuk (persegi/lingkaran/garis), coretan. | Canvas overlay + `pdf-lib` |
| **Security & Sign** | **Protect PDF** | Enkripsi PDF dengan password (RC4/AES). | Rust WASM / `qpdf.wasm` |
| | **Unlock PDF** | Hapus proteksi password (jika pengguna memiliki passwordnya). | `qpdf.wasm` |
| | **Sign PDF** | Gambar tanda tangan / upload PNG tanda tangan & tempel ke halaman. | Signature Pad + `pdf-lib` |
| | **Redact PDF** | Sensor permanen area terpilih (rasterize area agar teks hilang total). | `pdfjs-dist` + Canvas + `pdf-lib` |
| | **Compare PDF** | Bandingkan 2 PDF berdampingan (diff teks & visual overlay). | `pdfjs-dist` + `diff` |
| **AI & Workflows** | **Summarize PDF** | Ringkas isi PDF menggunakan WebLLM (lokal) atau BYO API Key. | `WebLLM` / `Chrome Built-in AI` / BYO Key |
| | **Translate PDF** | Terjemahkan teks PDF (BYO API Key / Browser Translator API). | BYO Key / `Translator API` |
| | **Workflows (Chain)** | Rangkai beberapa alat (misal: Merge -> Compress -> Watermark). | Pipeline Runner di Web Worker |

---

### Grup 2: Transkrip Sosmed (Link-Based & Lokal)

| Fitur | Deskripsi | Catatan Teknis (100% Client-Side) |
| :--- | :--- | :--- |
| **YouTube Transcript** | Ambil subtitle/transkrip + timestamp dari link YouTube. | Menggunakan **BYO-Endpoint / CORS Proxy / Ekstensi Browser**, atau fallback upload audio lokal. |
| **TikTok Transcript** | Ekstrak audio/caption dari link TikTok dan transkripsi ke teks. | Idem: via BYO-Endpoint/Ekstensi; jika file audio lokal, diproses **Whisper WASM** di browser. |
| **Instagram Transcript** | Transkrip Reels/Video IG lewat link atau file lokal. | Idem. Mendukung ekspor `.txt`, `.srt`, `.vtt`, dan ringkasan poin. |

---

### Grup 3: Downloader Sosmed

| Fitur | Deskripsi | Catatan Teknis (100% Client-Side) |
| :--- | :--- | :--- |
| **TikTok Video Downloader** | Unduh video TikTok (MP4) atau audio (MP3) lewat link. | Karena aturan CORS browser memblokir fetch langsung ke `tiktok.com`, fitur ini bekerja melalui **Konfigurasi Endpoint Sendiri (BYO Cobalt/API URL)** atau **Companion Browser Extension**. |
| **Instagram Video / Reels** | Unduh Reels/Video IG lewat link. | Sama seperti di atas (BYO Endpoint / Ekstensi). |
| **Instagram Image / Carousel** | Unduh foto tunggal atau seluruh slide carousel IG sebagai ZIP. | Sama seperti di atas + `jszip` client-side. |

---

### Grup 4: Image & Media Studio

| Fitur | Deskripsi | Engine Client-Side |
| :--- | :--- | :--- |
| **Image Compress** | Kompres JPG, PNG, WebP massal dengan preview before/after & target KB. | Rust WASM (`image` / `mozjpeg` / `oxipng`) |
| **Image Convert & Resize** | Konversi antar format (JPG, PNG, WebP, AVIF) & resize batch. | OffscreenCanvas / Rust WASM |
| **Remove Background** | Hapus latar belakang foto secara lokal tanpa upload. | `@imgly/background-removal` (ONNX Runtime Web / WebGPU) |

---

### Grup 5: Audio, Video & Dev/Text Utilities

| Fitur | Deskripsi | Engine Client-Side |
| :--- | :--- | :--- |
| **Video/Audio Trimmer & Converter** | Potong video/audio, ekstrak MP3 dari MP4, kompres video ringan. | `FFmpeg.wasm` (SharedArrayBuffer / Single-thread fallback) |
| **QR & Barcode Generator** | Buat QR Code (URL, Wi-Fi, vCard) ekspor SVG/PNG. | Rust WASM / `qrcode` |
| **JSON, Markdown & Diff Tools** | Format/validasi JSON, preview Markdown, bandingkan teks (Diff). | Pure TypeScript / Rust WASM |

---

## 4. Halaman Utama (Landing Page) & Navigasi

1. **Landing Page:**
   - Hero section yang menjelaskan proposisi nilai (*"Semua alat dokumen & media, diproses langsung di perangkatmu"*), CTA utama (*Buka Workspace*) dan CTA sekunder (*Jelajahi Alat*).
   - Bento/Grid showcase untuk 5 Grup Alat (tanpa clutter semua 40+ tombol di hero).
   - Bukti arsitektur privasi (penjelasan visual bahwa tab Network kosong saat memproses PDF).
   - Pencarian cepat (*Command Palette `Ctrl+K`*) untuk langsung melompat ke alat mana saja.
2. **Grouped Navbar:**
   - Top bar dengan 5 grup terpisah: `Dokumen`, `Transkrip`, `Downloader`, `Gambar`, `Utilitas`.
   - Pada layar lebar: dropdown/mega-popover terstruktur per sub-grup.
   - Pada layar sempit: popover drawer responsif dengan akses cepat.

---

## 5. Batasan & Risiko yang Diterima (Explicit Non-Goals)

1. **Tidak ada penyimpanan cloud / akun pengguna:** Semua riwayat sementara disimpan di `IndexedDB` / `OPFS` browser dan bisa dihapus satu klik.
2. **Keterbatasan Office-to-PDF di Browser:** Konversi `.docx`/`.xlsx`/`.pptx` di browser adalah *best-effort* (tata letak kompleks dengan macro atau font khusus Windows mungkin sedikit bergeser dibanding Microsoft Office desktop).
3. **Keterbatasan CORS untuk Link Sosmed:** Tanpa backend/proxy milik sendiri, browser secara teknis dilarang mengambil stream langsung dari domain TikTok/IG/YouTube. Aplikasi akan menyediakan **Panel Pengaturan Endpoint (BYO API seperti Cobalt instance)** dan **Mode File Lokal (Whisper WASM)** agar tetap 100% bebas server aplikasi.

---

## 6. Metrik Keberhasilan (MVP)

- **Privasi:** `0` byte file pengguna terkirim ke server host saat menggunakan alat Dokumen, Gambar, dan Audio/Video.
- **Performa:** Lighthouse Performance >= 95 di Landing Page; LCP < 1.5 detik.
- **Aksesibilitas:** Skor Lighthouse Accessibility >= 95; semua navigasi & modal dapat dioperasikan dengan keyboard.
