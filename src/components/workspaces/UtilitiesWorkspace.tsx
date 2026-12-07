'use client';

import type { Change } from 'diff';
import { Copy, Download, FileUp, Settings2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ToolItem } from '../../data/tools';
import { downloadBlob } from '../../engines/download';
import { finishSmoothly, yieldToBrowser } from '../../engines/progress';
import {
    computeLineDiff,
    formatJsonText,
    generateQrAssets,
    renderSafeMarkdown,
    trimAudioToWav,
} from '../../engines/utilities';
import { ProcessProgressPanel, ProcessResultCard } from './ProcessFeedback';

interface UtilitiesWorkspaceProps {
    tool: ToolItem;
}

export default function UtilitiesWorkspace({ tool }: UtilitiesWorkspaceProps) {
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState<number | null>(0);
    const [stage, setStage] = useState('Memproses...');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    // Trim media state
    const [mediaFile, setMediaFile] = useState<File | null>(null);
    const [mediaUrl, setMediaUrl] = useState<string | null>(null);
    const [startSec, setStartSec] = useState(0);
    const [endSec, setEndSec] = useState(10);
    const [trimmedAudio, setTrimmedAudio] = useState<{
        blob: Blob;
        filename: string;
        previewUrl: string;
        before: number;
    } | null>(null);

    // QR state
    const [qrText, setQrText] = useState('https://shrimphub.local');
    const [qrSize, setQrSize] = useState(256);
    const [qrOutput, setQrOutput] = useState<{ svg: string; pngDataUrl: string; svgBlob: Blob } | null>(null);

    // JSON & Markdown state
    const [editorTab, setEditorTab] = useState<'json' | 'markdown'>('json');
    const [jsonMinify, setJsonMinify] = useState(false);
    const [jsonInput, setJsonInput] = useState('{\n  "nama": "ShrimpHub",\n  "mode": "client-side"\n}');
    const [markdownInput, setMarkdownInput] = useState('# ShrimpHub\n\nOlah dokumen dan media langsung di perangkatmu.');
    const [docOutput, setDocOutput] = useState<{
        mode: 'json' | 'markdown';
        content: string;
        blob: Blob;
        filename: string;
    } | null>(null);

    // Text diff state
    const [leftText, setLeftText] = useState('Baris satu\nBaris dua\nBaris tiga');
    const [rightText, setRightText] = useState('Baris satu\nBaris dua diubah\nBaris tiga\nBaris empat');
    const [diffOutput, setDiffOutput] = useState<{
        changes: Change[];
        addedLines: number;
        removedLines: number;
        patchText: string;
        blob: Blob;
    } | null>(null);

    useEffect(() => {
        return () => {
            if (mediaUrl) URL.revokeObjectURL(mediaUrl);
        };
    }, [mediaUrl]);

    useEffect(() => {
        return () => {
            if (trimmedAudio?.previewUrl) URL.revokeObjectURL(trimmedAudio.previewUrl);
        };
    }, [trimmedAudio]);

    const updateProgress = (pct: number | null, nextStage?: string) => {
        setProgress(pct);
        if (nextStage) setStage(nextStage);
    };

    if (tool.slug === 'trim-media') {
        const handleSelectMedia = (file: File | null) => {
            if (!file) return;
            if (mediaUrl) URL.revokeObjectURL(mediaUrl);
            setMediaFile(file);
            setMediaUrl(URL.createObjectURL(file));
            setTrimmedAudio(null);
            setErrorMsg(null);
        };

        const handleProcessMedia = async () => {
            if (!mediaFile) return;
            const startedAt = Date.now();
            setBusy(true);
            setProgress(15);
            setStage('Mendekode audio di browser...');
            setErrorMsg(null);
            setTrimmedAudio(null);

            try {
                await yieldToBrowser();
                updateProgress(55, `Memotong rentang ${startSec}d – ${endSec}d...`);
                const wavBlob = await trimAudioToWav(mediaFile, startSec, endSec);
                const base = mediaFile.name.replace(/\.[^/.]+$/, '');
                await finishSmoothly(startedAt, updateProgress);
                setTrimmedAudio({
                    blob: wavBlob,
                    filename: `${base}-potong.wav`,
                    previewUrl: URL.createObjectURL(wavBlob),
                    before: mediaFile.size,
                });
            } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'Gagal memotong audio.');
            } finally {
                setBusy(false);
            }
        };

        return (
            <div className="grid gap-6 lg:grid-cols-12">
                <section
                    className="space-y-4 rounded-[16px] border p-6 lg:col-span-8"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-hairline)', boxShadow: 'var(--shadow-sm)' }}
                >
                    <label
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                            e.preventDefault();
                            handleSelectMedia(e.dataTransfer.files?.[0] ?? null);
                        }}
                        className="flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed p-6 text-center hover:border-[var(--color-accent)]"
                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                    >
                        <input
                            type="file"
                            accept="audio/*,video/*"
                            className="sr-only"
                            onChange={(e) => handleSelectMedia(e.target.files?.[0] ?? null)}
                        />
                        <FileUp className="mb-3 h-6 w-6" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                        <p className="text-[15px] font-medium">
                            {mediaFile ? mediaFile.name : 'Pilih file audio atau video (MP3, WAV, MP4)'}
                        </p>
                        <p className="mt-1 text-[13px]" style={{ color: 'var(--text-muted)' }}>
                            Ekstrak dan potong audio ke WAV 16-bit langsung via Web Audio API
                        </p>
                    </label>

                    {mediaUrl && (
                        <div className="space-y-1.5">
                            <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>Pratinjau sumber</span>
                            <audio controls src={mediaUrl} className="w-full" />
                        </div>
                    )}

                    {busy && <ProcessProgressPanel progress={progress} stage={stage} />}

                    {!busy && trimmedAudio && (
                        <ProcessResultCard
                            title={`Audio siap diunduh · ${trimmedAudio.filename}`}
                            beforeBytes={trimmedAudio.before}
                            afterBytes={trimmedAudio.blob.size}
                            actions={
                                <button
                                    type="button"
                                    onClick={() => downloadBlob(trimmedAudio.blob, trimmedAudio.filename)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-4 text-[13px] font-medium"
                                    style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                                >
                                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                    <span>Unduh WAV</span>
                                </button>
                            }
                        >
                            <audio controls src={trimmedAudio.previewUrl} className="w-full" />
                        </ProcessResultCard>
                    )}

                    {errorMsg && (
                        <p className="rounded-[8px] border px-3 py-2 text-[13px]" style={{ borderColor: 'var(--color-negative)', color: 'var(--color-negative)' }}>
                            {errorMsg}
                        </p>
                    )}
                </section>

                <aside
                    className="flex flex-col justify-between rounded-[16px] border p-6 lg:col-span-4"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-hairline)', boxShadow: 'var(--shadow-sm)' }}
                >
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-[14px] font-medium">
                            <Settings2 className="h-4 w-4" style={{ color: 'var(--text-muted)' }} strokeWidth={1.5} aria-hidden="true" />
                            <span>Rentang potong</span>
                        </div>
                        <label className="block space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Detik mulai</span>
                            <input
                                type="number"
                                min={0}
                                step={0.5}
                                value={startSec}
                                onChange={(e) => {
                                    setStartSec(Number.parseFloat(e.target.value) || 0);
                                    setTrimmedAudio(null);
                                }}
                                className="h-9 w-full rounded-[8px] border px-3 font-mono text-[13px]"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                            />
                        </label>
                        <label className="block space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Detik selesai</span>
                            <input
                                type="number"
                                min={0.5}
                                step={0.5}
                                value={endSec}
                                onChange={(e) => {
                                    setEndSec(Number.parseFloat(e.target.value) || 1);
                                    setTrimmedAudio(null);
                                }}
                                className="h-9 w-full rounded-[8px] border px-3 font-mono text-[13px]"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                            />
                        </label>
                    </div>

                    <div className="mt-8 space-y-2">
                        <button
                            type="button"
                            disabled={busy || !mediaFile}
                            onClick={() => void handleProcessMedia()}
                            className="h-10 w-full rounded-[8px] text-[14px] font-medium disabled:opacity-40"
                            style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                        >
                            {busy ? 'Memproses...' : trimmedAudio ? 'Proses audio ulang' : 'Proses audio'}
                        </button>
                        <p className="text-center text-[12px]" style={{ color: 'var(--text-muted)' }}>
                            Tombol unduh akan muncul setelah pemrosesan selesai
                        </p>
                    </div>
                </aside>
            </div>
        );
    }

    if (tool.slug === 'qr-generator') {
        const handleProcessQr = async () => {
            const startedAt = Date.now();
            setBusy(true);
            setProgress(20);
            setStage('Membuat matriks QR Code...');
            setErrorMsg(null);
            setQrOutput(null);

            try {
                await yieldToBrowser();
                const res = await generateQrAssets(qrText, qrSize);
                const svgBlob = new Blob([res.svg], { type: 'image/svg+xml' });
                await finishSmoothly(startedAt, updateProgress);
                setQrOutput({ ...res, svgBlob });
            } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat QR Code.');
            } finally {
                setBusy(false);
            }
        };

        return (
            <div className="grid gap-6 lg:grid-cols-12">
                <section
                    className="space-y-4 rounded-[16px] border p-6 lg:col-span-8"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-hairline)', boxShadow: 'var(--shadow-sm)' }}
                >
                    <label className="block space-y-1.5">
                        <span className="text-[14px] font-medium">Teks atau tautan</span>
                        <textarea
                            rows={4}
                            value={qrText}
                            onChange={(e) => {
                                setQrText(e.target.value);
                                setQrOutput(null);
                            }}
                            placeholder="Masukkan URL atau teks untuk QR Code"
                            className="w-full rounded-[8px] border p-3 font-mono text-[13px]"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                        />
                    </label>

                    {busy && <ProcessProgressPanel progress={progress} stage={stage} />}

                    {!busy && qrOutput && (
                        <ProcessResultCard
                            title="QR Code siap diunduh"
                            subtitle={`${qrSize} × ${qrSize} px`}
                            afterBytes={qrOutput.svgBlob.size}
                            actions={
                                <>
                                    <button
                                        type="button"
                                        onClick={() => downloadBlob(qrOutput.svgBlob, 'shrimphub-qr.svg')}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3 text-[13px] font-medium"
                                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                                    >
                                        <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                        <span>Unduh SVG</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const a = document.createElement('a');
                                            a.href = qrOutput.pngDataUrl;
                                            a.download = 'shrimphub-qr.png';
                                            a.click();
                                        }}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-4 text-[13px] font-medium"
                                        style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                                    >
                                        <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                        <span>Unduh PNG</span>
                                    </button>
                                </>
                            }
                        >
                            <div className="flex justify-center pt-2">
                                <img
                                    src={qrOutput.pngDataUrl}
                                    alt="Pratinjau QR Code"
                                    className="rounded-[8px] border bg-white p-2"
                                    style={{ borderColor: 'var(--border-hairline)', width: 200, height: 200 }}
                                />
                            </div>
                        </ProcessResultCard>
                    )}

                    {errorMsg && (
                        <p className="rounded-[8px] border px-3 py-2 text-[13px]" style={{ borderColor: 'var(--color-negative)', color: 'var(--color-negative)' }}>
                            {errorMsg}
                        </p>
                    )}
                </section>

                <aside
                    className="flex flex-col justify-between rounded-[16px] border p-6 lg:col-span-4"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-hairline)', boxShadow: 'var(--shadow-sm)' }}
                >
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-[14px] font-medium">
                            <Settings2 className="h-4 w-4" style={{ color: 'var(--text-muted)' }} strokeWidth={1.5} aria-hidden="true" />
                            <span>Pengaturan QR Code</span>
                        </div>
                        <label className="block space-y-1.5">
                            <span className="flex justify-between text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                                <span>Resolusi PNG/SVG</span>
                                <span className="font-mono tabular-nums">{qrSize} px</span>
                            </span>
                            <input
                                type="range"
                                min={128}
                                max={512}
                                step={32}
                                value={qrSize}
                                onChange={(e) => {
                                    setQrSize(Number.parseInt(e.target.value, 10));
                                    setQrOutput(null);
                                }}
                                className="w-full accent-[var(--color-accent)]"
                            />
                        </label>
                    </div>

                    <div className="mt-8 space-y-2">
                        <button
                            type="button"
                            disabled={busy || !qrText.trim()}
                            onClick={() => void handleProcessQr()}
                            className="h-10 w-full rounded-[8px] text-[14px] font-medium disabled:opacity-40"
                            style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                        >
                            {busy ? 'Memproses...' : qrOutput ? 'Proses QR Code ulang' : 'Proses QR Code'}
                        </button>
                        <p className="text-center text-[12px]" style={{ color: 'var(--text-muted)' }}>
                            Tombol unduh akan muncul setelah pemrosesan selesai
                        </p>
                    </div>
                </aside>
            </div>
        );
    }

    if (tool.slug === 'json-markdown') {
        const handleProcessDoc = async () => {
            const startedAt = Date.now();
            setBusy(true);
            setProgress(25);
            setStage(editorTab === 'json' ? 'Memvalidasi & memformat JSON...' : 'Merender & menyanitasi Markdown...');
            setErrorMsg(null);
            setDocOutput(null);
            setCopied(false);

            try {
                await yieldToBrowser();
                if (editorTab === 'json') {
                    const res = formatJsonText(jsonInput, jsonMinify);
                    if (!res.ok) throw new Error(res.error);
                    const blob = new Blob([res.output], { type: 'application/json;charset=utf-8' });
                    await finishSmoothly(startedAt, updateProgress);
                    setDocOutput({
                        mode: 'json',
                        content: res.output,
                        blob,
                        filename: jsonMinify ? 'shrimphub.min.json' : 'shrimphub.json',
                    });
                } else {
                    const safeHtml = renderSafeMarkdown(markdownInput);
                    const blob = new Blob([safeHtml], { type: 'text/html;charset=utf-8' });
                    await finishSmoothly(startedAt, updateProgress);
                    setDocOutput({
                        mode: 'markdown',
                        content: safeHtml,
                        blob,
                        filename: 'shrimphub-markdown.html',
                    });
                }
            } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses teks.');
            } finally {
                setBusy(false);
            }
        };

        return (
            <div className="grid gap-6 lg:grid-cols-12">
                <section
                    className="space-y-4 rounded-[16px] border p-6 lg:col-span-8"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-hairline)', boxShadow: 'var(--shadow-sm)' }}
                >
                    <label className="block space-y-1.5">
                        <span className="text-[14px] font-medium">
                            {editorTab === 'json' ? 'Input JSON' : 'Input Markdown'}
                        </span>
                        <textarea
                            rows={10}
                            value={editorTab === 'json' ? jsonInput : markdownInput}
                            onChange={(e) => {
                                if (editorTab === 'json') {
                                    setJsonInput(e.target.value);
                                } else {
                                    setMarkdownInput(e.target.value);
                                }
                                setDocOutput(null);
                            }}
                            className="w-full rounded-[8px] border p-3 font-mono text-[13px]"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                        />
                    </label>

                    {busy && <ProcessProgressPanel progress={progress} stage={stage} />}

                    {!busy && docOutput && (
                        <ProcessResultCard
                            title={`Hasil siap diunduh · ${docOutput.filename}`}
                            afterBytes={docOutput.blob.size}
                            actions={
                                <>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            void navigator.clipboard.writeText(docOutput.content);
                                            setCopied(true);
                                        }}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3 text-[13px] font-medium"
                                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                                    >
                                        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                        <span>{copied ? 'Tersalin' : 'Salin'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => downloadBlob(docOutput.blob, docOutput.filename)}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-4 text-[13px] font-medium"
                                        style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                                    >
                                        <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                        <span>Unduh {docOutput.mode === 'json' ? '.json' : '.html'}</span>
                                    </button>
                                </>
                            }
                        >
                            {docOutput.mode === 'json' ? (
                                <pre
                                    className="max-h-[280px] overflow-auto rounded-[8px] border p-3 font-mono text-[12px]"
                                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                                >
                                    {docOutput.content}
                                </pre>
                            ) : (
                                <div
                                    className="prose prose-sm max-w-none rounded-[8px] border p-4"
                                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                                    dangerouslySetInnerHTML={{ __html: docOutput.content }}
                                />
                            )}
                        </ProcessResultCard>
                    )}

                    {errorMsg && (
                        <p className="rounded-[8px] border px-3 py-2 font-mono text-[12px]" style={{ borderColor: 'var(--color-negative)', color: 'var(--color-negative)' }}>
                            {errorMsg}
                        </p>
                    )}
                </section>

                <aside
                    className="flex flex-col justify-between rounded-[16px] border p-6 lg:col-span-4"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-hairline)', boxShadow: 'var(--shadow-sm)' }}
                >
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-[14px] font-medium">
                            <Settings2 className="h-4 w-4" style={{ color: 'var(--text-muted)' }} strokeWidth={1.5} aria-hidden="true" />
                            <span>Mode pemrosesan</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            {(['json', 'markdown'] as const).map((tab) => (
                                <button
                                    key={tab}
                                    type="button"
                                    onClick={() => {
                                        setEditorTab(tab);
                                        setDocOutput(null);
                                        setErrorMsg(null);
                                    }}
                                    className="h-9 rounded-[8px] border text-[13px] font-medium"
                                    style={{
                                        borderColor: editorTab === tab ? 'var(--color-accent)' : 'var(--border-hairline)',
                                        backgroundColor: editorTab === tab ? 'var(--bg-raised)' : 'var(--bg-page)',
                                    }}
                                >
                                    {tab === 'json' ? 'JSON' : 'Markdown'}
                                </button>
                            ))}
                        </div>

                        {editorTab === 'json' && (
                            <div className="space-y-1.5">
                                <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Gaya format</span>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setJsonMinify(false);
                                            setDocOutput(null);
                                        }}
                                        className="h-9 rounded-[8px] border text-[13px]"
                                        style={{
                                            borderColor: !jsonMinify ? 'var(--color-accent)' : 'var(--border-hairline)',
                                            backgroundColor: !jsonMinify ? 'var(--bg-raised)' : 'var(--bg-page)',
                                        }}
                                    >
                                        Rapikan (2 spasi)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setJsonMinify(true);
                                            setDocOutput(null);
                                        }}
                                        className="h-9 rounded-[8px] border text-[13px]"
                                        style={{
                                            borderColor: jsonMinify ? 'var(--color-accent)' : 'var(--border-hairline)',
                                            backgroundColor: jsonMinify ? 'var(--bg-raised)' : 'var(--bg-page)',
                                        }}
                                    >
                                        Minify
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="mt-8 space-y-2">
                        <button
                            type="button"
                            disabled={busy || !(editorTab === 'json' ? jsonInput.trim() : markdownInput.trim())}
                            onClick={() => void handleProcessDoc()}
                            className="h-10 w-full rounded-[8px] text-[14px] font-medium disabled:opacity-40"
                            style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                        >
                            {busy ? 'Memproses...' : docOutput ? 'Proses teks ulang' : 'Proses teks'}
                        </button>
                        <p className="text-center text-[12px]" style={{ color: 'var(--text-muted)' }}>
                            Tombol unduh akan muncul setelah pemrosesan selesai
                        </p>
                    </div>
                </aside>
            </div>
        );
    }

    // text-diff
    const handleProcessDiff = async () => {
        const startedAt = Date.now();
        setBusy(true);
        setProgress(25);
        setStage('Membandingkan baris teks...');
        setErrorMsg(null);
        setDiffOutput(null);
        setCopied(false);

        try {
            await yieldToBrowser();
            const changes = computeLineDiff(leftText, rightText);
            let addedLines = 0;
            let removedLines = 0;
            const patchChunks: string[] = [];

            for (const part of changes) {
                const count = part.count ?? 0;
                if (part.added) addedLines += count;
                if (part.removed) removedLines += count;
                const prefix = part.added ? '+ ' : part.removed ? '- ' : '  ';
                const lines = part.value.replace(/\n$/, '').split('\n');
                for (const l of lines) {
                    patchChunks.push(`${prefix}${l}`);
                }
            }

            const patchText = patchChunks.join('\n');
            const blob = new Blob([patchText], { type: 'text/plain;charset=utf-8' });
            await finishSmoothly(startedAt, updateProgress);
            setDiffOutput({ changes, addedLines, removedLines, patchText, blob });
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Gagal membandingkan teks.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="grid gap-6 lg:grid-cols-12">
            <section
                className="space-y-4 rounded-[16px] border p-6 lg:col-span-8"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-hairline)', boxShadow: 'var(--shadow-sm)' }}
            >
                <div className="grid gap-4 md:grid-cols-2">
                    <label className="block space-y-1.5">
                        <span className="text-[13px] font-medium">Teks asli</span>
                        <textarea
                            rows={8}
                            value={leftText}
                            onChange={(e) => {
                                setLeftText(e.target.value);
                                setDiffOutput(null);
                            }}
                            className="w-full rounded-[8px] border p-3 font-mono text-[13px]"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                        />
                    </label>
                    <label className="block space-y-1.5">
                        <span className="text-[13px] font-medium">Teks pembanding</span>
                        <textarea
                            rows={8}
                            value={rightText}
                            onChange={(e) => {
                                setRightText(e.target.value);
                                setDiffOutput(null);
                            }}
                            className="w-full rounded-[8px] border p-3 font-mono text-[13px]"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                        />
                    </label>
                </div>

                {busy && <ProcessProgressPanel progress={progress} stage={stage} />}

                {!busy && diffOutput && (
                    <ProcessResultCard
                        title="Perbandingan selesai · shrimphub.diff"
                        subtitle={`+${diffOutput.addedLines} baris ditambah · -${diffOutput.removedLines} baris dihapus`}
                        afterBytes={diffOutput.blob.size}
                        actions={
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        void navigator.clipboard.writeText(diffOutput.patchText);
                                        setCopied(true);
                                    }}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3 text-[13px] font-medium"
                                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                                >
                                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                    <span>{copied ? 'Tersalin' : 'Salin'}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => downloadBlob(diffOutput.blob, 'shrimphub.diff')}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-4 text-[13px] font-medium"
                                    style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                                >
                                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                    <span>Unduh .diff</span>
                                </button>
                            </>
                        }
                    >
                        <pre
                            className="max-h-[260px] overflow-auto rounded-[8px] border p-3 font-mono text-[12px] whitespace-pre-wrap"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                        >
                            {diffOutput.changes.map((part, idx) => (
                                <span
                                    key={idx}
                                    style={{
                                        display: 'block',
                                        paddingInline: 8,
                                        backgroundColor: part.added
                                            ? 'rgba(22, 163, 74, 0.12)'
                                            : part.removed
                                              ? 'rgba(220, 38, 38, 0.12)'
                                              : 'transparent',
                                        color: part.added
                                            ? 'var(--color-positive)'
                                            : part.removed
                                              ? 'var(--color-negative)'
                                              : 'var(--text-primary)',
                                    }}
                                >
                                    {part.value}
                                </span>
                            ))}
                        </pre>
                    </ProcessResultCard>
                )}

                {errorMsg && (
                    <p className="rounded-[8px] border px-3 py-2 text-[13px]" style={{ borderColor: 'var(--color-negative)', color: 'var(--color-negative)' }}>
                        {errorMsg}
                    </p>
                )}
            </section>

            <aside
                className="flex flex-col justify-between rounded-[16px] border p-6 lg:col-span-4"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-hairline)', boxShadow: 'var(--shadow-sm)' }}
            >
                <div className="space-y-3">
                    <div className="flex items-center gap-2 text-[14px] font-medium">
                        <Settings2 className="h-4 w-4" style={{ color: 'var(--text-muted)' }} strokeWidth={1.5} aria-hidden="true" />
                        <span>Perbandingan baris</span>
                    </div>
                    <p className="text-[13px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                        Tempel dua versi teks atau kode, lalu klik proses untuk menghitung perubahan baris dan menyiapkan file <code className="font-mono">.diff</code>.
                    </p>
                </div>

                <div className="mt-8 space-y-2">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleProcessDiff()}
                        className="h-10 w-full rounded-[8px] text-[14px] font-medium disabled:opacity-40"
                        style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                    >
                        {busy ? 'Memproses...' : diffOutput ? 'Proses perbandingan ulang' : 'Proses perbandingan'}
                    </button>
                    <p className="text-center text-[12px]" style={{ color: 'var(--text-muted)' }}>
                        Tombol unduh akan muncul setelah pemrosesan selesai
                    </p>
                </div>
            </aside>
        </div>
    );
}
