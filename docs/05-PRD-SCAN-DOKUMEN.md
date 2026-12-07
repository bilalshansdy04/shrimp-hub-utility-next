# Draft PRD — Fitur Scan Dokumen (CamScanner-Style, 100% Client-Side)

> **Status**: Draft Sementara (untuk review sebelum implementasi)  
> **Target Grup**: `Dokumen & PDF` (`/tools/scan-dokumen`)  
> **Engine**: `wasm` / `worker` (100% Client-Side, nol unggah ke server)

---

## 1. Latar Belakang & Tujuan
Pengguna sering perlu memindai dokumen fisik (KTP, kwitansi, surat, catatan, formulir) menjadi dokumen digital yang rapi, lurus, dan siap kirim tanpa menginstal aplikasi tambahan atau mengunggah dokumen sensitif ke server pihak ketiga.

Fitur **Scan Dokumen** di ShrimpHub menghadirkan pengalaman mirip **CamScanner** langsung di browser:
- **100% Client-Side**: Foto dan hasil pindaian diproses sepenuhnya di perangkat pengguna (Canvas / WebGL / `pdf-lib`), **tidak pernah disimpan di server**, dan langsung siap diunduh.
- **Adaptif Desktop & HP**:
  - **Desktop**: Fokus pada **unggah foto** (drag-and-drop / file picker).
  - **HP (Mobile)**: Otomatis menyediakan tombol **Ambil dari Kamera** langsung (`input capture="environment"` / kamera belakang) selain unggah galeri.

---

## 2. Alur Pengguna (User Flow)

1. **Input Halaman / Foto**
   - **Desktop**: Area dropzone *"Pilih atau seret foto dokumen (JPG, PNG, WebP)"*.
   - **Mobile**: Dua opsi jelas: **Buka Kamera** (langsung buka kamera belakang) dan **Pilih dari Galeri**.
   - Mendukung **multi-halaman** (tambah halaman berikutnya untuk digabung menjadi 1 PDF).
2. **Editor Perspektif 4-Sudut (CamScanner-Style)**
   - Saat foto dimuat, sistem **otomatis mendeteksi 4 sudut dokumen (*auto-edge detection*)** sebagai posisi awal (fallback ke margin default jika tepi tidak jelas).
   - Tampil kanvas editor dengan **overlay poligon/persegi 4 sudut** (*4-corner perspective crop*).
   - Keempat titik sudut (kiri-atas, kanan-atas, kanan-bawah, kiri-bawah) bisa **digeser bebas** (drag dengan mouse maupun sentuhan jari di HP) untuk menyesuaikan hasil deteksi awal.
   - Opsional: **Loupe / kaca pembesar mini** di sudut saat jari/kursor menggeser titik agar presisi.
   - Tombol bantu: **Putar 90°** dan **Reset Sudut**.
3. **Pratinjau & Filter Dokumen (Setelah Koreksi Perspektif)**
   - Hasil *perspective warp* (meluruskan trapesium menjadi persegi panjang tegak) langsung terlihat.
   - Pilihan preset filter ala CamScanner:
     - **Asli (Original)** — warna natural setelah diluruskan.
     - **Magic Color (Otomatis)** — tingkatkan kontras, cerahkan latar kertas, pertajam teks.
     - **Hitam Putih (B&W)** — threshold adaptif untuk dokumen cetak/teks hitam-putih tajam.
     - **Abu-abu (Grayscale)** — monokrom halus.
4. **Proses & Unduh (Two-Step UX ShrimpHub)**
   - Pengguna klik tombol **Proses hasil scan**.
   - Tampil `<ProcessProgressPanel>` (progres penyusunan gambar/PDF).
   - Tampil `<ProcessResultCard>` dengan tombol **Unduh PDF** (default, 1 atau banyak halaman) atau **Unduh JPG** (per halaman / ZIP jika multi-halaman).

---

## 3. Spesifikasi Fungsional

| Aspek | Detail |
| --- | --- |
| **Slug & Rute** | `/tools/scan-dokumen` (grup `dokumen`) |
| **Input Didukung** | `image/jpeg`, `image/png`, `image/webp`, `image/heic` (jika didukung browser) |
| **Deteksi Perangkat** | Tampilkan tombol kamera langsung saat viewport/device mendukung kamera (`coarse` pointer / mobile UA), tetap sediakan upload file di semua perangkat |
| **Auto-Edge Detection** | Deteksi tepi dokumen otomatis saat foto pertama kali dimuat (Canvas edge/contour ringan tanpa model ML berat), tetap bisa disesuaikan manual oleh pengguna |
| **Editor 4-Sudut** | 4 handle sudut draggable + garis penghubung + area gelap di luar poligon + touch-friendly (`touch-action: none`, hit target minimal `44x44px` di mobile) |
| **Koreksi Perspektif** | Transformasi homografi / bilinear-projective warp pada `Canvas` / `OffscreenCanvas` (tanpa dependensi berat jika cukup dengan solver 3x3 homography murni TypeScript) |
| **Filter Dokumen** | `Original`, `Magic Color`, `Grayscale`, `B&W` |
| **Output Format** | **PDF** (A4 / Fit to Image via `pdf-lib`) atau **JPG** (resolusi penuh) |
| **Privasi** | Zero server upload, zero storage; memory dibersihkan saat reset/pindah halaman |

---

## 4. Non-Goals
- **Tidak ada riwayat scan atau penyimpanan cloud** — semua hasil hanya ada di sesi aktif dan langsung diunduh.
- OCR otomatis di dalam tool ini (sudah ada tool terpisah `PDF OCR` di ShrimpHub).

---

## 5. Rencana Teknis Singkat
1. **Engine (`resources/js/engines/scanner.ts`)**:
   - Deteksi tepi dokumen otomatis (*auto-edge detection*) ringan di Canvas untuk menentukan 4 sudut awal saat foto diunggah.
   - Solver matriks homografi 3×3 (8-DOF) dari 4 titik sumber ke persegi panjang target.
   - Render *perspective warp* pada `HTMLCanvasElement` + filter piksel (`Original`, `Magic Color`, `Grayscale`, `B&W`).
   - Ekspor ke **JPG** (`canvas.toBlob`) atau **PDF** (menggunakan `pdf-lib` yang sudah terpasang).
2. **Komponen Workspace (`resources/js/components/workspaces/ScanWorkspace.tsx`)**:
   - Mode **Desktop** (upload) + **Mobile** (tombol kamera `capture="environment"` + upload).
   - Kanvas interaktif 4-sudut dengan pointer events (`onPointerDown`, `onPointerMove`, `onPointerUp`) agar mulus di mouse dan layar sentuh.
   - Multi-halaman (daftar thumbnail halaman di bawah/samping) + filter + Two-Step `Proses` → `Unduh`.
3. **Registrasi Tool**:
   - Tambahkan entri `scan-dokumen` di `resources/js/data/tools.ts` (grup `dokumen`) dan hubungkan di `resources/js/pages/Tool.tsx`.
