export type ToolGroupId = 'dokumen' | 'transkrip' | 'downloader' | 'gambar' | 'utilitas';

export interface ToolItem {
    slug: string;
    name: string;
    summary: string;
    subGroup?: string;
    engine: 'wasm' | 'worker' | 'server';
}

export interface ToolGroup {
    id: ToolGroupId;
    label: string;
    headline: string;
    description: string;
    tools: ToolItem[];
}

export const TOOL_GROUPS: ToolGroup[] = [
    {
        id: 'dokumen',
        label: 'Dokumen',
        headline: 'Alat PDF & Dokumen',
        description: 'Pindai dokumen 4-sudut, gabung, pisah, kompres, tanda tangani, hingga OCR tanpa mengunggah file ke server.',
        tools: [
            { slug: 'scan-dokumen', name: 'Scan dokumen', summary: 'Pindai & luruskan foto dokumen 4-sudut ke PDF/JPG', subGroup: 'Konversi', engine: 'worker' },
            { slug: 'jpg-to-pdf', name: 'JPG ke PDF', summary: 'Konversi gambar menjadi dokumen PDF', subGroup: 'Konversi', engine: 'worker' },
            { slug: 'pdf-to-jpg', name: 'PDF ke JPG', summary: 'Ekstrak tiap halaman ke gambar', subGroup: 'Konversi', engine: 'worker' },
            { slug: 'merge-pdf', name: 'Gabungkan PDF', summary: 'Satukan beberapa PDF sesuai urutan', subGroup: 'Atur', engine: 'wasm' },
            { slug: 'split-pdf', name: 'Pisahkan PDF', summary: 'Pecah halaman berdasarkan rentang', subGroup: 'Atur', engine: 'wasm' },
            { slug: 'organize-pdf', name: 'Atur halaman PDF', summary: 'Susun ulang atau hapus halaman visual', subGroup: 'Atur', engine: 'worker' },
            { slug: 'compress-pdf', name: 'Kompres PDF', summary: 'Perkecil ukuran file secara lokal', subGroup: 'Optimalkan', engine: 'wasm' },
            { slug: 'ocr-pdf', name: 'OCR PDF', summary: 'Ubah PDF scan menjadi teks', subGroup: 'Optimalkan', engine: 'worker' },
            { slug: 'rotate-pdf', name: 'Putar PDF', summary: 'Putar orientasi halaman satuan/massal', subGroup: 'Edit', engine: 'wasm' },
            { slug: 'watermark-pdf', name: 'Tambah tanda air', summary: 'Tempel teks atau logo dengan opacity', subGroup: 'Edit', engine: 'worker' },
            { slug: 'protect-pdf', name: 'Proteksi PDF', summary: 'Kunci dokumen dengan kata sandi', subGroup: 'Keamanan', engine: 'wasm' },
            { slug: 'sign-pdf', name: 'Tanda tangani PDF', summary: 'Bubuhkan tanda tangan langsung', subGroup: 'Keamanan', engine: 'worker' },
            { slug: 'redact-pdf', name: 'Samarkan PDF', summary: 'Sensor permanen data sensitif', subGroup: 'Keamanan', engine: 'worker' },
        ],
    },
    {
        id: 'transkrip',
        label: 'Transkrip',
        headline: 'Transkrip Sosmed & Audio',
        description: 'Ambil transkrip dari link YouTube, TikTok, Instagram, atau file audio lokal.',
        tools: [
            { slug: 'youtube-transcript', name: 'Transkrip YouTube', summary: 'Ambil subtitle & timestamp lewat link', engine: 'server' },
            { slug: 'tiktok-transcript', name: 'Transkrip TikTok', summary: 'Ekstrak teks ucapan dari video TikTok', engine: 'server' },
            { slug: 'instagram-transcript', name: 'Transkrip Instagram', summary: 'Ubah Reels menjadi teks dan SRT', engine: 'server' },
            { slug: 'local-whisper', name: 'Transkrip audio lokal', summary: 'Proses MP3/MP4 offline dengan Whisper WASM', engine: 'worker' },
        ],
    },
    {
        id: 'downloader',
        label: 'Downloader',
        headline: 'Downloader Sosmed',
        description: 'Unduh video, audio, dan gambar publik dari TikTok, Instagram, dan YouTube cukup dengan menempel tautan.',
        tools: [
            { slug: 'tiktok-downloader', name: 'Video TikTok', summary: 'Unduh video MP4 tanpa watermark atau audio MP3', engine: 'server' },
            { slug: 'ig-video-downloader', name: 'Video & Reels IG', summary: 'Simpan video Instagram lewat link', engine: 'server' },
            { slug: 'ig-image-downloader', name: 'Gambar & Carousel IG', summary: 'Unduh semua slide foto Instagram lewat link', engine: 'server' },
            { slug: 'youtube-downloader', name: 'Video & Audio YouTube', summary: 'Unduh MP4 atau audio langsung lewat link', engine: 'server' },
        ],
    },
    {
        id: 'gambar',
        label: 'Gambar',
        headline: 'Studio Gambar',
        description: 'Kompres, ubah format WebP/AVIF, dan hapus latar belakang langsung di browser.',
        tools: [
            { slug: 'compress-image', name: 'Kompres gambar', summary: 'Kurangi ukuran JPG, PNG, WebP', engine: 'wasm' },
            { slug: 'convert-image', name: 'Konversi & resize', summary: 'Ubah format dan dimensi massal', engine: 'wasm' },
            { slug: 'remove-bg', name: 'Hapus latar belakang', summary: 'Pisahkan objek lokal via WebGPU/WASM', engine: 'worker' },
        ],
    },
    {
        id: 'utilitas',
        label: 'Utilitas',
        headline: 'Audio, Video & Utilitas',
        description: 'Alat harian cepat untuk potong media, QR Code, JSON, dan pembanding teks.',
        tools: [
            { slug: 'trim-media', name: 'Potong & konversi AV', summary: 'Potong MP4 atau ekstrak MP3 via FFmpeg.wasm', engine: 'worker' },
            { slug: 'qr-generator', name: 'Generator QR Code', summary: 'Buat QR SVG dan PNG siap cetak', engine: 'wasm' },
            { slug: 'json-markdown', name: 'Formatter JSON & MD', summary: 'Validasi JSON dan pratinjau Markdown', engine: 'wasm' },
            { slug: 'text-diff', name: 'Bandingkan teks', summary: 'Lihat perbedaan dua blok teks berdampingan', engine: 'wasm' },
        ],
    },
];

export function findToolBySlug(slug: string): { group: ToolGroup; tool: ToolItem } | null {
    for (const group of TOOL_GROUPS) {
        const tool = group.tools.find((item) => item.slug === slug);
        if (tool) {
            return { group, tool };
        }
    }
    return null;
}
