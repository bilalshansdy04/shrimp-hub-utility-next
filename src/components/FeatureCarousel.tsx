'use client';

import Link from 'next/link';
import {
    ArrowRight,
    Check,
    ChevronLeft,
    ChevronRight,
    Download,
    FileText,
    Film,
    Image as ImageIcon,
    Pause,
    Play,
    QrCode,
    Scan,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface SlideItem {
    id: string;
    tabLabel: string;
    badge: string;
    title: string;
    description: string;
    highlights: string[];
    ctaLabel: string;
    ctaHref: string;
    secondaryLabel?: string;
    secondaryHref?: string;
}

const SLIDES: SlideItem[] = [
    {
        id: 'scan',
        tabLabel: 'Scan Dokumen',
        badge: 'CamScanner di Browser',
        title: 'Foto kertas miring, luruskan jadi PDF rapi dalam hitungan detik',
        description:
            'Cukup unggah foto dari laptop atau langsung jepret pakai kamera HP. Keempat sudut kertas terdeteksi otomatis dan bisa digeser bebas dengan kaca pembesar presisi.',
        highlights: [
            'Deteksi tepi dokumen otomatis & bisa disesuaikan 4 sudut',
            'Filter Magic Color untuk mencerahkan kertas dan menajamkan teks',
            'Gabung banyak halaman sekaligus ke PDF A4 siap cetak',
        ],
        ctaLabel: 'Coba Scan Dokumen',
        ctaHref: '/tools/scan-dokumen',
        secondaryLabel: 'Ubah JPG ke PDF',
        secondaryHref: '/tools/jpg-to-pdf',
    },
    {
        id: 'pdf',
        tabLabel: 'Olah & Gabung PDF',
        badge: '13 Alat PDF Lengkap',
        title: 'Gabung, kompres, tanda tangani, hingga OCR PDF tanpa takut bocor',
        description:
            'Semua berkas sensitif seperti KTP, ijazah, slip gaji, atau kontrak kerja diproses di perangkatmu sendiri. Tidak pernah mampir ke server cloud siapa pun.',
        highlights: [
            'Gabung, pisah, putar, dan atur ulang halaman secara visual',
            'Kompres ukuran PDF agar lolos batas unggah portal kerja/kampus',
            'Bubuhkan tanda tangan, tanda air, atau samarkan data sensitif',
        ],
        ctaLabel: 'Buka Gabungkan PDF',
        ctaHref: '/tools/merge-pdf',
        secondaryLabel: 'Kompres PDF',
        secondaryHref: '/tools/compress-pdf',
    },
    {
        id: 'image',
        tabLabel: 'Studio Gambar',
        badge: 'Cepat & Massal',
        title: 'Perkecil ukuran foto, ubah format, dan hapus latar belakang otomatis',
        description:
            'Rapikan banyak foto sekaligus menjadi WebP, JPG, atau PNG dengan pratinjau ukuran sebelum dan sesudah. Cocok untuk toko online, tugas, atau website.',
        highlights: [
            'Kompres banyak foto sekaligus lalu unduh sebagai ZIP',
            'Ubah ukuran dimensi dan format gambar tanpa mengurangi ketajaman',
            'Hapus latar belakang foto langsung di browser tanpa login',
        ],
        ctaLabel: 'Buka Kompres Gambar',
        ctaHref: '/tools/compress-image',
        secondaryLabel: 'Hapus Latar Belakang',
        secondaryHref: '/tools/remove-bg',
    },
    {
        id: 'social',
        tabLabel: 'Sosmed & Transkrip',
        badge: 'Tanpa Pengaturan Rumit',
        title: 'Tempel tautan TikTok, Instagram, atau YouTube — langsung siap unduh',
        description:
            'Unduh semua slide foto carousel Instagram sekaligus, simpan video tanpa watermark, atau ubah video menjadi teks transkrip ber-timestamp (.SRT / .TXT).',
        highlights: [
            'Ambil semua slide foto carousel Instagram & unduh sebagai ZIP',
            'Unduh video TikTok, Reels Instagram, dan YouTube dalam satu klik',
            'Ekstrak transkrip & subtitle siap sunting ke format SRT, VTT, TXT',
        ],
        ctaLabel: 'Unduh Carousel IG',
        ctaHref: '/tools/ig-image-downloader',
        secondaryLabel: 'Transkrip YouTube',
        secondaryHref: '/tools/youtube-transcript',
    },
    {
        id: 'utilities',
        tabLabel: 'Utilitas Harian',
        badge: 'Ringkas & Siap Pakai',
        title: 'Alat kerja cepat untuk QR Code, audio, JSON, dan pembanding teks',
        description:
            'Semua alat kecil yang sering dibutuhkan sehari-hari kini terkumpul rapi dalam satu tempat tanpa iklan pop-up yang mengganggu.',
        highlights: [
            'Buat QR Code (URL, Wi-Fi, teks) siap cetak dalam SVG & PNG',
            'Potong audio/video langsung di browser tanpa instal aplikasi',
            'Format JSON, pratinjau Markdown, dan bandingkan perbedaan dua teks',
        ],
        ctaLabel: 'Buat QR Code',
        ctaHref: '/tools/qr-generator',
        secondaryLabel: 'Bandingkan Teks',
        secondaryHref: '/tools/text-diff',
    },
];

export default function FeatureCarousel() {
    const [activeIndex, setActiveIndex] = useState(0);
    const [autoPlay, setAutoPlay] = useState(true);
    const [isHovered, setIsHovered] = useState(false);

    // Interactive mini-demo states per slide
    const [scanEnhanced, setScanEnhanced] = useState(true);
    const [pdfCompressed, setPdfCompressed] = useState(true);
    const [imageQuality, setImageQuality] = useState(80);
    const [selectedSocialSlide, setSelectedSocialSlide] = useState(0);
    const [utilTab, setUtilTab] = useState<'qr' | 'json' | 'diff'>('qr');

    const touchStartX = useRef<number | null>(null);

    const slide = SLIDES[activeIndex];

    const goPrev = () => {
        setAutoPlay(false);
        setActiveIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
    };
    const goNext = () => {
        setAutoPlay(false);
        setActiveIndex((prev) => (prev + 1) % SLIDES.length);
    };

    useEffect(() => {
        if (!autoPlay || isHovered) return;
        const timer = window.setInterval(() => {
            setActiveIndex((prev) => (prev + 1) % SLIDES.length);
        }, 6000);
        return () => window.clearInterval(timer);
    }, [autoPlay, isHovered]);

    const estimatedKb = Math.round(180 + (imageQuality / 100) * 420);

    return (
        <section
            id="fitur-unggulan"
            className="border-t py-20"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            <div className="mx-auto max-w-[1280px] px-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="max-w-[38rem]">
                        <p
                            className="font-mono text-[12px] uppercase tracking-[0.06em]"
                            style={{ color: 'var(--color-accent)' }}
                        >
                            Tur fitur interaktif
                        </p>
                        <h2
                            className="mt-2 text-[28px] font-medium leading-[1.15] md:text-[34px]"
                            style={{ color: 'var(--text-primary)' }}
                        >
                            Lihat apa saja yang bisa langsung kamu kerjakan
                        </h2>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setAutoPlay((prev) => !prev)}
                            aria-label={autoPlay ? 'Jeda putar otomatis' : 'Putar otomatis'}
                            className="inline-flex h-10 items-center gap-1.5 rounded-[8px] border px-3 text-[12px] font-medium transition-colors hover:bg-[var(--bg-raised)]"
                            style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: 'var(--bg-page)',
                                color: 'var(--text-secondary)',
                            }}
                        >
                            {autoPlay ? (
                                <Pause className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                            ) : (
                                <Play className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                            )}
                            <span className="hidden sm:inline">{autoPlay ? 'Otomatis' : 'Dijeda'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={goPrev}
                            aria-label="Fitur sebelumnya"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border transition-colors hover:bg-[var(--bg-raised)]"
                            style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: 'var(--bg-page)',
                                color: 'var(--text-primary)',
                            }}
                        >
                            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={goNext}
                            aria-label="Fitur berikutnya"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border transition-colors hover:bg-[var(--bg-raised)]"
                            style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: 'var(--bg-page)',
                                color: 'var(--text-primary)',
                            }}
                        >
                            <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                    </div>
                </div>

                {/* Category tabs */}
                <div
                    role="tablist"
                    aria-label="Kategori fitur ShrimpHub"
                    className="mt-6 flex gap-2 overflow-x-auto pb-2"
                >
                    {SLIDES.map((item, idx) => {
                        const active = idx === activeIndex;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => {
                                    setAutoPlay(false);
                                    setActiveIndex(idx);
                                }}
                                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-[8px] border px-3.5 text-[13px] font-medium transition-all duration-150"
                                style={{
                                    borderColor: active ? 'var(--color-accent)' : 'var(--border-hairline)',
                                    backgroundColor: active ? 'var(--color-accent)' : 'var(--bg-page)',
                                    color: active ? 'var(--color-accent-fg)' : 'var(--text-secondary)',
                                }}
                            >
                                <span className="font-mono text-[11px] opacity-75">0{idx + 1}</span>
                                <span>{item.tabLabel}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Interactive Carousel Card */}
                <div
                    key={slide.id}
                    onTouchStart={(e) => {
                        touchStartX.current = e.touches[0]?.clientX ?? null;
                    }}
                    onTouchEnd={(e) => {
                        if (touchStartX.current === null) return;
                        const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
                        if (delta < -48) goNext();
                        else if (delta > 48) goPrev();
                        touchStartX.current = null;
                    }}
                    className="shrimp-slide-enter mt-6 grid items-center gap-8 rounded-[16px] border p-6 md:p-10 lg:grid-cols-12"
                    style={{
                        backgroundColor: 'var(--bg-page)',
                        borderColor: 'var(--border-hairline)',
                        boxShadow: 'var(--shadow-sm)',
                    }}
                >
                    {/* Copy column */}
                    <div className="space-y-5 lg:col-span-6">
                        <span
                            className="inline-flex rounded-[4px] border px-2.5 py-1 font-mono text-[12px]"
                            style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: 'var(--bg-card)',
                                color: 'var(--text-secondary)',
                            }}
                        >
                            {slide.badge}
                        </span>

                        <h3
                            className="font-serif text-[30px] leading-[1.1] tracking-[-0.01em] md:text-[38px]"
                            style={{ color: 'var(--text-primary)' }}
                        >
                            {slide.title}
                        </h3>

                        <p className="text-[15px] leading-[24px]" style={{ color: 'var(--text-secondary)' }}>
                            {slide.description}
                        </p>

                        <ul className="space-y-2.5 pt-1">
                            {slide.highlights.map((point) => (
                                <li
                                    key={point}
                                    className="flex items-start gap-2.5 text-[14px] leading-[20px]"
                                    style={{ color: 'var(--text-primary)' }}
                                >
                                    <Check
                                        className="mt-0.5 h-4 w-4 shrink-0"
                                        style={{ color: 'var(--color-accent)' }}
                                        strokeWidth={1.75}
                                        aria-hidden="true"
                                    />
                                    <span>{point}</span>
                                </li>
                            ))}
                        </ul>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <Link
                                href={slide.ctaHref}
                                className="group inline-flex h-10 items-center gap-2 rounded-[8px] px-4 text-[14px] font-medium transition-opacity hover:opacity-90"
                                style={{
                                    backgroundColor: 'var(--color-accent)',
                                    color: 'var(--color-accent-fg)',
                                }}
                            >
                                <span>{slide.ctaLabel}</span>
                                <ArrowRight
                                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                />
                            </Link>
                            {slide.secondaryHref && slide.secondaryLabel && (
                                <Link
                                    href={slide.secondaryHref}
                                    className="inline-flex h-10 items-center rounded-[8px] border px-4 text-[14px] font-medium transition-colors hover:bg-[var(--bg-raised)]"
                                    style={{
                                        borderColor: 'var(--border-hairline)',
                                        backgroundColor: 'var(--bg-card)',
                                        color: 'var(--text-primary)',
                                    }}
                                >
                                    {slide.secondaryLabel}
                                </Link>
                            )}
                        </div>
                    </div>

                    {/* Interactive visual preview stage */}
                    <div className="lg:col-span-6">
                        <div
                            className="rounded-[12px] border p-5"
                            style={{
                                backgroundColor: 'var(--bg-card)',
                                borderColor: 'var(--border-hairline)',
                                boxShadow: 'var(--shadow-float)',
                            }}
                        >
                            {slide.id === 'scan' && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
                                            <Scan className="h-4 w-4" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                                            <span>Klik untuk bandingkan</span>
                                        </span>
                                        <div
                                            className="inline-flex rounded-[6px] border p-0.5 text-[12px]"
                                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => setScanEnhanced(false)}
                                                className="rounded-[4px] px-2.5 py-1 font-medium transition-colors"
                                                style={{
                                                    backgroundColor: !scanEnhanced ? 'var(--bg-card)' : 'transparent',
                                                    color: !scanEnhanced ? 'var(--text-primary)' : 'var(--text-muted)',
                                                }}
                                            >
                                                Foto miring
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setScanEnhanced(true)}
                                                className="rounded-[4px] px-2.5 py-1 font-medium transition-colors"
                                                style={{
                                                    backgroundColor: scanEnhanced ? 'var(--color-accent)' : 'transparent',
                                                    color: scanEnhanced ? 'var(--color-accent-fg)' : 'var(--text-muted)',
                                                }}
                                            >
                                                Magic Color
                                            </button>
                                        </div>
                                    </div>

                                    <div
                                        onClick={() => setScanEnhanced((prev) => !prev)}
                                        className="relative flex h-[240px] cursor-pointer items-center justify-center overflow-hidden rounded-[10px] border p-4 transition-colors duration-300"
                                        style={{
                                            borderColor: 'var(--border-hairline)',
                                            backgroundColor: scanEnhanced ? 'var(--bg-page)' : '#27272a',
                                        }}
                                    >
                                        <div
                                            className="relative w-[176px] overflow-hidden rounded-[6px] border p-4 transition-all duration-300"
                                            style={{
                                                backgroundColor: scanEnhanced ? '#ffffff' : '#e7e2d8',
                                                borderColor: scanEnhanced ? 'rgba(23,23,23,0.12)' : '#c2410c',
                                                transform: scanEnhanced
                                                    ? 'rotate(0deg) skewX(0deg) scale(1.03)'
                                                    : 'rotate(-5deg) skewX(-6deg) scale(0.96)',
                                                boxShadow: 'var(--shadow-sm)',
                                            }}
                                        >
                                            {scanEnhanced && (
                                                <span
                                                    aria-hidden="true"
                                                    className="shrimp-scan-beam pointer-events-none absolute right-0 left-0 h-[2px]"
                                                    style={{ backgroundColor: 'var(--color-accent)' }}
                                                />
                                            )}
                                            {!scanEnhanced && (
                                                <>
                                                    <span className="absolute -top-1.5 -left-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#c2410c]" />
                                                    <span className="absolute -top-1.5 -right-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#c2410c]" />
                                                    <span className="absolute -bottom-1.5 -right-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#c2410c]" />
                                                    <span className="absolute -bottom-1.5 -left-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#c2410c]" />
                                                </>
                                            )}
                                            <div className="h-2.5 w-20 rounded-[2px]" style={{ backgroundColor: scanEnhanced ? '#171717' : '#57534e' }} />
                                            <div className="mt-3 space-y-2">
                                                <div className="h-1.5 w-full rounded-[2px]" style={{ backgroundColor: scanEnhanced ? '#525252' : '#78716c' }} />
                                                <div className="h-1.5 w-11/12 rounded-[2px]" style={{ backgroundColor: scanEnhanced ? '#525252' : '#78716c' }} />
                                                <div className="h-1.5 w-4/5 rounded-[2px]" style={{ backgroundColor: scanEnhanced ? '#525252' : '#78716c' }} />
                                                <div className="h-1.5 w-full rounded-[2px]" style={{ backgroundColor: scanEnhanced ? '#525252' : '#78716c' }} />
                                                <div className="h-1.5 w-3/4 rounded-[2px]" style={{ backgroundColor: scanEnhanced ? '#525252' : '#78716c' }} />
                                            </div>
                                            <div className="mt-5 flex items-center justify-between">
                                                <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                                    {scanEnhanced ? 'A4 · Lurus' : '4 sudut aktif'}
                                                </span>
                                                <span className="h-4 w-8 rounded-[3px] border" style={{ borderColor: '#c2410c' }} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {slide.id === 'pdf' && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
                                            <FileText className="h-4 w-4" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                                            <span>Simulasi kompres &amp; gabung PDF</span>
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setPdfCompressed((prev) => !prev)}
                                            className="rounded-[6px] border px-2.5 py-1 font-mono text-[11px] transition-colors hover:bg-[var(--bg-raised)]"
                                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                        >
                                            {pdfCompressed ? 'Lihat sebelum' : 'Kompres sekarang'}
                                        </button>
                                    </div>

                                    <div className="space-y-2.5">
                                        {[
                                            { name: '01-CV-Lamaran.pdf', meta: '2 halaman · 2.1 MB' },
                                            { name: '02-Ijazah-Scan.pdf', meta: '1 halaman · 2.7 MB' },
                                        ].map((f) => (
                                            <div
                                                key={f.name}
                                                className="flex items-center justify-between rounded-[8px] border px-3 py-2.5 text-[13px]"
                                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                            >
                                                <span className="font-medium">{f.name}</span>
                                                <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                                    {f.meta}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    <div
                                        className="space-y-2.5 rounded-[10px] border p-3.5 transition-colors duration-200"
                                        style={{
                                            borderColor: pdfCompressed ? 'var(--color-accent)' : 'var(--border-hairline)',
                                            backgroundColor: 'var(--bg-page)',
                                        }}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <div className="text-[13px] font-medium">Berkas-Lamaran-Siap.pdf</div>
                                                <div
                                                    className="mt-0.5 font-mono text-[12px] tabular-nums"
                                                    style={{ color: pdfCompressed ? 'var(--color-positive)' : 'var(--text-muted)' }}
                                                >
                                                    {pdfCompressed ? '4.8 MB → 1.1 MB · Hemat 77%' : 'Total awal: 4.8 MB · 3 halaman'}
                                                </div>
                                            </div>
                                            <span
                                                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] px-3 text-[12px] font-medium"
                                                style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                                            >
                                                <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                                <span>Siap unduh</span>
                                            </span>
                                        </div>
                                        <div className="h-2 w-full overflow-hidden rounded-[4px]" style={{ backgroundColor: 'var(--bg-raised)' }}>
                                            <div
                                                className="h-full rounded-[4px] transition-all duration-300"
                                                style={{
                                                    width: pdfCompressed ? '23%' : '100%',
                                                    backgroundColor: pdfCompressed ? 'var(--color-positive)' : 'var(--text-muted)',
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {slide.id === 'image' && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
                                            <ImageIcon className="h-4 w-4" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                                            <span>Geser kualitas kompresi</span>
                                        </span>
                                        <span className="font-mono text-[12px] tabular-nums" style={{ color: 'var(--color-positive)' }}>
                                            2.4 MB → {estimatedKb} KB
                                        </span>
                                    </div>

                                    <div
                                        className="rounded-[10px] border p-4"
                                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                    >
                                        <label className="block">
                                            <div className="flex items-center justify-between text-[13px]">
                                                <span style={{ color: 'var(--text-secondary)' }}>Kualitas WebP</span>
                                                <span className="font-mono font-medium tabular-nums">{imageQuality}%</span>
                                            </div>
                                            <input
                                                type="range"
                                                min={40}
                                                max={95}
                                                value={imageQuality}
                                                onChange={(e) => setImageQuality(Number(e.target.value))}
                                                className="mt-2 w-full cursor-pointer accent-[#c2410c]"
                                            />
                                        </label>

                                        <div className="mt-3 h-2 w-full overflow-hidden rounded-[4px]" style={{ backgroundColor: 'var(--bg-raised)' }}>
                                            <div
                                                className="h-full rounded-[4px] transition-all duration-150"
                                                style={{
                                                    width: `${Math.round((estimatedKb / 2400) * 100)}%`,
                                                    backgroundColor: 'var(--color-accent)',
                                                }}
                                            />
                                        </div>

                                        <div className="mt-4 grid grid-cols-3 gap-2 text-center font-mono text-[12px]">
                                            {['WebP', 'JPG', 'PNG'].map((fmt) => (
                                                <div
                                                    key={fmt}
                                                    className="rounded-[6px] border py-1.5"
                                                    style={{
                                                        borderColor: fmt === 'WebP' ? 'var(--color-accent)' : 'var(--border-hairline)',
                                                        backgroundColor: 'var(--bg-card)',
                                                    }}
                                                >
                                                    {fmt}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {slide.id === 'social' && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
                                            <Film className="h-4 w-4" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                                            <span>Galeri carousel 4 foto</span>
                                        </span>
                                        <span className="rounded-[4px] border px-2 py-0.5 font-mono text-[11px]" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}>
                                            Unduh semua (.zip)
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-4 gap-2">
                                        {['Slide 1', 'Slide 2', 'Slide 3', 'Slide 4'].map((label, idx) => {
                                            const picked = idx === selectedSocialSlide;
                                            return (
                                                <button
                                                    key={label}
                                                    type="button"
                                                    onClick={() => setSelectedSocialSlide(idx)}
                                                    className="shrimp-card-hover flex flex-col gap-1.5 rounded-[8px] border p-1.5 text-left"
                                                    style={{
                                                        borderColor: picked ? 'var(--color-accent)' : 'var(--border-hairline)',
                                                        backgroundColor: 'var(--bg-page)',
                                                    }}
                                                >
                                                    <div
                                                        className="flex aspect-[4/5] items-end justify-end rounded-[4px] p-1"
                                                        style={{ backgroundColor: picked ? 'var(--bg-raised)' : 'var(--bg-card)' }}
                                                    >
                                                        <span className="font-mono text-[9px]" style={{ color: 'var(--text-muted)' }}>
                                                            JPG
                                                        </span>
                                                    </div>
                                                    <span
                                                        className="w-full text-center font-mono text-[10px]"
                                                        style={{ color: picked ? 'var(--color-accent)' : 'var(--text-secondary)' }}
                                                    >
                                                        {label}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <p className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                        Mendukung TikTok MP4/MP3 · Instagram Reels &amp; Carousel · YouTube Video &amp; Transkrip
                                    </p>
                                </div>
                            )}

                            {slide.id === 'utilities' && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
                                            <QrCode className="h-4 w-4" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                                            <span>Pratinjau utilitas</span>
                                        </span>
                                        <div
                                            className="inline-flex rounded-[6px] border p-0.5 text-[11px]"
                                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                        >
                                            {(
                                                [
                                                    { id: 'qr', label: 'QR Code' },
                                                    { id: 'json', label: 'JSON' },
                                                    { id: 'diff', label: 'Diff' },
                                                ] as const
                                            ).map((t) => (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => setUtilTab(t.id)}
                                                    className="rounded-[4px] px-2 py-1 font-medium transition-colors"
                                                    style={{
                                                        backgroundColor: utilTab === t.id ? 'var(--color-accent)' : 'transparent',
                                                        color: utilTab === t.id ? 'var(--color-accent-fg)' : 'var(--text-muted)',
                                                    }}
                                                >
                                                    {t.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {utilTab === 'qr' && (
                                        <div
                                            className="flex flex-col items-center justify-center rounded-[10px] border p-6"
                                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                        >
                                            <QrCode className="h-16 w-16" strokeWidth={1.5} aria-hidden="true" />
                                            <span className="mt-2 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                                Siap cetak · SVG &amp; PNG resolusi tinggi
                                            </span>
                                        </div>
                                    )}
                                    {utilTab === 'json' && (
                                        <pre
                                            className="rounded-[10px] border p-4 font-mono text-[12px] leading-[20px]"
                                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                        >{`{
  "produk": "ShrimpHub",
  "privasi": "100% lokal di perangkat",
  "gratis": true
}`}</pre>
                                    )}
                                    {utilTab === 'diff' && (
                                        <div
                                            className="space-y-1 rounded-[10px] border p-4 font-mono text-[12px]"
                                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                        >
                                            <div style={{ color: 'var(--color-negative)' }}>- File diunggah ke server cloud</div>
                                            <div style={{ color: 'var(--color-positive)' }}>+ File diproses langsung di browser</div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Dot indicator */}
                <div className="mt-5 flex items-center justify-center gap-2">
                    {SLIDES.map((item, idx) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                                setAutoPlay(false);
                                setActiveIndex(idx);
                            }}
                            aria-label={`Pilih slide ${item.tabLabel}`}
                            className="h-2 rounded-full transition-all duration-200"
                            style={{
                                width: idx === activeIndex ? '28px' : '8px',
                                backgroundColor: idx === activeIndex ? 'var(--color-accent)' : 'var(--border-hairline)',
                            }}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
}
