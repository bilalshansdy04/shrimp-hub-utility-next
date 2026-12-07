# Rancang Bangun Sistem (System Architecture) — ShrimpHub (Next.js)

> **Tech Stack Inti:** **Next.js (App Router, TypeScript)** + **Client-Side Engines (`pdf-lib`, `pdfjs-dist`, `tesseract.js`, `fflate`, Canvas/Web Audio)** + **Vercel Serverless Functions (Node.js)** + **Tailwind CSS v4**  
> **Model Eksekusi:** App Shell, Routing & Stateless Social API oleh **Next.js**, 100% pemrosesan dokumen/gambar/utilitas di Browser (Client-Side).

---

## 1. Gambaran Besar Arsitektur

**ShrimpHub** menggunakan **Laravel Rust** (*Laravel for Rust*, framework resmi dari ekosistem Laravel yang ditulis dalam Rust di atas **Tokio** dan **Axum** dengan dukungan **Inertia.js**, routing, dan typed validation) sebagai **App Host & Shell**, sementara seluruh logika berat pemrosesan dokumen dan media dikompilasi ke **WebAssembly (WASM)** atau dijalankan di **Web Workers**.

```
+-----------------------------------------------------------------------+
|                         BROWSER PENGGUNA (CLIENT)                     |
|                                                                       |
|  +-----------------------+    +------------------------------------+  |
|  |   UI Layer (Inertia)  |    |      Client Storage (Privat)       |  |
|  |  - Landing Page       |    |  - OPFS (Origin Private File Sys)  |  |
|  |  - Grouped Navbar     |    |  - IndexedDB (Riwayat & Preset)    |  |
|  |  - Tool Workspaces    |    |  - localStorage (BYO API Keys/URL) |  |
|  +-----------+-----------+    +------------------+-----------------+  |
|              |                                   |                    |
|              v (PostMessage / Comlink)           v                    |
|  +-----------------------------------------------------------------+  |
|  |                   WEB WORKER POOL (Non-Blocking UI)             |  |
|  |                                                                 |  |
|  |  [PDF Worker]        [Media Worker]       [AI / OCR Worker]     |  |
|  |  - Rust WASM (lopdf) - FFmpeg.wasm        - Tesseract.js (WASM) |  |
|  |  - pdf-lib / pdf.js  - Rust image-rs WASM - ONNX / WebLLM       |  |
|  |  - qpdf.wasm         - jszip / fflate     - Whisper WASM        |  |
|  +-----------------------------------------------------------------+  |
+-----------------------------------------------------------------------+
               ^                                   ^
               | (HTML/Inertia/JS/CSS/WASM)        | (Opsional: BYO-API /
               |                                   |  Extension Bridge utk
+--------------+---------------+                   |  Link TikTok/IG/YT)
|    LARAVEL RUST SERVER       |                   v
|  - Tokio + Axum + Inertia.js |         +-------------------+
|  - COOP/COEP Middleware      |         | External BYO API  |
|  - Route Groups & SEO Pages  |         | (Cobalt / OpenAI) |
+------------------------------+         +-------------------+
```

---

## 2. Peran Laravel Rust

Meskipun pemrosesan file 100% di browser, **Laravel Rust** memberikan fondasi produksi berkecepatan tinggi (*single compiled binary*):
1. **Routing & SEO Landing Page (Inertia.js):** Menyajikan Landing Page ShrimpHub dan halaman per-alat (`/tools/merge-pdf`, `/tools/youtube-transcript`, dll.) dengan metadata SEO yang tepat menggunakan konvensi routing & controller **Laravel Rust** + **Inertia.js**.
2. **Security Headers Wajib WASM (Middleware):** Middleware **Laravel Rust** mengirimkan header `Cross-Origin-Opener-Policy: same-origin` dan `Cross-Origin-Embedder-Policy: require-corp` agar `SharedArrayBuffer` aktif (dibutuhkan oleh `FFmpeg.wasm` multi-thread dan performa WASM optimal).
3. **Zero-Upload Policy:** Tidak ada endpoint `POST /upload` untuk dokumen. Server hanya melayani halaman Inertia, aset statis, manifest PWA, dan file `.wasm` dengan kompresi `Brotli/Gzip` + cache header agresif.

---

## 3. Struktur Monorepo Proyek

