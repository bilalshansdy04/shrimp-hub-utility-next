'use client';

import { Download, FileUp, Settings2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ToolItem } from '../../data/tools';
import { downloadBlob, formatBytes } from '../../engines/download';
import { processImages, removeBackgroundClientSide } from '../../engines/image';
import { finishSmoothly } from '../../engines/progress';
import { ProcessProgressPanel, ProcessResultCard } from './ProcessFeedback';

interface ImageWorkspaceProps {
    tool: ToolItem;
}

export default function ImageWorkspace({ tool }: ImageWorkspaceProps) {
    const [files, setFiles] = useState<File[]>([]);
    const [format, setFormat] = useState<'image/webp' | 'image/jpeg' | 'image/png'>('image/webp');
    const [quality, setQuality] = useState(0.8);
    const [maxWidth, setMaxWidth] = useState<string>('');
    const [tolerance, setTolerance] = useState(32);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState<number | null>(0);
    const [stage, setStage] = useState('Menyiapkan gambar...');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [output, setOutput] = useState<{
        blob: Blob;
        filename: string;
        before: number;
        after: number;
        previewUrl: string;
    } | null>(null);

    const isRemoveBg = tool.slug === 'remove-bg';

    useEffect(() => {
        return () => {
            if (output?.previewUrl) URL.revokeObjectURL(output.previewUrl);
        };
    }, [output]);

    const clearResult = () => {
        setOutput(null);
        setErrorMsg(null);
    };

    const updateProgress = (pct: number | null, nextStage?: string) => {
        setProgress(pct);
        if (nextStage) setStage(nextStage);
    };

    const handleProcess = async () => {
        if (files.length === 0) return;
        const startedAt = Date.now();
        setBusy(true);
        setProgress(10);
        setStage('Menyiapkan gambar...');
        setErrorMsg(null);
        setOutput(null);

        try {
            if (isRemoveBg) {
                const res = await removeBackgroundClientSide(files[0], tolerance, updateProgress);
                const name = `${files[0].name.replace(/\.[^/.]+$/, '')}-nobg.png`;
                await finishSmoothly(startedAt, updateProgress);
                setOutput({
                    blob: res.blob,
                    filename: name,
                    before: files[0].size,
                    after: res.blob.size,
                    previewUrl: res.previewUrl,
                });
            } else {
                const parsedWidth = Number.parseInt(maxWidth, 10);
                const res = await processImages(
                    files,
                    {
                        format,
                        quality,
                        maxWidth: Number.isFinite(parsedWidth) && parsedWidth > 0 ? parsedWidth : undefined,
                    },
                    updateProgress,
                );
                await finishSmoothly(startedAt, updateProgress);
                setOutput({
                    blob: res.blob,
                    filename: res.filename,
                    before: res.totalBefore,
                    after: res.totalAfter,
                    previewUrl: res.previewUrl,
                });
            }
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses gambar.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="grid gap-6 lg:grid-cols-12">
            <section
                className="space-y-4 rounded-[16px] border p-6 lg:col-span-8"
                style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-hairline)',
                    boxShadow: 'var(--shadow-sm)',
                }}
            >
                <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                        e.preventDefault();
                        if (e.dataTransfer.files.length > 0) {
                            setFiles(isRemoveBg ? [e.dataTransfer.files[0]] : Array.from(e.dataTransfer.files));
                            clearResult();
                        }
                    }}
                    className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed p-6 text-center transition-colors hover:border-[var(--color-accent)]"
                    style={{
                        borderColor: 'var(--border-hairline)',
                        backgroundColor: 'var(--bg-page)',
                    }}
                >
                    <input
                        type="file"
                        accept="image/*"
                        multiple={!isRemoveBg}
                        className="sr-only"
                        onChange={(e) => {
                            if (e.target.files && e.target.files.length > 0) {
                                setFiles(isRemoveBg ? [e.target.files[0]] : Array.from(e.target.files));
                                clearResult();
                            }
                        }}
                    />
                    <FileUp className="mb-3 h-6 w-6" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                    <p className="text-[15px] font-medium">
                        {files.length > 0 ? `${files.length} gambar dipilih` : 'Pilih atau jatuhkan gambar di sini'}
                    </p>
                    <p className="mt-1 text-[13px]" style={{ color: 'var(--text-muted)' }}>
                        JPG, PNG, WebP, atau AVIF — diproses langsung di Canvas/WASM lokal
                    </p>
                </label>

                {files.length > 0 && (
                    <ul className="space-y-2">
                        {files.map((file, idx) => (
                            <li
                                key={`${file.name}-${idx}`}
                                className="flex items-center justify-between rounded-[8px] border px-3 py-2 text-[13px]"
                                style={{
                                    borderColor: 'var(--border-hairline)',
                                    backgroundColor: 'var(--bg-page)',
                                }}
                            >
                                <span className="truncate pr-3 font-medium">{file.name}</span>
                                <div className="flex shrink-0 items-center gap-2">
                                    <span className="font-mono text-[12px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                                        {formatBytes(file.size)}
                                    </span>
                                    <button
                                        type="button"
                                        aria-label="Hapus gambar"
                                        onClick={() => {
                                            setFiles((prev) => prev.filter((_, i) => i !== idx));
                                            clearResult();
                                        }}
                                        className="rounded-[4px] p-1 hover:bg-[var(--bg-raised)]"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}

                {busy && <ProcessProgressPanel progress={progress} stage={stage} />}

                {!busy && output && (
                    <ProcessResultCard
                        title={`Gambar siap diunduh · ${output.filename}`}
                        beforeBytes={output.before}
                        afterBytes={output.after}
                        actions={
                            <button
                                type="button"
                                onClick={() => downloadBlob(output.blob, output.filename)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-4 text-[13px] font-medium"
                                style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                            >
                                <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                <span>Unduh gambar</span>
                            </button>
                        }
                    >
                        <img
                            src={output.previewUrl}
                            alt="Pratinjau hasil"
                            className="max-h-[280px] rounded-[8px] border bg-white object-contain p-1"
                            style={{ borderColor: 'var(--border-hairline)' }}
                        />
                    </ProcessResultCard>
                )}

                {errorMsg && (
                    <p
                        className="rounded-[8px] border px-3 py-2 text-[13px]"
                        style={{ borderColor: 'var(--color-negative)', color: 'var(--color-negative)' }}
                    >
                        {errorMsg}
                    </p>
                )}
            </section>

            <aside
                className="flex flex-col justify-between rounded-[16px] border p-6 lg:col-span-4"
                style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-hairline)',
                    boxShadow: 'var(--shadow-sm)',
                }}
            >
                <div className="space-y-4">
                    <div className="flex items-center gap-2 text-[14px] font-medium">
                        <Settings2 className="h-4 w-4" style={{ color: 'var(--text-muted)' }} strokeWidth={1.5} aria-hidden="true" />
                        <span>Pengaturan gambar</span>
                    </div>

                    {isRemoveBg ? (
                        <label className="block space-y-1.5">
                            <span className="flex justify-between text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                                <span>Toleransi warna latar</span>
                                <span className="font-mono tabular-nums">{tolerance}</span>
                            </span>
                            <input
                                type="range"
                                min={10}
                                max={80}
                                value={tolerance}
                                onChange={(e) => {
                                    setTolerance(Number.parseInt(e.target.value, 10));
                                    clearResult();
                                }}
                                className="w-full accent-[var(--color-accent)]"
                            />
                        </label>
                    ) : (
                        <>
                            <label className="block space-y-1.5">
                                <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Format output</span>
                                <select
                                    value={format}
                                    onChange={(e) => {
                                        setFormat(e.target.value as typeof format);
                                        clearResult();
                                    }}
                                    className="h-9 w-full rounded-[8px] border px-3 text-[13px]"
                                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                >
                                    <option value="image/webp">WebP</option>
                                    <option value="image/jpeg">JPEG</option>
                                    <option value="image/png">PNG</option>
                                </select>
                            </label>

                            <label className="block space-y-1.5">
                                <span className="flex justify-between text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                                    <span>Kualitas</span>
                                    <span className="font-mono tabular-nums">{Math.round(quality * 100)}%</span>
                                </span>
                                <input
                                    type="range"
                                    min={0.3}
                                    max={1}
                                    step={0.05}
                                    value={quality}
                                    onChange={(e) => {
                                        setQuality(Number.parseFloat(e.target.value));
                                        clearResult();
                                    }}
                                    className="w-full accent-[var(--color-accent)]"
                                />
                            </label>

                            <label className="block space-y-1.5">
                                <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Lebar maksimal (px, opsional)</span>
                                <input
                                    type="number"
                                    value={maxWidth}
                                    onChange={(e) => {
                                        setMaxWidth(e.target.value);
                                        clearResult();
                                    }}
                                    placeholder="Asli"
                                    className="h-9 w-full rounded-[8px] border px-3 font-mono text-[13px]"
                                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                />
                            </label>
                        </>
                    )}
                </div>

                <div className="mt-8 space-y-2">
                    <button
                        type="button"
                        disabled={busy || files.length === 0}
                        onClick={() => void handleProcess()}
                        className="h-10 w-full rounded-[8px] text-[14px] font-medium transition-opacity disabled:opacity-40"
                        style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                    >
                        {busy ? 'Memproses...' : output ? 'Proses gambar ulang' : 'Proses gambar'}
                    </button>
                    <p className="text-center text-[12px]" style={{ color: 'var(--text-muted)' }}>
                        Tombol unduh akan muncul setelah pemrosesan selesai
                    </p>
                </div>
            </aside>
        </div>
    );
}
