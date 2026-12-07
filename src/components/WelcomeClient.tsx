'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, FileUp, HardDrive, Lock, WifiOff } from 'lucide-react';
import { useRef, useState } from 'react';
import CommandPalette from './CommandPalette';
import GroupedNavbar from './GroupedNavbar';
import { TOOL_GROUPS } from '../data/tools';

export default function WelcomeClient() {
    const router = useRouter();
    const searchDialogRef = useRef<HTMLDialogElement>(null);
    const [droppedFileName, setDroppedFileName] = useState<string | null>(null);
    const [droppedFileSize, setDroppedFileSize] = useState<string | null>(null);

    const openSearch = () => {
        searchDialogRef.current?.showModal();
    };

    const handleQuickDrop = (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const file = files[0];
        setDroppedFileName(file.name);
        setDroppedFileSize(`${(file.size / 1024).toFixed(1)} KB`);
    };

    return (
        <>
            <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
                <GroupedNavbar onOpenSearch={openSearch} />

                <main>
                    {/* Hero Section */}
                    <section className="mx-auto max-w-[1280px] px-6 pt-16 pb-20 md:pt-24 md:pb-28">
                        <div className="grid items-center gap-12 lg:grid-cols-12">
                            <div className="lg:col-span-7">
                                <p
                                    className="mb-4 inline-flex items-center gap-2 rounded-[4px] border px-2.5 py-1 font-mono text-[12px]"
                                    style={{
                                        borderColor: 'var(--border-hairline)',
                                        backgroundColor: 'var(--bg-card)',
                                        color: 'var(--text-secondary)',
                                    }}
                                >
                                    <span>Zero upload</span>
                                    <span aria-hidden="true">·</span>
                                    <span>Rust WASM &amp; Web Workers</span>
                                </p>

                                <h1
                                    className="font-serif text-[40px] leading-[1.04] tracking-[-0.02em] md:text-[64px]"
                                    style={{ color: 'var(--text-primary)' }}
                                >
                                    Olah dokumen dan media langsung di perangkatmu
                                </h1>

                                <p
                                    className="mt-6 max-w-[36rem] text-[18px] leading-[28px]"
                                    style={{ color: 'var(--text-secondary)' }}
                                >
                                    Gabung PDF, kompres gambar, hingga transkrip konten tanpa mengunggah satu byte pun
                                    ke server. Semua berjalan rapi di browser.
                                </p>

                                <div className="mt-8 flex flex-wrap items-center gap-3">
                                    <Link
                                        href="/tools/merge-pdf"
                                        className="inline-flex h-11 items-center gap-2 rounded-[8px] px-5 text-[14px] font-medium transition-colors"
                                        style={{
                                            backgroundColor: 'var(--color-accent)',
                                            color: 'var(--color-accent-fg)',
                                            boxShadow: 'var(--shadow-sm)',
                                        }}
                                    >
                                        <span>Buka alat PDF</span>
                                        <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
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
                                        Lihat semua grup
                                    </a>
                                </div>
                            </div>

                            {/* Interactive Quick-Dropzone Preview (One Bright Moment) */}
                            <div className="lg:col-span-5">
                                <label
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        handleQuickDrop(e.dataTransfer.files);
                                    }}
                                    className="block cursor-pointer rounded-[16px] border p-6 transition-colors hover:border-[var(--color-accent)]"
                                    style={{
                                        backgroundColor: 'var(--bg-card)',
                                        borderColor: 'var(--border-hairline)',
                                        boxShadow: 'var(--shadow-float)',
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

                                        {droppedFileName ? (
                                            <>
                                                <p className="text-[15px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                                    {droppedFileName}
                                                </p>
                                                <p className="mt-1 font-mono text-[12px]" style={{ color: 'var(--text-muted)' }}>
                                                    {droppedFileSize} · Siap diproses lokal
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        router.push('/tools/merge-pdf');
                                                    }}
                                                    className="mt-4 inline-flex h-8 items-center rounded-[8px] px-3 text-[13px] font-medium"
                                                    style={{
                                                        backgroundColor: 'var(--color-accent)',
                                                        color: 'var(--color-accent-fg)',
                                                    }}
                                                >
                                                    Lanjut ke workspace
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <p className="text-[15px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                                    Jatuhkan file PDF atau gambar di sini
                                                </p>
                                                <p className="mt-1 text-[13px]" style={{ color: 'var(--text-muted)' }}>
                                                    Tidak ada koneksi upload ke server — cek tab Network browser
                                                </p>
                                            </>
                                        )}
                                    </div>
                                </label>
                            </div>
                        </div>
                    </section>

                    {/* 5-Group Bento Directory */}
                    <section
                        id="grup-alat"
                        className="border-t py-20"
                        style={{ borderColor: 'var(--border-hairline)' }}
                    >
                        <div className="mx-auto max-w-[1280px] px-6">
                            <div className="mb-12 max-w-[36rem]">
                                <h2 className="text-[28px] font-medium leading-[1.15]" style={{ color: 'var(--text-primary)' }}>
                                    Lima grup alat dalam satu meja kerja
                                </h2>
                                <p className="mt-3 text-[15px] leading-[22px]" style={{ color: 'var(--text-secondary)' }}>
                                    Setiap grup dipisahkan di navigasi atas agar tetap ringkas saat berpindah tugas.
                                </p>
                            </div>

                            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                                {TOOL_GROUPS.map((group) => (
                                    <div
                                        key={group.id}
                                        className="flex flex-col justify-between rounded-[12px] border p-6"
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
                                                {group.tools.slice(0, 5).map((tool) => (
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

                    {/* Privacy Proof Strip */}
                    <section
                        className="border-t py-16"
                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                    >
                        <div className="mx-auto grid max-w-[1280px] gap-8 px-6 md:grid-cols-3">
                            <div className="flex items-start gap-3">
                                <Lock className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} strokeWidth={1.5} aria-hidden="true" />
                                <div>
                                    <h3 className="text-[15px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                        Tanpa upload server
                                    </h3>
                                    <p className="mt-1 text-[13px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                                        Dokumen pribadi seperti KTP, kontrak, atau PDF laporan diproses di memori perangkatmu sendiri.
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <WifiOff className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} strokeWidth={1.5} aria-hidden="true" />
                                <div>
                                    <h3 className="text-[15px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                        Siap bekerja offline
                                    </h3>
                                    <p className="mt-1 text-[13px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                                        Modul WebAssembly dimuat sekali saat dipakai dan disimpan lokal di browser.
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <HardDrive className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} strokeWidth={1.5} aria-hidden="true" />
                                <div>
                                    <h3 className="text-[15px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                        Tanpa akun dan batas file
                                    </h3>
                                    <p className="mt-1 text-[13px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                                        Buka alat yang dibutuhkan dan langsung proses tanpa login atau antrean server.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>
                </main>

                <footer
                    className="border-t py-8"
                    style={{ borderColor: 'var(--border-hairline)' }}
                >
                    <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 text-[13px]" style={{ color: 'var(--text-muted)' }}>
                        <span>ShrimpHub · Dibangun di atas Next.js App Router</span>
                        <span className="font-mono text-[12px]">Client-side utility hub</span>
                    </div>
                </footer>
            </div>

            <CommandPalette dialogRef={searchDialogRef} />
        </>
    );
}