```text
shrimphub/
├── Cargo.toml                  # Workspace Rust (Laravel Rust app + WASM crates)
├── app/                        # Struktur aplikasi Laravel Rust
│   ├── Http/
│   │   ├── Controllers/        # LandingController, ToolPageController
│   │   └── Middleware/         # CoopCoepMiddleware, CspMiddleware
│   └── ...
├── routes/                     # Definisi route web per grup alat
├── crates/                     # Library Rust yang dikompilasi ke WASM
│   ├── shrimphub-pdf-wasm/     # Merge, Split, Repair, Compress stream (lopdf)
│   ├── shrimphub-image-wasm/   # Resize, Compress, Convert format (image-rs)
│   └── shrimphub-utils-wasm/   # QR Code SVG/PNG, Diff, Hash, JSON tools
├── resources/                  # Frontend Inertia + TypeScript + Tailwind v4
│   ├── js/
│   │   ├── app.ts              # Entry point Inertia
│   │   ├── styles/             # Design tokens CSS (tokens.css) + Tailwind
│   │   ├── components/         # GroupedNavbar, Dropzone, FileList, Dialog
│   │   ├── workers/            # Web Worker wrappers (pdf.worker.ts, ffmpeg.worker.ts, ocr.worker.ts)
│   │   ├── engines/            # Adapter ke WASM & JS libraries
│   │   └── pages/              # Landing + 5 Tool Group Workspaces
├── package.json
└── docs/                       # Dokumentasi proyek (PRD, Architecture, Design System, Plan)
```

---

## 4. Arsitektur Engine Client-Side per Grup Alat

### A. Dokumen & PDF Engine
- **Lazy Loading Per Alat:** File WASM (`qpdf.wasm`, `tesseract.js`, `hub-pdf-wasm`) **tidak** dimuat saat membuka Landing Page. Dimuat *on-demand* saat pengguna membuka alat terkait.
- **Hybrid Rust-WASM + JS:**
  - `pdfjs-dist`: Rendering halaman PDF ke Canvas/Image untuk thumbnail, preview, Crop visual, Redact, dan PDF-to-JPG.
  - `hub-pdf-wasm` (`lopdf`) & `pdf-lib`: Manipulasi struktur PDF (Merge, Split, Rotate, Page Numbers, Watermark, Extract, Remove).
  - `qpdf.wasm`: Enkripsi (`Protect PDF`) dan dekripsi (`Unlock PDF`).
  - `tesseract.js`: OCR lokal di Worker dengan cache language data (`ind.traineddata`, `eng.traineddata`) di `IndexedDB`.
  - **Workflow Chain Runner:** Menjalankan output `Uint8Array` / `Blob` dari satu step langsung ke input step berikutnya di memori tanpa menyentuh disk/jaringan.

### B. Manajemen Memori Browser (File Besar)
- Gunakan **OPFS (Origin Private File System)** atau **Blob URLs** alih-alih menyimpan banyak file sebagai `base64` di RAM.
- Selalu panggil `URL.revokeObjectURL()` setelah preview tidak lagi ditampilkan.
- Untuk batch > 1 file output, kemas otomatis menjadi `.zip` menggunakan `fflate` (lebih ringan dan cepat dibanding `jszip`).

### C. Transkrip & Downloader Sosmed (Zero-Backend Strategy)
Karena kebijakan **CORS** browser melarang `fetch()` langsung ke server TikTok, Instagram, dan YouTube:
1. **BYO Endpoint (Bring Your Own API):** Pengguna dapat memasukkan URL API kompatibel (misalnya self-hosted **Cobalt** instance atau API ekstraktor pilihan pengguna) yang disimpan lokal di `localStorage`.
2. **Companion Extension Mode:** Dukungan opsional ekstensi browser lokal yang memiliki izin `host_permissions` untuk mengambil URL media/subtitle langsung dari tab aktif dan mengirimkannya ke halaman Hub via `window.postMessage`.
3. **Local Audio/Video Fallback (100% Offline):** Untuk Transkrip, pengguna selalu bisa *drop* file video/audio lokal (`.mp4`, `.mp3`, `.wav`) untuk ditranskrip langsung di browser via **Whisper WASM** (`@huggingface/transformers` / `whisper.wasm`).

### D. Image, Audio & Video Studio
- **Image:** `hub-image-wasm` (Rust `image` crate) untuk konversi/kompresi cepat, ditambah `@imgly/background-removal` (ONNX WebGPU/WASM) untuk hapus background.
- **Audio/Video:** `FFmpeg.wasm` dijalankan di Dedicated Web Worker. Jika `SharedArrayBuffer` tidak tersedia di browser tertentu, otomatis fallback ke `@ffmpeg/core` single-thread.

---

## 5. Keamanan & Privasi

1. **Content Security Policy (CSP):** Ketat, memblokir inline script tidak dikenal, hanya mengizinkan `worker-src 'self' blob:` dan `connect-src` ke endpoint yang dikonfigurasi pengguna.
2. **No Telemetry / No File Logging:** Tidak ada analytics yang merekam nama file, isi dokumen, atau URL sosmed pengguna.
3. **Sanitasi Input:** Semua input teks (HTML to PDF, Markdown preview, nama file) disanitasi menggunakan **DOMPurify** sebelum dirender ke DOM.
