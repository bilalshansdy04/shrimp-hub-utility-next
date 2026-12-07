'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, FileUp, HardDrive, ShieldCheck, Zap } from 'lucide-react';
import { useRef, useState } from 'react';
import CommandPalette from './CommandPalette';
import FeatureCarousel from './FeatureCarousel';
import GroupedNavbar from './GroupedNavbar';
import { TOOL_GROUPS } from '../data/tools';

interface DroppedFileInfo {
    name: string;
    sizeLabel: string;
    kind: 'pdf' | 'image' | 'other';
}

export default function WelcomeClient() {
    const router = useRouter();
    const searchDialogRef = useRef<HTMLDialogElement>(null);
    const [droppedFile, setDroppedFile] = useState<DroppedFileInfo | null>(null);
    const [isDragging, setIsDragging] = useState(false);

    const openSearch = () => {
        searchDialogRef.current?.showModal();
    };

    const handleQuickDrop = (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const file = files[0];
        const lower = file.name.toLowerCase();
        const kind: DroppedFileInfo['kind'] =
            file.type === 'application/pdf' || lower.endsWith('.pdf')
                ? 'pdf'
                : file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic)$/i.test(lower)
                  ? 'image'
                  : 'other';

        const sizeLabel =
            file.size >= 1024 * 1024
                ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
                : `${(file.size / 1024).toFixed(1)} KB`;

        setDroppedFile({ name: file.name, sizeLabel, kind });
    };

    const quickSuggestions =
        droppedFile?.kind === 'image'
            ? [
                  { label: 'Scan Dokumen', href: '/tools/scan-dokumen', primary: true },
                  { label: 'Kompres Gambar', href: '/tools/compress-image', primary: false },
                  { label: 'JPG ke PDF', href: '/tools/jpg-to-pdf', primary: false },
              ]
            : droppedFile?.kind === 'pdf'
              ? [
                    { label: 'Gabungkan PDF', href: '/tools/merge-pdf', primary: true },
                    { label: 'Kompres PDF', href: '/tools/compress-pdf', primary: false },
                    { label: 'PDF ke JPG', href: '/tools/pdf-to-jpg', primary: false },
                ]
              : [
                    { label: 'Scan Dokumen', href: '/tools/scan-dokumen', primary: true },
                    { label: 'Buka Alat PDF', href: '/tools/merge-pdf', primary: false },
                ];

    return (
        <>
            <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
                <GroupedNavbar onOpenSearch={openSearch} />

                <main>
                    {/* Hero Section */}
                    <section className="shrimp-fade-up mx-auto max-w-[1280px] px-6 pt-14 pb-16 md:pt-20 md:pb-24">
                        <div className="grid items-center gap-12 lg:grid-cols-12">
                            <div className="lg:col-span-7">
                                <p
                                    className="mb-4 inline-flex items-center gap-2 rounded-[4px] border px-3 py-1 text-[12px] font-medium"
                                    style={{
                                        borderColor: 'var(--border-hairline)',
                                        backgroundColor: 'var(--bg-card)',
                                        color: 'var(--text-secondary)',
                                    }}
                                >
                                    <ShieldCheck
                                        className="h-3.5 w-3.5 shrink-0"
                                        style={{ color: 'var(--color-positive)' }}
                                        strokeWidth={1.75}
                                        aria-hidden="true"
                                    />
                                    <span>Aman di HP &amp; Laptop · File tidak pernah dikirim ke internet</span>
                                </p>

                                <h1
                                    className="font-serif text-[40px] leading-[1.04] tracking-[-0.02em] md:text-[62px]"
                                    style={{ color: 'var(--text-primary)' }}
                                >
                                    Edit PDF, scan dokumen, dan rapikan foto langsung di perangkatmu.
                                </h1>

                                <p
                                    className="mt-6 max-w-[38rem] text-[17px] leading-[28px]"
                                    style={{ color: 'var(--text-secondary)' }}
                                >
                                    File pribadimu tidak pernah dikirim ke server atau cloud mana pun. Semua dikerjakan
                                    langsung di browser — cepat, gratis, dan aman untuk KTP, kontrak, atau tugas.
                                </p>

                                <div className="mt-8 flex flex-wrap items-center gap-3">
                                    <Link
                                        href="/tools/scan-dokumen"
                                        className="group inline-flex h-11 items-center gap-2 rounded-[8px] px-5 text-[14px] font-medium transition-opacity hover:opacity-90"
                                        style={{
                                            backgroundColor: 'var(--color-accent)',
                                            color: 'var(--color-accent-fg)',
                                            boxShadow: 'var(--shadow-sm)',
                                        }}
                                    >
                                        <span>Mulai Scan Dokumen</span>
                                        <ArrowRight
                                            className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                                            strokeWidth={1.5}
                                            aria-hidden="true"
                                        />
                                    </Link>

                                    <a
                                        href="#grup-alat"
                                        className="inline-flex h-11 items-center rounded-[8px] border px-5 text-[14px] font-medium transition-colors hover:bg-[var(--bg-raised)]"
                                        style={{
                                            borderColor: 'var(--border-hairline)',
                                            backgroundColor: 'var(--bg-card)',
                                            color: 'var(--text-primary)',
                                        }}
                                    >
                                        Jelajahi Semua Alat
                                    </a>
                                </div>
                            </div>

                            {/* Smart Interactive Quick-Dropzone */}
                            <div className="lg:col-span-5">
                                <label
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setIsDragging(true);
                                    }}
                                    onDragLeave={() => setIsDragging(false)}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        setIsDragging(false);
                                        handleQuickDrop(e.dataTransfer.files);
                                    }}
                                    className="shrimp-card-hover block cursor-pointer rounded-[16px] border p-6 transition-all"
                                    style={{
                                        backgroundColor: 'var(--bg-card)',
                                        borderColor: isDragging ? 'var(--color-accent)' : 'var(--border-hairline)',
                                        boxShadow: 'var(--shadow-float)',
                                        transform: isDragging ? 'scale(1.015)' : undefined,
                                    }}
                                >
                                    <input
                                        type="file"
                                        className="sr-only"
                                        onChange={(e) => handleQuickDrop(e.target.files)}
                                    />
                                    <div
                                        className="flex flex-col items-center justify-center rounded-[12px] border border-dashed px-6 py-12 text-center"
                                        style={{
                                            borderColor: 'var(--border-hairline)',
                                            backgroundColor: 'var(--bg-page)',
                                        }}
                                    >
                                        <div
                                            className="mb-4 flex h-10 w-10 items-center justify-center rounded-[8px] border"
                                            style={{
                                                borderColor: 'var(--border-hairline)',
                                                backgroundColor: 'var(--bg-card)',
                                                color: 'var(--color-accent)',
                                            }}
                                        >
                                            <FileUp className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                                        </div>

                                        {droppedFile ? (
                                            <>
                                                <p className="max-w-full truncate text-[15px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                                    {droppedFile.name}
                                                </p>
                                                <p className="mt-1 font-mono text-[12px]" style={{ color: 'var(--text-muted)' }}>
                                                    {droppedFile.sizeLabel} · Tetap aman di perangkatmu
                                                </p>
                                                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                                                    {quickSuggestions.map((s) => (
                                                        <button
                                                            key={s.href}
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.preventDefault();
                                                                router.push(s.href);
                                                            }}
                                                            className="inline-flex h-8 items-center rounded-[8px] border px-3 text-[12px] font-medium"
                                                            style={
                                                                s.primary
                                                                    ? {
                                                                          backgroundColor: 'var(--color-accent)',
                                                                          color: 'var(--color-accent-fg)',
                                                                          borderColor: 'transparent',
                                                                      }
                                                                    : {
                                                                          backgroundColor: 'var(--bg-card)',
                                                                          color: 'var(--text-primary)',
                                                                          borderColor: 'var(--border-hairline)',
                                                                      }
                                                            }
                                                        >
                                                            {s.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <p className="text-[15px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                                    Jatuhkan file PDF atau foto di sini
                                                </p>
                                                <p className="mt-1.5 text-[13px] leading-[19px]" style={{ color: 'var(--text-muted)' }}>
                                                    File hanya dibuka di perangkatmu — tidak dikirim ke mana-mana
                                                </p>
                                            </>
                                        )}
                                    </div>
                                </label>
                            </div>
                        </div>
                    </section>

                    {/* 3 Simple Privacy Guarantee Cards (Everyday Language) */}
                    <section
                        className="border-t py-14"
                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                    >
                        <div className="mx-auto grid max-w-[1280px] gap-6 px-6 md:grid-cols-3">
                            <div
                                className="shrimp-card-hover rounded-[12px] border p-5"
                                style={{
                                    borderColor: 'var(--border-hairline)',
                                    backgroundColor: 'var(--bg-card)',
                                    boxShadow: 'var(--shadow-sm)',
                                }}
                            >
                                <div className="flex items-center gap-2.5">
                                    <ShieldCheck
                                        className="h-4 w-4 shrink-0"
                                        style={{ color: 'var(--color-accent)' }}
                                        strokeWidth={1.5}
                                        aria-hidden="true"
                                    />
                                    <h2 className="text-[15px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                        Tidak pernah keluar dari HP / Laptop
                                    </h2>
                                </div>
                                <p className="mt-2 text-[13px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                                    File Anda tidak diunggah ke server mana pun. Ibarat mengedit di meja kerja sendiri,
                                    bukan menitipkan dokumen ke orang lain.
                                </p>
                            </div>

                            <div
                                className="shrimp-card-hover rounded-[12px] border p-5"
                                style={{
                                    borderColor: 'var(--border-hairline)',
                                    backgroundColor: 'var(--bg-card)',
                                    boxShadow: 'var(--shadow-sm)',
                                }}
                            >
                                <div className="flex items-center gap-2.5">
                                    <Zap
                                        className="h-4 w-4 shrink-0"
                                        style={{ color: 'var(--color-accent)' }}
                                        strokeWidth={1.5}
                                        aria-hidden="true"
                                    />
                                    <h2 className="text-[15px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                        Cepat &amp; hemat kuota
                                    </h2>
                                </div>
                                <p className="mt-2 text-[13px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                                    File PDF, foto, dan hasil scan tidak perlu diunggah ke server — prosesnya instan dan
                                    tidak memakan kuota unggah (kecuali fitur ambil tautan sosmed).
                                </p>
                            </div>

                            <div
                                className="shrimp-card-hover rounded-[12px] border p-5"
                                style={{
                                    borderColor: 'var(--border-hairline)',
                                    backgroundColor: 'var(--bg-card)',
                                    boxShadow: 'var(--shadow-sm)',
                                }}
                            >
                                <div className="flex items-center gap-2.5">
                                    <HardDrive
                                        className="h-4 w-4 shrink-0"
                                        style={{ color: 'var(--color-accent)' }}
                                        strokeWidth={1.5}
                                        aria-hidden="true"
                                    />
                                    <h2 className="text-[15px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                        Tanpa daftar &amp; tanpa batas
                                    </h2>
                                </div>
                                <p className="mt-2 text-[13px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                                    Tidak perlu buat akun, tidak ada watermark, dan tidak ada batas jumlah file per
                                    hari. Langsung pakai dan unduh hasilnya.
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Interactive Feature Carousel */}
                    <FeatureCarousel />

                    {/* 5-Group Bento Directory */}
                    <section
                        id="grup-alat"
                        className="border-t py-20"
                        style={{ borderColor: 'var(--border-hairline)' }}
                    >
                        <div className="mx-auto max-w-[1280px] px-6">
                            <div className="mb-12 max-w-[38rem]">
                                <h2 className="text-[28px] font-medium leading-[1.15]" style={{ color: 'var(--text-primary)' }}>
                                    Semua alat rapi dalam 5 kategori
                                </h2>
                                <p className="mt-3 text-[15px] leading-[22px]" style={{ color: 'var(--text-secondary)' }}>
                                    Pilih langsung alat yang kamu butuhkan — dari scan kertas, rapikan PDF, hingga unduh
                                    konten media sosial.
                                </p>
                            </div>

                            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                                {TOOL_GROUPS.map((group) => (
                                    <div
                                        key={group.id}
                                        className="shrimp-card-hover flex flex-col justify-between rounded-[12px] border p-6"
                                        style={{
                                            backgroundColor: 'var(--bg-card)',
                                            borderColor: 'var(--border-hairline)',
                                            boxShadow: 'var(--shadow-sm)',
                                        }}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between">
                                                <h3 className="text-[18px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                                    {group.headline}
                                                </h3>
                                                <span
                                                    className="rounded-[4px] px-2 py-0.5 font-mono text-[11px]"
                                                    style={{
                                                        backgroundColor: 'var(--bg-raised)',
                                                        color: 'var(--text-muted)',
                                                    }}
                                                >
                                                    {group.tools.length} alat
                                                </span>
                                            </div>
                                            <p className="mt-2 text-[14px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                                                {group.description}
                                            </p>

                                            <ul className="mt-5 grid gap-1.5">
                                                {group.tools.slice(0, 6).map((tool) => (
                                                    <li key={tool.slug}>
                                                        <Link
                                                            href={`/tools/${tool.slug}`}
                                                            className="flex items-center justify-between rounded-[8px] px-2.5 py-1.5 text-[14px] transition-colors hover:bg-[var(--bg-raised)]"
                                                            style={{ color: 'var(--text-primary)' }}
                                                        >
                                                            <span>{tool.name}</span>
                                                            <ArrowRight
                                                                className="h-3.5 w-3.5"
                                                                style={{ color: 'var(--text-muted)' }}
                                                                strokeWidth={1.5}
                                                                aria-hidden="true"
                                                            />
                                                        </Link>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>

                                        <div
                                            className="mt-5 border-t pt-4"
                                            style={{ borderColor: 'var(--border-hairline)' }}
                                        >
                                            <Link
                                                href={`/tools/${group.tools[0].slug}`}
                                                className="text-[13px] font-medium"
                                                style={{ color: 'var(--color-accent)' }}
                                            >
                                                Buka grup {group.label}
                                            </Link>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                </main>

                <footer
                    className="border-t py-8"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                >
                    <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 text-[13px]" style={{ color: 'var(--text-muted)' }}>
                        <span>ShrimpHub · Aman di perangkatmu, tanpa kirim file ke server</span>
                        <div className="flex items-center gap-4">
                            <Link href="/feedback" className="font-medium hover:underline" style={{ color: 'var(--color-accent)' }}>
                                Kirim Feedback
                            </Link>
                            <span className="font-mono text-[12px]">Gratis &amp; tanpa batas</span>
                        </div>
                    </div>
                </footer>
            </div>

            <CommandPalette dialogRef={searchDialogRef} />
        </>
    );
}
