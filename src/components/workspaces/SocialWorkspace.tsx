'use client';

import { Archive, Copy, Download, FileUp, Film, Maximize2, Music, Settings2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ToolItem } from '../../data/tools';
import { downloadBlob, zipBlobs } from '../../engines/download';
import { finishSmoothly, yieldToBrowser } from '../../engines/progress';
import {
    exportTranscript,
    extractSocialLink,
    type MediaDownloadItem,
    type SocialExtractResponse,
    type TranscriptLine,
} from '../../engines/social';
import { ProcessProgressPanel, ProcessResultCard } from './ProcessFeedback';

interface SocialWorkspaceProps {
    tool: ToolItem;
    groupId: 'transkrip' | 'downloader';
}

export default function SocialWorkspace({ tool, groupId }: SocialWorkspaceProps) {
    const [linkInput, setLinkInput] = useState('');
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState<number | null>(null);
    const [stage, setStage] = useState('Mengekstrak tautan...');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [mediaResult, setMediaResult] = useState<SocialExtractResponse | null>(null);
    const [lightboxItem, setLightboxItem] = useState<MediaDownloadItem | null>(null);
    const [zipping, setZipping] = useState(false);
    const dialogRef = useRef<HTMLDialogElement | null>(null);

    // Local audio & transcript lines
    const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
    const [exportFormat, setExportFormat] = useState<'txt' | 'srt' | 'vtt'>('srt');
    const [transcriptOutput, setTranscriptOutput] = useState<{
        blob: Blob;
        filename: string;
        previewText: string;
    } | null>(null);
    const [copied, setCopied] = useState(false);
    const [lines, setLines] = useState<TranscriptLine[]>([
        { start: '00:00:00', end: '00:00:04', text: 'Tempel tautan di atas atau sunting baris transkrip di sini.' },
    ]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (lightboxItem) {
            if (!dialog.open) dialog.showModal();
        } else if (dialog.open) {
            dialog.close();
        }
    }, [lightboxItem]);

    useEffect(() => {
        return () => {
            if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
        };
    }, [localAudioUrl]);

    const updateProgress = (pct: number | null, nextStage?: string) => {
        setProgress(pct);
        if (nextStage) setStage(nextStage);
    };

    const buildTranscriptFile = async (sourceLines: TranscriptLine[], fmt: 'txt' | 'srt' | 'vtt') => {
        const blob = exportTranscript(sourceLines, fmt);
        const previewText = await blob.text();
        setTranscriptOutput({
            blob,
            filename: `shrimphub-transkrip.${fmt}`,
            previewText,
        });
    };

    const handleFetchLink = async () => {
        const startedAt = Date.now();
        setBusy(true);
        setProgress(null);
        setStage('Mengekstrak media & transkrip dari tautan...');
        setErrorMsg(null);
        setMediaResult(null);
        setTranscriptOutput(null);
        setCopied(false);

        try {
            const res = await extractSocialLink(linkInput);
            if (res.transcript.length > 0) {
                setLines(res.transcript);
            }
            if (groupId === 'transkrip') {
                const targetLines = res.transcript.length > 0 ? res.transcript : lines;
                await finishSmoothly(startedAt, updateProgress, `Menyusun file transkrip .${exportFormat}...`);
                await buildTranscriptFile(targetLines, exportFormat);
            } else {
                await finishSmoothly(startedAt, updateProgress, 'Menyiapkan tautan unduhan...');
            }
            setMediaResult(res);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses tautan.');
        } finally {
            setBusy(false);
        }
    };

    const handleProcessTranscript = async () => {
        const startedAt = Date.now();
        setBusy(true);
        setProgress(25);
        setStage(`Menyusun file transkrip .${exportFormat}...`);
        setErrorMsg(null);
        setTranscriptOutput(null);
        setCopied(false);

        try {
            await yieldToBrowser();
            await finishSmoothly(startedAt, updateProgress);
            await buildTranscriptFile(lines, exportFormat);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses transkrip.');
        } finally {
            setBusy(false);
        }
    };

    const handleDownloadAllZip = async () => {
        if (!mediaResult || mediaResult.downloads.length === 0 || zipping) return;
        setZipping(true);
        setErrorMsg(null);
        try {
            const entries: Array<{ name: string; data: Uint8Array }> = [];
            for (const item of mediaResult.downloads) {
                const res = await fetch(item.download_url);
                if (!res.ok) {
                    throw new Error(`Gagal mengambil ${item.filename} (HTTP ${res.status}).`);
                }
                const buffer = await res.arrayBuffer();
                entries.push({ name: item.filename, data: new Uint8Array(buffer) });
            }
            const zip = zipBlobs(entries);
            const prefix = mediaResult.author ? `${mediaResult.platform}-${mediaResult.author}` : mediaResult.platform;
            downloadBlob(zip, `${prefix}-media.zip`);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat arsip ZIP.');
        } finally {
            setZipping(false);
        }
    };

    const isLocalWhisper = tool.slug === 'local-whisper';

    return (
        <div className="grid gap-6 lg:grid-cols-12">
            <section
                className="space-y-5 rounded-[16px] border p-6 lg:col-span-8"
                style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-hairline)',
                    boxShadow: 'var(--shadow-sm)',
                }}
            >
                {isLocalWhisper ? (
                    <div className="space-y-4">
                        <label
                            className="flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed p-6 text-center hover:border-[var(--color-accent)]"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                        >
                            <input
                                type="file"
                                accept="audio/*,video/*"
                                className="sr-only"
                                onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
                                    setLocalAudioUrl(URL.createObjectURL(file));
                                    setTranscriptOutput(null);
                                }}
                            />
                            <FileUp className="mb-2 h-6 w-6" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                            <p className="text-[14px] font-medium">Pilih audio atau video lokal untuk diputar sambil menyusun transkrip</p>
                        </label>
                        {localAudioUrl && <audio controls src={localAudioUrl} className="w-full" />}
                    </div>
                ) : (
                    <div className="space-y-2">
                        <label className="block">
                            <span className="text-[14px] font-medium">Tautan sumber</span>
                            <input
                                type="url"
                                value={linkInput}
                                onChange={(e) => {
                                    setLinkInput(e.target.value);
                                    setMediaResult(null);
                                    setTranscriptOutput(null);
                                    setErrorMsg(null);
                                }}
                                placeholder="Tempel link YouTube, TikTok, atau Instagram publik"
                                className="mt-2 h-10 w-full rounded-[8px] border px-3 text-[14px] outline-none focus:border-[var(--color-accent)]"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                            />
                        </label>
                        <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
                            Tempel tautan langsung lalu klik proses — tidak perlu pengaturan API tambahan.
                        </p>
                    </div>
                )}

                {groupId === 'transkrip' && (
                    <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--border-hairline)' }}>
                        <div className="flex items-center justify-between">
                            <span className="text-[14px] font-medium">Segmen transkrip</span>
                            <span className="font-mono text-[12px]" style={{ color: 'var(--text-muted)' }}>
                                {lines.length} segmen
                            </span>
                        </div>

                        <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
                            {lines.map((line, idx) => (
                                <div key={idx} className="grid gap-2 sm:grid-cols-12">
                                    <input
                                        type="text"
                                        value={line.start}
                                        onChange={(e) => {
                                            setLines((prev) =>
                                                prev.map((l, i) => (i === idx ? { ...l, start: e.target.value } : l)),
                                            );
                                            setTranscriptOutput(null);
                                        }}
                                        className="h-9 rounded-[8px] border px-2 font-mono text-[12px] sm:col-span-2"
                                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                    />
                                    <input
                                        type="text"
                                        value={line.end}
                                        onChange={(e) => {
                                            setLines((prev) =>
                                                prev.map((l, i) => (i === idx ? { ...l, end: e.target.value } : l)),
                                            );
                                            setTranscriptOutput(null);
                                        }}
                                        className="h-9 rounded-[8px] border px-2 font-mono text-[12px] sm:col-span-2"
                                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                    />
                                    <input
                                        type="text"
                                        value={line.text}
                                        onChange={(e) => {
                                            setLines((prev) =>
                                                prev.map((l, i) => (i === idx ? { ...l, text: e.target.value } : l)),
                                            );
                                            setTranscriptOutput(null);
                                        }}
                                        className="h-9 rounded-[8px] border px-3 text-[13px] sm:col-span-8"
                                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                    />
                                </div>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setLines((prev) => [...prev, { start: '00:00:04', end: '00:00:08', text: '' }]);
                                setTranscriptOutput(null);
                            }}
                            className="h-8 rounded-[8px] border px-3 text-[12px]"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                        >
                            Tambah baris segmen
                        </button>
                    </div>
                )}

                {busy && <ProcessProgressPanel progress={progress} stage={stage} />}

                {!busy && mediaResult && groupId === 'downloader' && (
                    <ProcessResultCard
                        title={mediaResult.title}
                        subtitle={
                            [
                                mediaResult.platform,
                                mediaResult.author,
                                mediaResult.downloads.length > 0
                                    ? `${mediaResult.downloads.length} media`
                                    : null,
                            ]
                                .filter(Boolean)
                                .join(' · ')
                        }
                        actions={
                            mediaResult.downloads.length > 1 ? (
                                <button
                                    type="button"
                                    disabled={zipping}
                                    onClick={() => void handleDownloadAllZip()}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3 text-[13px] font-medium transition-opacity disabled:opacity-40"
                                    style={{
                                        borderColor: 'var(--border-hairline)',
                                        backgroundColor: 'var(--bg-card)',
                                        color: 'var(--text-primary)',
                                    }}
                                >
                                    <Archive className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                    <span>{zipping ? 'Mengemas ZIP...' : 'Unduh semua (.zip)'}</span>
                                </button>
                            ) : null
                        }
                    >
                        {mediaResult.downloads.length > 0 ? (
                            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                                {mediaResult.downloads.map((item, idx) => (
                                    <li
                                        key={`${item.filename}-${idx}`}
                                        className="flex flex-col gap-2.5 rounded-[12px] border p-2.5"
                                        style={{
                                            borderColor: 'var(--border-hairline)',
                                            backgroundColor: 'var(--bg-card)',
                                        }}
                                    >
                                        {item.kind === 'image' ? (
                                            <div
                                                className="relative aspect-[4/5] w-full overflow-hidden rounded-[8px]"
                                                style={{ backgroundColor: 'var(--bg-page)' }}
                                            >
                                                <img
                                                    src={item.download_url}
                                                    alt={item.label}
                                                    loading="lazy"
                                                    className="h-full w-full object-cover"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setLightboxItem(item)}
                                                    aria-label={`Perbesar ${item.label}`}
                                                    className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-[6px] bg-black/60 text-white transition-colors hover:bg-black/80"
                                                >
                                                    <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                                </button>
                                            </div>
                                        ) : (
                                            <div
                                                className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-2 rounded-[8px] border p-4 text-center"
                                                style={{
                                                    borderColor: 'var(--border-hairline)',
                                                    backgroundColor: 'var(--bg-page)',
                                                }}
                                            >
                                                {item.kind === 'video' ? (
                                                    <Film
                                                        className="h-6 w-6"
                                                        style={{ color: 'var(--color-accent)' }}
                                                        strokeWidth={1.5}
                                                        aria-hidden="true"
                                                    />
                                                ) : (
                                                    <Music
                                                        className="h-6 w-6"
                                                        style={{ color: 'var(--color-accent)' }}
                                                        strokeWidth={1.5}
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                <span className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>
                                                    {item.label}
                                                </span>
                                                <span
                                                    className="max-w-full truncate font-mono text-[11px]"
                                                    style={{ color: 'var(--text-muted)' }}
                                                >
                                                    {item.filename}
                                                </span>
                                            </div>
                                        )}

                                        <a
                                            href={item.download_url}
                                            download={item.filename}
                                            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[8px] px-3 text-[13px] font-medium transition-opacity hover:opacity-90"
                                            style={{
                                                backgroundColor: 'var(--color-accent)',
                                                color: 'var(--color-accent-fg)',
                                            }}
                                        >
                                            <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                            <span>
                                                {item.kind === 'image'
                                                    ? 'Unduh'
                                                    : item.kind === 'video'
                                                      ? 'Unduh video'
                                                      : 'Unduh audio'}
                                            </span>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
                                Media tidak tersedia untuk diunduh dari tautan ini.
                            </p>
                        )}

                        {mediaResult.transcript[0]?.text && (
                            <p className="pt-1 text-[13px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                                {mediaResult.transcript[0].text}
                            </p>
                        )}

                        {mediaResult.notice && (
                            <p
                                className="rounded-[8px] border px-3 py-2 text-[12px] leading-[18px]"
                                style={{
                                    borderColor: 'var(--border-hairline)',
                                    backgroundColor: 'var(--bg-card)',
                                    color: 'var(--text-secondary)',
                                }}
                            >
                                {mediaResult.notice}
                            </p>
                        )}
                    </ProcessResultCard>
                )}

                {!busy && transcriptOutput && (
                    <ProcessResultCard
                        title={`Transkrip siap diunduh · ${transcriptOutput.filename}`}
                        subtitle={mediaResult?.title}
                        afterBytes={transcriptOutput.blob.size}
                        actions={
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        void navigator.clipboard.writeText(transcriptOutput.previewText);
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
                                    onClick={() => downloadBlob(transcriptOutput.blob, transcriptOutput.filename)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-4 text-[13px] font-medium"
                                    style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                                >
                                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                    <span>Unduh .{exportFormat}</span>
                                </button>
                            </>
                        }
                    >
                        <pre
                            className="max-h-[200px] overflow-auto rounded-[8px] border p-3 font-mono text-[12px] whitespace-pre-wrap"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                        >
                            {transcriptOutput.previewText}
                        </pre>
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
                        <span>Pengaturan {groupId === 'transkrip' ? 'transkrip' : 'downloader'}</span>
                    </div>

                    {!isLocalWhisper && (
                        <p className="text-[13px] leading-[20px]" style={{ color: 'var(--text-secondary)' }}>
                            Ekstraksi link YouTube, TikTok, dan Instagram berjalan otomatis lewat server ShrimpHub tanpa menyimpan file.
                        </p>
                    )}

                    {groupId === 'transkrip' && (
                        <div className="space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Format file transkrip</span>
                            <div className="grid grid-cols-3 gap-2">
                                {(['srt', 'vtt', 'txt'] as const).map((fmt) => (
                                    <button
                                        key={fmt}
                                        type="button"
                                        onClick={() => {
                                            setExportFormat(fmt);
                                            setTranscriptOutput(null);
                                        }}
                                        className="h-9 rounded-[8px] border font-mono text-[12px] uppercase"
                                        style={{
                                            borderColor: exportFormat === fmt ? 'var(--color-accent)' : 'var(--border-hairline)',
                                            backgroundColor: exportFormat === fmt ? 'var(--bg-raised)' : 'var(--bg-page)',
                                        }}
                                    >
                                        .{fmt}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div className="mt-8 space-y-2">
                    {!isLocalWhisper && (
                        <button
                            type="button"
                            disabled={busy || !linkInput.trim()}
                            onClick={() => void handleFetchLink()}
                            className="h-10 w-full rounded-[8px] text-[14px] font-medium transition-opacity disabled:opacity-40"
                            style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                        >
                            {busy
                                ? 'Memproses...'
                                : groupId === 'transkrip'
                                  ? 'Proses tautan & transkrip'
                                  : 'Proses tautan'}
                        </button>
                    )}

                    {groupId === 'transkrip' && (
                        <button
                            type="button"
                            disabled={busy || lines.length === 0}
                            onClick={() => void handleProcessTranscript()}
                            className="h-10 w-full rounded-[8px] border text-[14px] font-medium transition-opacity disabled:opacity-40"
                            style={
                                isLocalWhisper
                                    ? {
                                          backgroundColor: 'var(--color-accent)',
                                          color: 'var(--color-accent-fg)',
                                          borderColor: 'transparent',
                                      }
                                    : {
                                          backgroundColor: 'var(--bg-page)',
                                          color: 'var(--text-primary)',
                                          borderColor: 'var(--border-hairline)',
                                      }
                            }
                        >
                            {busy
                                ? 'Memproses...'
                                : isLocalWhisper
                                  ? `Proses transkrip (.${exportFormat})`
                                  : `Perbarui file .${exportFormat}`}
                        </button>
                    )}

                    <p className="text-center text-[12px]" style={{ color: 'var(--text-muted)' }}>
                        Tombol unduh akan muncul setelah pemrosesan selesai
                    </p>
                </div>
            </aside>

            <dialog
                ref={dialogRef}
                onClose={() => setLightboxItem(null)}
                onClick={(e) => {
                    if (e.target === dialogRef.current) {
                        setLightboxItem(null);
                    }
                }}
                className="m-auto max-h-[90vh] w-[min(92vw,720px)] rounded-[16px] border p-0 backdrop:bg-black/70"
                style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                }}
            >
                {lightboxItem && (
                    <div className="flex flex-col">
                        <div
                            className="flex items-center justify-between border-b px-4 py-3"
                            style={{ borderColor: 'var(--border-hairline)' }}
                        >
                            <span className="truncate text-[13px] font-medium">{lightboxItem.label}</span>
                            <div className="flex items-center gap-2">
                                <a
                                    href={lightboxItem.download_url}
                                    download={lightboxItem.filename}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-medium"
                                    style={{
                                        backgroundColor: 'var(--color-accent)',
                                        color: 'var(--color-accent-fg)',
                                    }}
                                >
                                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                    <span>Unduh</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setLightboxItem(null)}
                                    aria-label="Tutup pratinjau"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border"
                                    style={{
                                        borderColor: 'var(--border-hairline)',
                                        backgroundColor: 'var(--bg-page)',
                                    }}
                                >
                                    <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                        <div className="flex items-center justify-center p-4" style={{ backgroundColor: 'var(--bg-page)' }}>
                            <img
                                src={lightboxItem.download_url}
                                alt={lightboxItem.label}
                                className="max-h-[75vh] w-auto rounded-[8px] object-contain"
                            />
                        </div>
                    </div>
                )}
            </dialog>
        </div>
    );
}
