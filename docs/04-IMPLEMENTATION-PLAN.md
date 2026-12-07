# Rencana Implementasi — ShrimpHub (Next.js Edition)

> **Target Stack:** **Next.js (App Router + Route Handlers)** + Client-Side Engines (`pdf-lib`, `pdfjs-dist`, `tesseract.js`, `fflate`, `Canvas/Web Audio`) + TypeScript + Tailwind CSS v4  
> **Hosting Target:** **Vercel Hobby (Gratis, tanpa kartu kredit, zero sleep)** — Root Directory `next/`  
> **Metode Kerja:** Porting 1:1 seluruh fitur & desain sistem dari versi `laravel-rust/` agar identik dan siap deploy di Vercel.

---

## Fase 0: Fondasi Proyek & Design System
**Tujuan:** Menyiapkan kerangka **Laravel Rust**, pipeline build frontend Inertia, dan token desain **ShrimpHub**.

- [x] **Inisialisasi Workspace Rust & Laravel Rust:**
  - Setup proyek **Laravel Rust** (`shrimphub`) beserta route `/` dan `/tools/{slug}`.
  - Konfigurasi middleware HTTP untuk header `COOP: same-origin` dan `COEP: credentialless`.
- [x] **Inisialisasi Frontend & Design Tokens:**
  - Setup Vite + Inertia.js + TypeScript + Tailwind CSS v4 di `resources/`.
  - Implementasi `tokens.css` (Warm Paper & Graphite Light, `Instrument Serif`, `Instrument Sans`, `JetBrains Mono`, Lucide icons).
- [x] **Komponen Inti UI (`modern-web-guidance` & `unslop` compliant):**
  - `GroupedNavbar`: 5 grup (`Dokumen`, `Transkrip`, `Downloader`, `Gambar`, `Utilitas`) dengan mega-menu terstruktur.
  - `CommandPalette` (`Ctrl+K`) menggunakan native `<dialog>`.

---

## Fase 1: Landing Page & Vertical Slice PDF Engine
**Tujuan:** Landing page selesai dan alat PDF inti berjalan 100% client-side.

- [x] **Landing Page:**
  - Hero section dengan Interactive Quick-Dropzone, 5-Group Bento Directory, dan Privacy Proof Strip.
- [x] **PDF Engine (`resources/js/engines/pdf.ts`):**
  - Integrasi `pdf-lib` & `pdfjs-dist` worker lokal + `fflate` untuk pengemasan ZIP.
- [x] **Alat PDF Prioritas:**
  1. `Merge PDF` (reorder file & gabung)
  2. `Split PDF` & `Organize PDF`
  3. `Rotate PDF`
  4. `JPG/PNG/WebP to PDF` & `PDF to JPG/PNG`
  5. `Compress PDF` (downsample halaman via Canvas & object streams)

---

## Fase 2: Ekspansi Alat Dokumen & PDF
**Tujuan:** Menambahkan edit, keamanan, dan OCR langsung di browser.

- [x] **Edit & Anotasi:**
  - `Add Watermark`, `Sign PDF` (kanvas tanda tangan), `Redact PDF` (rasterisasi permanen area sensor).
- [x] **Optimize:**
  - `OCR PDF` (ekstraksi teks lokal via `tesseract.js` Bahasa Indonesia & Inggris).
- [ ] **Keamanan & Konversi Lanjutan (Lanjutan):**
  - Integrasi `qpdf.wasm` untuk enkripsi/dekripsi password `Protect PDF` & `Unlock PDF`.
  - Office conversions (`Word/Excel/PPT <-> PDF`) dan `Workflows` berantai.

---

## Fase 3: Grup Transkrip & Downloader Sosmed
**Tujuan:** Menghadirkan fitur link TikTok, IG, YouTube tanpa server penyimpanan file.

- [x] **Panel Konfigurasi Endpoint Lokal (`SocialWorkspace.tsx`):**
  - Input URL BYO-API (mis. instance Cobalt) disimpan aman di `localStorage`.
- [x] **Grup Transkrip:**
  - `YouTube Transcript`, `TikTok Transcript`, `Instagram Transcript` dengan editor segmen & ekspor `.txt`, `.srt`, `.vtt`.
  - Mode audio/video lokal (`local-whisper`) siap putar sambil menyusun transkrip.
- [x] **Grup Downloader:**
  - `TikTok Video/Audio`, `IG Video & Reels`, `IG Image & Carousel` lewat endpoint BYO-API.

---

## Fase 4: Image Studio & Audio/Video/Dev Utilities
**Tujuan:** Melengkapi Grup 4 dan Grup 5.

- [x] **Image & Media Studio (`resources/js/engines/image.ts`):**
  - `Image Compress`, `Resize & Convert` (WebP, JPEG, PNG massal + ZIP).
  - `Remove Background` client-side berbasis flood-fill tepi & feathering alpha.
- [x] **Audio & Dev Utilities (`resources/js/engines/utilities.ts`):**
  - `Trim & Export WAV` via Web Audio API.
  - `QR Generator` (SVG/PNG), `JSON Formatter & Markdown Preview` (disanitasi DOMPurify), dan `Text Diff`.

---

## Fase 5: PWA & Verifikasi Kualitas
**Tujuan:** Memastikan kualitas visual, aksesibilitas, dan build produksi.

- [x] **PWA Manifest:**
  - `public/manifest.webmanifest` terdaftar di `app.html`.
- [x] **Audit & Verifikasi Build:**
  - `npm run types:check`, `npm run build`, `cargo clippy --all-targets`, dan feature tests (`tests/welcome.rs`, `tests/tools.rs`).
