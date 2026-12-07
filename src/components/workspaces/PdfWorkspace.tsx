'use client';

import { ArrowDown, ArrowUp, Copy, Download, Eraser, FileUp, Settings2, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ToolItem } from '../../data/tools';
import { downloadBlob, formatBytes } from '../../engines/download';
import {
    compressPdf,
    getPdfPageCount,
    imagesToPdf,
    mergePdfs,
    ocrPdf,
    organizePdf,
    pdfBytesToBlob,
    pdfToImages,
    redactPdf,
    rotatePdf,
    signPdf,
    splitPdf,
    watermarkPdf,
} from '../../engines/pdf';
import { finishSmoothly } from '../../engines/progress';
import { ProcessProgressPanel, ProcessResultCard } from './ProcessFeedback';

interface PdfWorkspaceProps {
    tool: ToolItem;
}

interface PdfProcessedOutput {
    blob: Blob;
    filename: string;
    before: number;
    after: number;
    ocrText?: string;
}

export default function PdfWorkspace({ tool }: PdfWorkspaceProps) {
    const [files, setFiles] = useState<File[]>([]);
    const [pageCount, setPageCount] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState<number | null>(0);
    const [stage, setStage] = useState('Menyiapkan dokumen...');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [output, setOutput] = useState<PdfProcessedOutput | null>(null);
    const [copied, setCopied] = useState(false);

    // Tool-specific controls
    const [rangeSpec, setRangeSpec] = useState('1-2');
    const [pageOrderSpec, setPageOrderSpec] = useState('1, 2');
    const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
    const [compressQuality, setCompressQuality] = useState(0.65);
    const [marginPt, setMarginPt] = useState(24);
    const [imgFormat, setImgFormat] = useState<'jpeg' | 'png'>('jpeg');
    const [watermarkText, setWatermarkText] = useState('RAHASIA');
    const [watermarkOpacity, setWatermarkOpacity] = useState(0.25);
    const [targetPage, setTargetPage] = useState(1);
    const [redactRect, setRedactRect] = useState({ x: 0.1, y: 0.2, w: 0.4, h: 0.08 });
    const [ocrLang, setOcrLang] = useState<'ind' | 'eng'>('ind');

    const sigCanvasRef = useRef<HTMLCanvasElement>(null);
    const drawingRef = useRef(false);

    const isImageInput = tool.slug === 'jpg-to-pdf';
    const isMultiFile = tool.slug === 'merge-pdf' || tool.slug === 'jpg-to-pdf';

    const clearResult = () => {
        setOutput(null);
        setErrorMsg(null);
        setCopied(false);
    };

    const handleFileSelect = async (incoming: FileList | null) => {
        if (!incoming || incoming.length === 0) return;
        const list = Array.from(incoming);
        const nextFiles = isMultiFile ? [...files, ...list] : [list[0]];
        setFiles(nextFiles);
        clearResult();

        if (!isImageInput && nextFiles[0]) {
            try {
                const count = await getPdfPageCount(nextFiles[0]);
                setPageCount(count);
                setPageOrderSpec(Array.from({ length: count }, (_, i) => i + 1).join(', '));
                setRangeSpec(count > 1 ? `1-${Math.min(2, count)}` : '1');
            } catch {
                setPageCount(null);
            }
        }
    };

    const moveFile = (index: number, delta: -1 | 1) => {
        const target = index + delta;
        if (target < 0 || target >= files.length) return;
        const copy = [...files];
        const [item] = copy.splice(index, 1);
        copy.splice(target, 0, item);
        setFiles(copy);
        clearResult();
    };

    const removeFile = (index: number) => {
        setFiles((prev) => prev.filter((_, i) => i !== index));
        clearResult();
    };

    const clearSignature = () => {
        const canvas = sigCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        clearResult();
    };

    const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = sigCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const rect = canvas.getBoundingClientRect();
        drawingRef.current = true;
        clearResult();
        ctx.beginPath();
        ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#171717';
    };

    const continueDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!drawingRef.current) return;
        const canvas = sigCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const rect = canvas.getBoundingClientRect();
        ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
        ctx.stroke();
    };

    const endDraw = () => {
        drawingRef.current = false;
    };

    const updateProgress = (pct: number | null, nextStage?: string) => {
        setProgress(pct);
        if (nextStage) setStage(nextStage);
    };

    const handleProcess = async () => {
        if (files.length === 0) return;
        const startedAt = Date.now();
        setBusy(true);
        setProgress(8);
        setStage('Menyiapkan dokumen...');
        setErrorMsg(null);
        setOutput(null);
        setCopied(false);

        const totalBefore = files.reduce((sum, f) => sum + f.size, 0);
        const primaryBase = files[0].name.replace(/\.[^/.]+$/, '');

        try {
            let nextOutput: PdfProcessedOutput | null = null;

            if (tool.slug === 'merge-pdf') {
                const out = await mergePdfs(files, updateProgress);
                const blob = pdfBytesToBlob(out);
                nextOutput = { blob, filename: 'shrimphub-gabung.pdf', before: totalBefore, after: blob.size };
            } else if (tool.slug === 'split-pdf') {
                const { name, blob } = await splitPdf(files[0], rangeSpec, updateProgress);
                nextOutput = { blob, filename: name, before: totalBefore, after: blob.size };
            } else if (tool.slug === 'organize-pdf') {
                const indices = pageOrderSpec
                    .split(',')
                    .map((s) => Number.parseInt(s.trim(), 10) - 1)
                    .filter((n) => Number.isFinite(n));
                const out = await organizePdf(files[0], indices, updateProgress);
                const blob = pdfBytesToBlob(out);
                nextOutput = { blob, filename: `${primaryBase}-teratur.pdf`, before: totalBefore, after: blob.size };
            } else if (tool.slug === 'rotate-pdf') {
                const out = await rotatePdf(files[0], rotateAngle, updateProgress);
                const blob = pdfBytesToBlob(out);
                nextOutput = { blob, filename: `${primaryBase}-putar.pdf`, before: totalBefore, after: blob.size };
            } else if (tool.slug === 'compress-pdf') {
                const out = await compressPdf(files[0], compressQuality, 1.5, updateProgress);
                const blob = pdfBytesToBlob(out);
                nextOutput = { blob, filename: `${primaryBase}-kompres.pdf`, before: totalBefore, after: blob.size };
            } else if (tool.slug === 'jpg-to-pdf') {
                const out = await imagesToPdf(files, marginPt, updateProgress);
                const blob = pdfBytesToBlob(out);
                nextOutput = { blob, filename: 'shrimphub-gambar.pdf', before: totalBefore, after: blob.size };
            } else if (tool.slug === 'pdf-to-jpg') {
                const res = await pdfToImages(files[0], imgFormat, 2, updateProgress);
                nextOutput = { blob: res.blob, filename: res.filename, before: totalBefore, after: res.blob.size };
            } else if (tool.slug === 'watermark-pdf') {
                const out = await watermarkPdf(files[0], watermarkText, watermarkOpacity, 42, updateProgress);
                const blob = pdfBytesToBlob(out);
                nextOutput = { blob, filename: `${primaryBase}-watermark.pdf`, before: totalBefore, after: blob.size };
            } else if (tool.slug === 'sign-pdf') {
                const canvas = sigCanvasRef.current;
                if (!canvas) throw new Error('Kanvas tanda tangan belum siap.');
                const dataUrl = canvas.toDataURL('image/png');
                const out = await signPdf(files[0], dataUrl, targetPage, updateProgress);
                const blob = pdfBytesToBlob(out);
                nextOutput = { blob, filename: `${primaryBase}-ttd.pdf`, before: totalBefore, after: blob.size };
            } else if (tool.slug === 'redact-pdf') {
                const out = await redactPdf(files[0], targetPage, redactRect, updateProgress);
                const blob = pdfBytesToBlob(out);
                nextOutput = { blob, filename: `${primaryBase}-sensor.pdf`, before: totalBefore, after: blob.size };
            } else if (tool.slug === 'ocr-pdf') {
                const text = await ocrPdf(files[0], ocrLang, updateProgress);
                const txtBlob = new Blob([text], { type: 'text/plain;charset=utf-8' });
                nextOutput = {
                    blob: txtBlob,
                    filename: `${primaryBase}-ocr.txt`,
                    before: totalBefore,
                    after: txtBlob.size,
                    ocrText: text,
                };
            } else if (tool.slug === 'protect-pdf') {
                throw new Error(
                    'Enkripsi password PDF penuh membutuhkan modul qpdf.wasm tambahan yang akan ditambahkan pada pembaruan berikutnya.',
                );
            }

            if (nextOutput) {
                await finishSmoothly(startedAt, updateProgress);
                setOutput(nextOutput);
            }
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses PDF.');
        } finally {
            setBusy(false);
        }
    };

    const processLabel = isImageInput ? 'Proses ke PDF' : 'Proses dokumen';

    return (
        <div className="grid gap-6 lg:grid-cols-12">
            {/* Main Dropzone & Preview Area */}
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
                        void handleFileSelect(e.dataTransfer.files);
                    }}
                    className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed p-6 text-center transition-colors hover:border-[var(--color-accent)]"
                    style={{
                        borderColor: 'var(--border-hairline)',
                        backgroundColor: 'var(--bg-page)',
                    }}
                >
                    <input
                        type="file"
                        accept={isImageInput ? 'image/jpeg,image/png,image/webp' : 'application/pdf'}
                        multiple={isMultiFile}
                        className="sr-only"
                        onChange={(e) => void handleFileSelect(e.target.files)}
                    />
                    <FileUp className="mb-3 h-6 w-6" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                    <p className="text-[15px] font-medium">
                        {files.length > 0
                            ? `${files.length} file dipilih${pageCount !== null ? ` · ${pageCount} halaman` : ''}`
                            : isImageInput
                              ? 'Pilih atau jatuhkan gambar (JPG, PNG, WebP)'
                              : 'Pilih atau jatuhkan file PDF di sini'}
                    </p>
                    <p className="mt-1 text-[13px]" style={{ color: 'var(--text-muted)' }}>
                        Diproses langsung di memori browser tanpa upload server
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
                                    {isMultiFile && (
                                        <>
                                            <button
                                                type="button"
                                                aria-label="Naikkan urutan"
                                                onClick={() => moveFile(idx, -1)}
                                                className="rounded-[4px] p-1 hover:bg-[var(--bg-raised)]"
                                            >
                                                <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label="Turunkan urutan"
                                                onClick={() => moveFile(idx, 1)}
                                                className="rounded-[4px] p-1 hover:bg-[var(--bg-raised)]"
                                            >
                                                <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                                            </button>
                                        </>
                                    )}
                                    <button
                                        type="button"
                                        aria-label="Hapus file"
                                        onClick={() => removeFile(idx)}
                                        className="rounded-[4px] p-1 hover:bg-[var(--bg-raised)]"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}

                {tool.slug === 'sign-pdf' && (
                    <div className="space-y-2 pt-2">
                        <div className="flex items-center justify-between">
                            <span className="text-[13px] font-medium">Gambar tanda tangan di sini</span>
                            <button
                                type="button"
                                onClick={clearSignature}
                                className="inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[12px]"
                                style={{ borderColor: 'var(--border-hairline)' }}
                            >
                                <Eraser className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                <span>Bersihkan</span>
                            </button>
                        </div>
                        <canvas
                            ref={sigCanvasRef}
                            width={520}
                            height={150}
                            onPointerDown={startDraw}
                            onPointerMove={continueDraw}
                            onPointerUp={endDraw}
                            onPointerLeave={endDraw}
                            className="w-full touch-none rounded-[8px] border bg-white"
                            style={{ borderColor: 'var(--border-hairline)' }}
                        />
                    </div>
                )}

                {busy && <ProcessProgressPanel progress={progress} stage={stage} />}

                {!busy && output && (
                    <ProcessResultCard
                        title={`File siap diunduh · ${output.filename}`}
                        beforeBytes={output.before}
                        afterBytes={output.after}
                        actions={
                            <>
                                {output.ocrText !== undefined && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            void navigator.clipboard.writeText(output.ocrText ?? '');
                                            setCopied(true);
                                        }}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3 text-[13px] font-medium"
                                        style={{
                                            borderColor: 'var(--border-hairline)',
                                            backgroundColor: 'var(--bg-card)',
                                        }}
                                    >
                                        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                        <span>{copied ? 'Tersalin' : 'Salin teks'}</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => downloadBlob(output.blob, output.filename)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-4 text-[13px] font-medium"
                                    style={{
                                        backgroundColor: 'var(--color-accent)',
                                        color: 'var(--color-accent-fg)',
                                    }}
                                >
                                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                    <span>Unduh file</span>
                                </button>
                            </>
                        }
                    >
                        {output.ocrText !== undefined && (
                            <textarea
                                readOnly
                                value={output.ocrText}
                                rows={10}
                                className="w-full rounded-[8px] border p-3 font-mono text-[12px]"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                            />
                        )}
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

            {/* Control Panel */}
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
                        <span>Pengaturan {tool.name}</span>
                    </div>

                    {tool.slug === 'split-pdf' && (
                        <label className="block space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                                Rentang halaman (atau ketik &quot;all&quot; untuk ZIP per halaman)
                            </span>
                            <input
                                type="text"
                                value={rangeSpec}
                                onChange={(e) => {
                                    setRangeSpec(e.target.value);
                                    clearResult();
                                }}
                                placeholder="1-3, 5"
                                className="h-9 w-full rounded-[8px] border px-3 font-mono text-[13px]"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                            />
                        </label>
                    )}

                    {tool.slug === 'organize-pdf' && (
                        <label className="block space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                                Urutan halaman baru (pisahkan dengan koma)
                            </span>
                            <input
                                type="text"
                                value={pageOrderSpec}
                                onChange={(e) => {
                                    setPageOrderSpec(e.target.value);
                                    clearResult();
                                }}
                                placeholder="3, 1, 2"
                                className="h-9 w-full rounded-[8px] border px-3 font-mono text-[13px]"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                            />
                        </label>
                    )}

                    {tool.slug === 'rotate-pdf' && (
                        <div className="space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Sudut putar</span>
                            <div className="grid grid-cols-3 gap-2">
                                {([90, 180, 270] as const).map((deg) => (
                                    <button
                                        key={deg}
                                        type="button"
                                        onClick={() => {
                                            setRotateAngle(deg);
                                            clearResult();
                                        }}
                                        className="h-9 rounded-[8px] border font-mono text-[13px]"
                                        style={{
                                            borderColor: rotateAngle === deg ? 'var(--color-accent)' : 'var(--border-hairline)',
                                            backgroundColor: rotateAngle === deg ? 'var(--bg-raised)' : 'var(--bg-page)',
                                        }}
                                    >
                                        {deg}°
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {tool.slug === 'compress-pdf' && (
                        <label className="block space-y-1.5">
                            <span className="flex justify-between text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                                <span>Kualitas gambar</span>
                                <span className="font-mono tabular-nums">{Math.round(compressQuality * 100)}%</span>
                            </span>
                            <input
                                type="range"
                                min={0.3}
                                max={0.9}
                                step={0.05}
                                value={compressQuality}
                                onChange={(e) => {
                                    setCompressQuality(Number.parseFloat(e.target.value));
                                    clearResult();
                                }}
                                className="w-full accent-[var(--color-accent)]"
                            />
                        </label>
                    )}

                    {tool.slug === 'jpg-to-pdf' && (
                        <label className="block space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Margin halaman (pt)</span>
                            <input
                                type="number"
                                min={0}
                                max={72}
                                value={marginPt}
                                onChange={(e) => {
                                    setMarginPt(Number.parseInt(e.target.value, 10) || 0);
                                    clearResult();
                                }}
                                className="h-9 w-full rounded-[8px] border px-3 font-mono text-[13px]"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                            />
                        </label>
                    )}

                    {tool.slug === 'pdf-to-jpg' && (
                        <div className="space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Format output</span>
                            <div className="grid grid-cols-2 gap-2">
                                {(['jpeg', 'png'] as const).map((fmt) => (
                                    <button
                                        key={fmt}
                                        type="button"
                                        onClick={() => {
                                            setImgFormat(fmt);
                                            clearResult();
                                        }}
                                        className="h-9 rounded-[8px] border font-mono text-[13px] uppercase"
                                        style={{
                                            borderColor: imgFormat === fmt ? 'var(--color-accent)' : 'var(--border-hairline)',
                                            backgroundColor: imgFormat === fmt ? 'var(--bg-raised)' : 'var(--bg-page)',
                                        }}
                                    >
                                        {fmt}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {tool.slug === 'watermark-pdf' && (
                        <div className="space-y-3">
                            <label className="block space-y-1">
                                <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Teks tanda air</span>
                                <input
                                    type="text"
                                    value={watermarkText}
                                    onChange={(e) => {
                                        setWatermarkText(e.target.value);
                                        clearResult();
                                    }}
                                    className="h-9 w-full rounded-[8px] border px-3 text-[13px]"
                                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                />
                            </label>
                            <label className="block space-y-1">
                                <span className="flex justify-between text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                                    <span>Transparansi</span>
                                    <span className="font-mono tabular-nums">{Math.round(watermarkOpacity * 100)}%</span>
                                </span>
                                <input
                                    type="range"
                                    min={0.1}
                                    max={0.8}
                                    step={0.05}
                                    value={watermarkOpacity}
                                    onChange={(e) => {
                                        setWatermarkOpacity(Number.parseFloat(e.target.value));
                                        clearResult();
                                    }}
                                    className="w-full accent-[var(--color-accent)]"
                                />
                            </label>
                        </div>
                    )}

                    {(tool.slug === 'sign-pdf' || tool.slug === 'redact-pdf') && (
                        <label className="block space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Halaman target</span>
                            <input
                                type="number"
                                min={1}
                                max={pageCount ?? 999}
                                value={targetPage}
                                onChange={(e) => {
                                    setTargetPage(Number.parseInt(e.target.value, 10) || 1);
                                    clearResult();
                                }}
                                className="h-9 w-full rounded-[8px] border px-3 font-mono text-[13px]"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                            />
                        </label>
                    )}

                    {tool.slug === 'redact-pdf' && (
                        <div className="grid grid-cols-2 gap-2">
                            {(['x', 'y', 'w', 'h'] as const).map((axis) => (
                                <label key={axis} className="block space-y-1">
                                    <span className="font-mono text-[11px] uppercase" style={{ color: 'var(--text-muted)' }}>
                                        {axis} (0–1)
                                    </span>
                                    <input
                                        type="number"
                                        min={0}
                                        max={1}
                                        step={0.05}
                                        value={redactRect[axis]}
                                        onChange={(e) => {
                                            setRedactRect((prev) => ({
                                                ...prev,
                                                [axis]: Number.parseFloat(e.target.value) || 0,
                                            }));
                                            clearResult();
                                        }}
                                        className="h-8 w-full rounded-[6px] border px-2 font-mono text-[12px]"
                                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                    />
                                </label>
                            ))}
                        </div>
                    )}

                    {tool.slug === 'ocr-pdf' && (
                        <label className="block space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Bahasa dokumen</span>
                            <select
                                value={ocrLang}
                                onChange={(e) => {
                                    setOcrLang(e.target.value as 'ind' | 'eng');
                                    clearResult();
                                }}
                                className="h-9 w-full rounded-[8px] border px-3 text-[13px]"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                            >
                                <option value="ind">Bahasa Indonesia (ind)</option>
                                <option value="eng">Bahasa Inggris (eng)</option>
                            </select>
                        </label>
                    )}

                    {tool.slug === 'merge-pdf' && (
                        <p className="text-[13px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                            Atur urutan file di sebelah kiri, lalu klik tombol proses untuk menggabungkan dokumen.
                        </p>
                    )}
                </div>

                <div className="mt-8 space-y-2">
                    <button
                        type="button"
                        disabled={busy || files.length === 0}
                        onClick={() => void handleProcess()}
                        className="h-10 w-full rounded-[8px] text-[14px] font-medium transition-opacity disabled:opacity-40"
                        style={{
                            backgroundColor: 'var(--color-accent)',
                            color: 'var(--color-accent-fg)',
                        }}
                    >
                        {busy ? 'Memproses...' : output ? `${processLabel} ulang` : processLabel}
                    </button>
                    <p className="text-center text-[12px]" style={{ color: 'var(--text-muted)' }}>
                        Tombol unduh akan muncul setelah pemrosesan selesai
                    </p>
                </div>
            </aside>
        </div>
    );
}
