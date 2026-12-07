# Desain Sistem & Panduan UI/UX — ShrimpHub

> Disusun berdasarkan skill **`unslop`** (5-line Direction, 4px grid, Neutral Ramp, Quiet Chrome) dan **`modern-web-guidance`** (`navbar`, native `popover`, `dialog`, accessibility).

---

## 1. Arah Desain (*Direction*)

- **Product:** **ShrimpHub** (`shrimphub`) — web utilitas serbaguna (*all-in-one*) untuk mengolah dokumen PDF, media, transkrip, dan alat teks 100% di browser tanpa upload ke server.
- **Character:** `tenang, presisi, seperti meja kerja rapi` (bukan "futuristik/AI-glow").
- **World:** Meja arsitek & kertas kerja (*Paper & Ink*) dengan aksen **Ember Coral** (`#c2410c`, selaras dengan identitas *ShrimpHub*) — kertas hangat, tinta gelap yang tajam, garis tipis presisi, dan stempel aksen tunggal.
- **Moments:**
  1. **Interactive Tool Preview / Dropzone Aktif** di Landing Page (menampilkan simulasi nyata halaman PDF yang disusun/dikompres, bukan ilustrasi abstrak).
  2. **Status Privasi Lokal** di workspace (indikator langsung bahwa pemrosesan berjalan di Worker lokal).
- **Signature:** *Stamp / Monospace Pill* bertepi tajam (`4px` radius) yang menandai jumlah halaman, ukuran file sebelum/sesudah, dan shortcut keyboard (`Ctrl+K`).

---

## 2. Anti-Slop Guardrails (Aturan Wajib)

Mengikuti panduan `unslop`:
1. **Dilarang keras:** Gradien ungu-biru, teks bergradien, *glow* berwarna, *blur blob* di belakang hero, badge `New ✨` / `AI-Powered 🚀`, dan tanda seru (`!`) di label UI.
2. **Satu Aksen Saja:** Chrome navigasi, border, dan teks tetap netral. Aksen hanya untuk tombol aksi utama, item aktif, dan satu angka penting.
3. **Ikon Seragam:** Gunakan **Lucide Icons** ukuran `16px` atau `18px`, `stroke-width: 1.5`, warna mengikuti `text-secondary` atau `text-muted` (tidak warna-warni per kartu).
4. **Sentence Case:** Semua label navigasi, tombol, dan heading menggunakan *Sentence case* (mis. `Gabungkan PDF`, bukan `GABUNGKAN PDF`).

---

## 3. Design Tokens (Three-Layer Architecture)

### A. Palet Warna (Editorial Utility — Light Mode)

*Landing Page menggunakan ramp **Warm (Paper & Ink)**; Workspace menggunakan **Graphite Light** agar mata nyaman saat mengedit dokumen berjam-jam.*

```css
:root {
  /* === PRIMITIVES === */
  --paper-50: #fdfbf7;
  --paper-100: #f7f4ee;
  --paper-200: #efe9df;
  --ink-900: #1f1b16;
  --ink-700: #5e554a;
  --ink-500: #7b7266;

  --graphite-50: #fafafa;
  --graphite-0: #ffffff;
  --graphite-100: #f4f4f5;
  --graphite-900: #171717;
  --graphite-700: #525252;
  --graphite-500: #737373;

  --ember-600: #c2410c;
  --ember-700: #9a3412;
  --green-600: #16a34a;
  --red-600: #dc2626;

  /* === SEMANTIC (Landing: Warm) === */
  --bg-page: var(--paper-100);
  --bg-card: var(--paper-50);
  --bg-raised: var(--paper-200);
  --text-primary: var(--ink-900);
  --text-secondary: var(--ink-700);
  --text-muted: var(--ink-500);
  --border-hairline: rgba(31, 27, 22, 0.08);

  /* === ACCENT & STATUS === */
  --color-accent: var(--ember-600);
  --color-accent-hover: var(--ember-700);
  --color-accent-fg: #ffffff;
  --color-positive: var(--green-600);
  --color-negative: var(--red-600);

  /* === MOTION === */
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --dur-fast: 150ms;
  --dur-menu: 180ms;
  --dur-enter: 350ms;
}

/* Workspace Override: Neutral Graphite Light */
[data-surface="workspace"] {
  --bg-page: var(--graphite-50);
  --bg-card: var(--graphite-0);
  --bg-raised: var(--graphite-100);
  --text-primary: var(--graphite-900);
  --text-secondary: var(--graphite-700);
  --text-muted: var(--graphite-500);
  --border-hairline: rgba(23, 23, 23, 0.08);
}
```

### B. Tipografi

| Peran | Font Family | Ukuran (px) | Line Height | Weight |
| :--- | :--- | :--- | :--- | :--- |
| **Hero Headline** | `Instrument Serif` (Display) | `56–72` (desktop), `36–44` (mobile) | `1.04` | `400` |
| **Page Title** | `Instrument Sans` | `28–36` | `1.15` | `500` |
| **Hero Subhead** | `Instrument Sans` | `18–20` | `28px` | `400` |
| **Body & Nav** | `Instrument Sans` | `14–15` | `20–22px` | `400–500` |
| **Captions** | `Instrument Sans` | `13` | `20px` | `400` |
| **Meta, Ukuran File, Shortcut** | `JetBrains Mono` | `12` | `16px` | `400` |

### C. Spacing & Radius (4px Grid)

- **Spacing Scale:** `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128` (dilarang nilai ganjil seperti `13px`).
- **Radius:**
  - Keycap / Badge / Tag: `4px`
  - Input / Button / Nav Row: `8px`
  - Card: `12px`
  - Modal / Dropzone Panel: `16px`
- **Shadow (Light Theme):**
  - Kecil (card/button): `0 1px 2px rgba(0, 0, 0, 0.05)`
  - Mengambang (popover/dropdown): `0 8px 24px rgba(0, 0, 0, 0.06)`

---

## 4. Arsitektur Navigasi (*Grouped Navbar* — Modern Web Guidance)

Mengikuti panduan `navbar` dari **Modern Web Guidance**:
1. **Satu `<nav>` Semantik:** Menggunakan satu pohon markup HTML untuk desktop dan mobile tanpa duplikasi DOM.
2. **5 Grup Terpisah di Top Bar (`56px` tinggi):**
   - `Dokumen` (Popover Mega-Menu: Organize, Optimize, Convert to/from PDF, Edit, Security, Workflows)
   - `Transkrip` (YouTube, TikTok, Instagram, Audio Lokal)
   - `Downloader` (TikTok Video, IG Reels/Video, IG Image/Carousel)
   - `Gambar` (Compress, Resize/Convert, Remove BG)
   - `Utilitas` (Audio/Video Trim, QR Generator, JSON/Diff)
   - Sisi kanan: Tombol `Cari alat (Ctrl+K)` + Indikator `100% Lokal`.
3. **Mekanisme Native Popover + CSS Anchor Positioning:**
   - Setiap trigger grup menggunakan `<button popovertarget="group-menu" aria-expanded="false">`.
   - Menu dropdown menggunakan `popover="auto"` dan diposisikan dengan `anchor()` (serta fallback `getBoundingClientRect()` untuk browser lama).
   - Pada layar sempit (atau saat baris tidak muat), tombol `Menu` muncul dan membuka drawer `popover="auto"` dengan daftar grup yang bisa di-expand.

---

## 5. Layout Utama: Landing Page & Workspace

### A. Struktur Landing Page
1. **Header / Grouped Navbar** (`56px`, sticky, hairline bawah `1px`).
2. **Hero Section** (`96px` jarak dari header):
   - Headline serif: *"Olah dokumen dan media langsung di perangkatmu"*
   - Subhead (maks `36rem`): *"Gabung PDF, kompres gambar, hingga transkrip konten tanpa mengunggah satu byte pun ke server."*
   - 1 Primary CTA (`Buka alat PDF`) + 1 Secondary CTA (`Lihat semua grup`).
   - Sebelah kanan / bawah: **Interactive Live Dropzone Preview** (pengguna bisa langsung drop PDF di halaman depan untuk merasakan kecepatan lokal).
3. **5-Group Bento Directory:** 5 kartu grup yang rapi (bukan 40 kartu kecil sekaligus), masing-masing menampilkan 4–5 alat terpopuler dan tautan `Lihat semua`.
4. **Privacy Proof Strip:** 3 kolom ringkas: *Tanpa Upload Server*, *Berjalan Offline (WASM)*, *Tanpa Akun & Batas*.
5. **Footer Minimalis:** Tautan cepat per grup + Status versi & kredit.

### B. Struktur Workspace Alat (Seragam untuk Semua 40+ Alat)
- **Top Bar:** Grouped Navbar + Breadcrumb (`Dokumen / Gabungkan PDF`).
- **Area Kerja (Fluid, max-width `1280px`, padding `24–32px`):**
  - **Kiri / Utama (2/3 lebar):** Dropzone atau Canvas Preview (mis. grid thumbnail halaman PDF untuk Merge/Organize, atau player preview untuk Audio/Video).
  - **Kanan / Panel Kontrol (`320px` lebar):** Pengaturan spesifik alat (mis. tingkat kompresi, posisi watermark, format output) + Tombol Aksi Utama (`Proses & Unduh`).
- **Progress & Result State:** Menggunakan native `<progress>` atau status bar dengan estimasi ukuran sebelum vs sesudah (angka `tabular-nums` monospace).
