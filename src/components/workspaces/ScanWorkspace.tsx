'use client';

import {
    Camera,
    ChevronLeft,
    ChevronRight,
    Download,
    FileUp,
    Maximize2,
    Plus,
    RotateCw,
    Scan,
    Settings2,
    Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ToolItem } from '../../data/tools';
import { downloadBlob } from '../../engines/download';
import { finishSmoothly } from '../../engines/progress';
import {
    createThumbnailUrl,
    detectDocumentCorners,
    exportScannedDocument,
    FULL_FRAME_CORNERS,
    isValidConvexQuad,
    loadScannerSourceCanvas,
    rotateCanvasClockwise,
    rotateCornersClockwise,
    warpAndFilterDocument,
    type ScanCorners,
    type ScanFilter,
    type ScanOutputFormat,
    type ScanPageSize,
} from '../../engines/scanner';
import { ProcessProgressPanel, ProcessResultCard } from './ProcessFeedback';

interface ScanWorkspaceProps {
    tool: ToolItem;
}

interface ScannedPageState {
    id: string;
    name: string;
    originalBytes: number;
    sourceCanvas: HTMLCanvasElement;
    thumbUrl: string;
    corners: ScanCorners;
    filter: ScanFilter;
}

interface ScanOutputState {
    blob: Blob;
    filename: string;
    before: number;
    after: number;
    pageCount: number;
    previewUrls: string[];
}

const FILTER_OPTIONS: Array<{ id: ScanFilter; label: string }> = [
    { id: 'original', label: 'Asli' },
    { id: 'magic', label: 'Magic Color' },
    { id: 'grayscale', label: 'Abu-abu' },
    { id: 'bw', label: 'Hitam putih' },
];

const CORNER_LABELS = ['Sudut kiri atas', 'Sudut kanan atas', 'Sudut kanan bawah', 'Sudut kiri bawah'];

function lerpPoint(
    a: { x: number; y: number },
    b: { x: number; y: number },
    t: number,
): { x: number; y: number } {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function disposePageResources(page: ScannedPageState): void {
    URL.revokeObjectURL(page.thumbUrl);
    page.sourceCanvas.width = 0;
    page.sourceCanvas.height = 0;
}

export default function ScanWorkspace({ tool }: ScanWorkspaceProps) {
    const [pages, setPages] = useState<ScannedPageState[]>([]);
    const [activePageId, setActivePageId] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<'crop' | 'preview'>('crop');
    const [outputFormat, setOutputFormat] = useState<ScanOutputFormat>('pdf');
    const [pageSize, setPageSize] = useState<ScanPageSize>('a4');
    const [isMobileDevice, setIsMobileDevice] = useState(false);

    const [activeCorner, setActiveCorner] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState<number | null>(0);
    const [stage, setStage] = useState('Menyiapkan dokumen...');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [output, setOutput] = useState<ScanOutputState | null>(null);

    const galleryInputRef = useRef<HTMLInputElement>(null);
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const cropCanvasRef = useRef<HTMLCanvasElement>(null);
    const previewCanvasRef = useRef<HTMLCanvasElement>(null);
    const loupeCanvasRef = useRef<HTMLCanvasElement>(null);
    const pagesRef = useRef<ScannedPageState[]>([]);
    const outputRef = useRef<ScanOutputState | null>(null);

    useEffect(() => {
        pagesRef.current = pages;
        outputRef.current = output;
    }, [pages, output]);

    const activePage = pages.find((p) => p.id === activePageId) ?? pages[0] ?? null;

    useEffect(() => {
        const mql = window.matchMedia('(pointer: coarse)');
        const updateDevice = () => {
            const uaMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
            setIsMobileDevice(mql.matches || uaMobile);
        };
        updateDevice();
        mql.addEventListener('change', updateDevice);
        return () => mql.removeEventListener('change', updateDevice);
    }, []);

    useEffect(() => {
        return () => {
            for (const p of pagesRef.current) disposePageResources(p);
            if (outputRef.current) {
                for (const u of outputRef.current.previewUrls) URL.revokeObjectURL(u);
            }
        };
    }, []);

    useEffect(() => {
        if (output?.previewUrls) {
            const urls = output.previewUrls;
            return () => {
                for (const u of urls) URL.revokeObjectURL(u);
            };
        }
    }, [output]);

    useEffect(() => {
        if (viewMode !== 'crop' || !activePage || !cropCanvasRef.current) return;
        const dst = cropCanvasRef.current;
        const src = activePage.sourceCanvas;
        const maxDisplay = 960;
        const longest = Math.max(src.width, src.height);
        const scale = longest > maxDisplay ? maxDisplay / longest : 1;
        dst.width = Math.max(1, Math.round(src.width * scale));
        dst.height = Math.max(1, Math.round(src.height * scale));
        const ctx = dst.getContext('2d');
        if (ctx) {
            ctx.drawImage(src, 0, 0, dst.width, dst.height);
        }
    }, [activePage, activePage?.sourceCanvas, viewMode]);

    useEffect(() => {
        if (viewMode !== 'preview' || !activePage || !previewCanvasRef.current) return;
        const warped = warpAndFilterDocument(activePage.sourceCanvas, activePage.corners, activePage.filter, 960);
        const dst = previewCanvasRef.current;
        dst.width = warped.width;
        dst.height = warped.height;
        const ctx = dst.getContext('2d');
        if (ctx) {
            ctx.drawImage(warped, 0, 0);
        }
        warped.width = 0;
        warped.height = 0;
    }, [activePage, activePage?.sourceCanvas, activePage?.corners, activePage?.filter, viewMode]);

    useEffect(() => {
        if (activeCorner === null || !activePage || !loupeCanvasRef.current) return;
        const loupe = loupeCanvasRef.current;
        const ctx = loupe.getContext('2d');
        if (!ctx) return;

        const src = activePage.sourceCanvas;
        const corner = activePage.corners[activeCorner];
        const cx = corner.x * src.width;
        const cy = corner.y * src.height;
        const sampleSize = Math.max(60, Math.min(src.width, src.height) * 0.16);
        const half = sampleSize / 2;

        ctx.clearRect(0, 0, loupe.width, loupe.height);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, loupe.width, loupe.height);

        ctx.drawImage(
            src,
            cx - half,
            cy - half,
            sampleSize,
            sampleSize,
            0,
            0,
            loupe.width,
            loupe.height,
        );

        const prevCorner = activePage.corners[(activeCorner + 3) % 4];
        const nextCorner = activePage.corners[(activeCorner + 1) % 4];
        const toLoupe = (p: { x: number; y: number }) => ({
            x: ((p.x * src.width - cx) / sampleSize + 0.5) * loupe.width,
            y: ((p.y * src.height - cy) / sampleSize + 0.5) * loupe.height,
        });

        const mid = { x: loupe.width / 2, y: loupe.height / 2 };
        const pPrev = toLoupe(prevCorner);
        const pNext = toLoupe(nextCorner);

        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pPrev.x, pPrev.y);
        ctx.lineTo(mid.x, mid.y);
        ctx.lineTo(pNext.x, pNext.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(mid.x - 10, mid.y);
        ctx.lineTo(mid.x + 10, mid.y);
        ctx.moveTo(mid.x, mid.y - 10);
        ctx.lineTo(mid.x, mid.y + 10);
        ctx.stroke();

        ctx.fillStyle = '#c2410c';
        ctx.beginPath();
        ctx.arc(mid.x, mid.y, 4, 0, Math.PI * 2);
        ctx.fill();
    }, [activeCorner, activePage, activePage?.corners, activePage?.sourceCanvas]);

    const updateProgress = (pct: number | null, nextStage?: string) => {
        setProgress(pct);
        if (nextStage) setStage(nextStage);
    };

    const handleAddFiles = async (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic)$/i.test(f.name));
        if (incoming.length === 0) {
            setErrorMsg('Pilih file foto berformat JPG, PNG, atau WebP.');
            return;
        }

        setErrorMsg(null);
        setOutput(null);

        try {
            const added: ScannedPageState[] = [];
            for (const file of incoming) {
                const sourceCanvas = await loadScannerSourceCanvas(file);
                const corners = detectDocumentCorners(sourceCanvas);
                const thumbUrl = await createThumbnailUrl(sourceCanvas);
                added.push({
                    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                    name: file.name,
                    originalBytes: file.size,
                    sourceCanvas,
                    thumbUrl,
                    corners,
                    filter: 'magic',
                });
            }

            setPages((prev) => [...prev, ...added]);
            setActivePageId(added[0].id);
            setViewMode('crop');
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat foto dokumen.');
        }
    };

    const updateActivePage = (updater: (page: ScannedPageState) => ScannedPageState) => {
        if (!activePage) return;
        setPages((prev) => prev.map((p) => (p.id === activePage.id ? updater(p) : p)));
        setOutput(null);
    };

    const handleRotateActive = async () => {
        if (!activePage) return;
        const oldCanvas = activePage.sourceCanvas;
        const oldThumb = activePage.thumbUrl;
        const rotated = rotateCanvasClockwise(oldCanvas);
        const rotatedCorners = rotateCornersClockwise(activePage.corners);
        const newThumb = await createThumbnailUrl(rotated);

        setPages((prev) =>
            prev.map((p) =>
                p.id === activePage.id
                    ? { ...p, sourceCanvas: rotated, thumbUrl: newThumb, corners: rotatedCorners }
                    : p,
            ),
        );
        URL.revokeObjectURL(oldThumb);
        setOutput(null);
    };

    const handleRemovePage = (id: string) => {
        setPages((prev) => {
            const target = prev.find((p) => p.id === id);
            if (target) disposePageResources(target);
            const next = prev.filter((p) => p.id !== id);
            if (activePageId === id) {
                setActivePageId(next[0]?.id ?? null);
            }
            return next;
        });
        setOutput(null);
    };

    const handleMovePage = (idx: number, delta: -1 | 1) => {
        setPages((prev) => {
            const targetIdx = idx + delta;
            if (targetIdx < 0 || targetIdx >= prev.length) return prev;
            const next = [...prev];
            const [item] = next.splice(idx, 1);
            next.splice(targetIdx, 0, item);
            return next;
        });
        setOutput(null);
    };

    const handleCornerPointerDown = (idx: number, e: ReactPointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setActiveCorner(idx);
    };

    const handleCornerPointerMove = (idx: number, e: ReactPointerEvent<HTMLButtonElement>) => {
        if (activeCorner !== idx || !stageRef.current || !activePage) return;
        const rect = stageRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const nx = Math.min(0.99, Math.max(0.01, (e.clientX - rect.left) / rect.width));
        const ny = Math.min(0.99, Math.max(0.01, (e.clientY - rect.top) / rect.height));

        const nextCorners: ScanCorners = [
            idx === 0 ? { x: nx, y: ny } : activePage.corners[0],
            idx === 1 ? { x: nx, y: ny } : activePage.corners[1],
            idx === 2 ? { x: nx, y: ny } : activePage.corners[2],
            idx === 3 ? { x: nx, y: ny } : activePage.corners[3],
        ];

        if (!isValidConvexQuad(nextCorners, 0.02, 0.05)) return;
        updateActivePage((page) => ({ ...page, corners: nextCorners }));
    };

    const handleCornerPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
        setActiveCorner(null);
    };

    const handleProcess = async () => {
        if (pages.length === 0) return;
        const startedAt = Date.now();
        setBusy(true);
        setProgress(8);
        setStage('Menyiapkan pemindaian...');
        setErrorMsg(null);
        setOutput(null);

        try {
            const totalBefore = pages.reduce((acc, p) => acc + p.originalBytes, 0);
            const result = await exportScannedDocument(
                pages.map((p) => ({
                    sourceCanvas: p.sourceCanvas,
                    corners: p.corners,
                    filter: p.filter,
                })),
                { format: outputFormat, pageSize },
                updateProgress,
            );

            await finishSmoothly(startedAt, updateProgress);
            setOutput({
                blob: result.blob,
                filename: result.filename,
                before: totalBefore,
                after: result.blob.size,
                pageCount: result.pageCount,
                previewUrls: result.previewUrls,
            });
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses hasil scan.');
        } finally {
            setBusy(false);
        }
    };

    const quadSvgPoints = activePage
        ? activePage.corners.map((c) => `${(c.x * 1000).toFixed(1)},${(c.y * 1000).toFixed(1)}`).join(' ')
        : '';

    const quadHolePath = activePage
        ? `M0,0 H1000 V1000 H0 Z M${activePage.corners
              .map((c) => `${(c.x * 1000).toFixed(1)},${(c.y * 1000).toFixed(1)}`)
              .join(' L')} Z`
        : '';

    const loupeCorner = activeCorner !== null && activePage ? activePage.corners[activeCorner] : null;
    const loupeOnRight = loupeCorner ? loupeCorner.x < 0.42 && loupeCorner.y < 0.42 : false;

    return (
        <div className="grid gap-6 lg:grid-cols-12">
            <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                    void handleAddFiles(e.target.files);
                    e.currentTarget.value = '';
                }}
            />
            <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(e) => {
                    void handleAddFiles(e.target.files);
                    e.currentTarget.value = '';
                }}
            />

            <section
                className="space-y-4 rounded-[16px] border p-6 lg:col-span-8"
                style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-hairline)',
                    boxShadow: 'var(--shadow-sm)',
                }}
            >
                {pages.length === 0 ? (
                    isMobileDevice ? (
                        <div
                            className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-[12px] border border-dashed p-6 text-center"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                        >
                            <button
                                type="button"
                                onClick={() => cameraInputRef.current?.click()}
                                className="inline-flex h-12 w-full max-w-[280px] items-center justify-center gap-2 rounded-[8px] px-4 text-[14px] font-medium"
                                style={{ backgroundColor: 'var(--color-accent)', color: 'var(--color-accent-fg)' }}
                            >
                                <Camera className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                                <span>Ambil foto dokumen</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => galleryInputRef.current?.click()}
                                className="inline-flex h-11 w-full max-w-[280px] items-center justify-center gap-2 rounded-[8px] border px-4 text-[14px] font-medium"
                                style={{
                                    borderColor: 'var(--border-hairline)',
                                    backgroundColor: 'var(--bg-card)',
                                    color: 'var(--text-primary)',
                                }}
                            >
                                <FileUp className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                                <span>Pilih foto dari galeri</span>
                            </button>
                            <p className="mt-1 text-[12px]" style={{ color: 'var(--text-muted)' }}>
                                Diproses 100% lokal di perangkat — tidak ada foto yang diunggah atau disimpan
                            </p>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => galleryInputRef.current?.click()}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                                e.preventDefault();
                                void handleAddFiles(e.dataTransfer.files);
                            }}
                            className="flex min-h-[240px] w-full cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed p-6 text-center transition-colors hover:border-[var(--color-accent)]"
                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                        >
                            <div
                                className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] border"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-card)' }}
                            >
                                <FileUp className="h-5 w-5" style={{ color: 'var(--color-accent)' }} strokeWidth={1.5} aria-hidden="true" />
                            </div>
                            <p className="text-[14px] font-medium">Pilih atau seret foto dokumen (JPG, PNG, WebP)</p>
                            <p className="mt-1 text-[13px]" style={{ color: 'var(--text-muted)' }}>
                                Tepian dokumen terdeteksi otomatis dan dapat digeser bebas per sudut — 100% lokal di browser
                            </p>
                        </button>
                    )
                ) : (
                    activePage && (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div
                                    className="inline-flex rounded-[8px] border p-1"
                                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('crop')}
                                        className="h-8 rounded-[6px] px-3 text-[13px] font-medium transition-colors"
                                        style={{
                                            backgroundColor: viewMode === 'crop' ? 'var(--bg-card)' : 'transparent',
                                            color: viewMode === 'crop' ? 'var(--text-primary)' : 'var(--text-muted)',
                                            boxShadow: viewMode === 'crop' ? 'var(--shadow-sm)' : 'none',
                                        }}
                                    >
                                        Sesuaikan sudut
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('preview')}
                                        className="h-8 rounded-[6px] px-3 text-[13px] font-medium transition-colors"
                                        style={{
                                            backgroundColor: viewMode === 'preview' ? 'var(--bg-card)' : 'transparent',
                                            color: viewMode === 'preview' ? 'var(--text-primary)' : 'var(--text-muted)',
                                            boxShadow: viewMode === 'preview' ? 'var(--shadow-sm)' : 'none',
                                        }}
                                    >
                                        Pratinjau hasil
                                    </button>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const detected = detectDocumentCorners(activePage.sourceCanvas);
                                            updateActivePage((p) => ({ ...p, corners: detected }));
                                            setViewMode('crop');
                                        }}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] font-medium hover:bg-[var(--bg-raised)]"
                                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                    >
                                        <Scan className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                        <span>Deteksi otomatis</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            updateActivePage((p) => ({ ...p, corners: FULL_FRAME_CORNERS }));
                                            setViewMode('crop');
                                        }}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] font-medium hover:bg-[var(--bg-raised)]"
                                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                    >
                                        <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                        <span>Pilih penuh</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => void handleRotateActive()}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] font-medium hover:bg-[var(--bg-raised)]"
                                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                    >
                                        <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                        <span>Putar 90°</span>
                                    </button>
                                </div>
                            </div>

                            <div
                                className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-[12px] border p-4"
                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: '#18181b' }}
                            >
                                {viewMode === 'crop' ? (
                                    <div
                                        ref={stageRef}
                                        className="relative inline-block select-none"
                                        style={{ touchAction: 'none' }}
                                    >
                                        <canvas
                                            ref={cropCanvasRef}
                                            className="block max-h-[480px] w-auto max-w-full rounded-[4px]"
                                        />

                                        <svg
                                            viewBox="0 0 1000 1000"
                                            preserveAspectRatio="none"
                                            className="pointer-events-none absolute inset-0 h-full w-full"
                                            aria-hidden="true"
                                        >
                                            <path d={quadHolePath} fill="rgba(0, 0, 0, 0.48)" fillRule="evenodd" />
                                            <polygon
                                                points={quadSvgPoints}
                                                fill="rgba(194, 65, 12, 0.06)"
                                                stroke="#c2410c"
                                                strokeWidth="3.5"
                                                vectorEffect="non-scaling-stroke"
                                            />
                                            {activeCorner !== null &&
                                                [1 / 3, 2 / 3].map((t) => {
                                                    const top = lerpPoint(activePage.corners[0], activePage.corners[1], t);
                                                    const bot = lerpPoint(activePage.corners[3], activePage.corners[2], t);
                                                    const left = lerpPoint(activePage.corners[0], activePage.corners[3], t);
                                                    const right = lerpPoint(activePage.corners[1], activePage.corners[2], t);
                                                    return (
                                                        <g key={t}>
                                                            <line
                                                                x1={top.x * 1000}
                                                                y1={top.y * 1000}
                                                                x2={bot.x * 1000}
                                                                y2={bot.y * 1000}
                                                                stroke="rgba(255,255,255,0.55)"
                                                                strokeWidth="1.5"
                                                                vectorEffect="non-scaling-stroke"
                                                            />
                                                            <line
                                                                x1={left.x * 1000}
                                                                y1={left.y * 1000}
                                                                x2={right.x * 1000}
                                                                y2={right.y * 1000}
                                                                stroke="rgba(255,255,255,0.55)"
                                                                strokeWidth="1.5"
                                                                vectorEffect="non-scaling-stroke"
                                                            />
                                                        </g>
                                                    );
                                                })}
                                        </svg>

                                        {activePage.corners.map((corner, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                aria-label={CORNER_LABELS[idx]}
                                                onPointerDown={(e) => handleCornerPointerDown(idx, e)}
                                                onPointerMove={(e) => handleCornerPointerMove(idx, e)}
                                                onPointerUp={handleCornerPointerUp}
                                                onPointerCancel={handleCornerPointerUp}
                                                className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full focus:outline-none active:cursor-grabbing"
                                                style={{
                                                    left: `${corner.x * 100}%`,
                                                    top: `${corner.y * 100}%`,
                                                    touchAction: 'none',
                                                }}
                                            >
                                                <span
                                                    className="block h-[18px] w-[18px] rounded-full border-2 border-white transition-transform"
                                                    style={{
                                                        backgroundColor: 'var(--color-accent)',
                                                        boxShadow: 'var(--shadow-sm)',
                                                        transform: activeCorner === idx ? 'scale(1.2)' : 'scale(1)',
                                                    }}
                                                />
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <canvas
                                        ref={previewCanvasRef}
                                        className="block max-h-[480px] w-auto max-w-full rounded-[4px] bg-white"
                                    />
                                )}

                                {activeCorner !== null && viewMode === 'crop' && (
                                    <canvas
                                        ref={loupeCanvasRef}
                                        width={112}
                                        height={112}
                                        className={`pointer-events-none absolute top-3 z-10 h-28 w-28 rounded-[12px] border-2 border-white ${
                                            loupeOnRight ? 'right-3' : 'left-3'
                                        }`}
                                        style={{ boxShadow: 'var(--shadow-float)' }}
                                    />
                                )}
                            </div>

                            <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-hairline)' }}>
                                <div className="flex items-center justify-between">
                                    <span className="text-[13px] font-medium">
                                        Halaman ({pages.length})
                                    </span>
                                    <div className="flex items-center gap-2">
                                        {isMobileDevice && (
                                            <button
                                                type="button"
                                                onClick={() => cameraInputRef.current?.click()}
                                                className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] font-medium"
                                                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                            >
                                                <Camera className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                                <span>Kamera</span>
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => galleryInputRef.current?.click()}
                                            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] font-medium hover:bg-[var(--bg-raised)]"
                                            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-page)' }}
                                        >
                                            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                            <span>Tambah foto</span>
                                        </button>
                                    </div>
                                </div>

                                <ul className="flex gap-3 overflow-x-auto pb-1">
                                    {pages.map((page, idx) => {
                                        const isActive = page.id === activePage.id;
                                        return (
                                            <li
                                                key={page.id}
                                                className="flex w-28 shrink-0 flex-col gap-1.5 rounded-[10px] border p-2"
                                                style={{
                                                    borderColor: isActive ? 'var(--color-accent)' : 'var(--border-hairline)',
                                                    backgroundColor: 'var(--bg-page)',
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => setActivePageId(page.id)}
                                                    className="block overflow-hidden rounded-[6px] bg-white"
                                                >
                                                    <img
                                                        src={page.thumbUrl}
                                                        alt={`Halaman ${idx + 1}`}
                                                        className="h-24 w-full object-cover"
                                                    />
                                                </button>
                                                <div className="flex items-center justify-between gap-1 text-[11px]">
                                                    <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>
                                                        Hal. {idx + 1}
                                                    </span>
                                                    <div className="flex items-center gap-0.5">
                                                        {pages.length > 1 && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    disabled={idx === 0}
                                                                    onClick={() => handleMovePage(idx, -1)}
                                                                    aria-label="Geser kiri"
                                                                    className="p-0.5 disabled:opacity-30"
                                                                >
                                                                    <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={idx === pages.length - 1}
                                                                    onClick={() => handleMovePage(idx, 1)}
                                                                    aria-label="Geser kanan"
                                                                    className="p-0.5 disabled:opacity-30"
                                                                >
                                                                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                                                </button>
                                                            </>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemovePage(page.id)}
                                                            aria-label={`Hapus halaman ${idx + 1}`}
                                                            className="p-0.5 hover:text-[var(--color-negative)]"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        </>
                    )
                )}

                {busy && <ProcessProgressPanel progress={progress} stage={stage} />}

                {!busy && output && (
                    <ProcessResultCard
                        title={`Hasil scan siap diunduh · ${output.filename}`}
                        subtitle={`${output.pageCount} halaman · siap kirim`}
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
                                <span>
                                    {outputFormat === 'pdf'
                                        ? 'Unduh PDF'
                                        : output.pageCount > 1
                                          ? 'Unduh ZIP'
                                          : 'Unduh JPG'}
                                </span>
                            </button>
                        }
                    >
                        {output.previewUrls.length > 0 && (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                {output.previewUrls.map((url, idx) => (
                                    <img
                                        key={url}
                                        src={url}
                                        alt={`Hasil halaman ${idx + 1}`}
                                        className="max-h-[200px] w-full rounded-[8px] border bg-white object-contain p-1"
                                        style={{ borderColor: 'var(--border-hairline)' }}
                                    />
                                ))}
                            </div>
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
                        <span>Pengaturan scan</span>
                    </div>

                    <div className="space-y-1.5">
                        <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                            Mode filter dokumen
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                            {FILTER_OPTIONS.map((opt) => {
                                const selected = (activePage?.filter ?? 'magic') === opt.id;
                                return (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        disabled={!activePage}
                                        onClick={() => updateActivePage((p) => ({ ...p, filter: opt.id }))}
                                        className="h-9 rounded-[8px] border px-3 text-[13px] font-medium transition-colors disabled:opacity-40"
                                        style={{
                                            borderColor: selected ? 'var(--color-accent)' : 'var(--border-hairline)',
                                            backgroundColor: selected ? 'var(--bg-raised)' : 'var(--bg-page)',
                                        }}
                                    >
                                        {opt.label}
                                    </button>
                                );
                            })}
                        </div>
                        {pages.length > 1 && activePage && (
                            <button
                                type="button"
                                onClick={() => {
                                    const currentFilter = activePage.filter;
                                    setPages((prev) => prev.map((p) => ({ ...p, filter: currentFilter })));
                                    setOutput(null);
                                }}
                                className="text-[12px] hover:underline"
                                style={{ color: 'var(--color-accent)' }}
                            >
                                Terapkan filter ke semua halaman
                            </button>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                            Format unduhan
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                            {(
                                [
                                    { id: 'pdf', label: 'Dokumen PDF' },
                                    { id: 'jpg', label: 'Gambar JPG' },
                                ] as const
                            ).map((fmt) => (
                                <button
                                    key={fmt.id}
                                    type="button"
                                    onClick={() => {
                                        setOutputFormat(fmt.id);
                                        setOutput(null);
                                    }}
                                    className="h-9 rounded-[8px] border px-3 text-[13px] font-medium transition-colors"
                                    style={{
                                        borderColor: outputFormat === fmt.id ? 'var(--color-accent)' : 'var(--border-hairline)',
                                        backgroundColor: outputFormat === fmt.id ? 'var(--bg-raised)' : 'var(--bg-page)',
                                    }}
                                >
                                    {fmt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {outputFormat === 'pdf' && (
                        <div className="space-y-1.5">
                            <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                                Ukuran halaman PDF
                            </span>
                            <div className="grid grid-cols-2 gap-2">
                                {(
                                    [
                                        { id: 'a4', label: 'A4 siap cetak' },
                                        { id: 'fit', label: 'Sesuai scan' },
                                    ] as const
                                ).map((sz) => (
                                    <button
                                        key={sz.id}
                                        type="button"
                                        onClick={() => {
                                            setPageSize(sz.id);
                                            setOutput(null);
                                        }}
                                        className="h-9 rounded-[8px] border px-3 text-[13px] font-medium transition-colors"
                                        style={{
                                            borderColor: pageSize === sz.id ? 'var(--color-accent)' : 'var(--border-hairline)',
                                            backgroundColor: pageSize === sz.id ? 'var(--bg-raised)' : 'var(--bg-page)',
                                        }}
                                    >
                                        {sz.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <p className="text-[12px] leading-[18px]" style={{ color: 'var(--text-muted)' }}>
                        Geser 4 titik sudut untuk meluruskan dokumen yang miring. Tidak ada riwayat scan atau unggahan ke server.
                    </p>
                </div>

                <div className="mt-8 space-y-2">
                    <button
                        type="button"
                        disabled={busy || pages.length === 0}
                        onClick={() => void handleProcess()}
                        className="h-10 w-full rounded-[8px] text-[14px] font-medium transition-opacity disabled:opacity-40"
                        style={{
                            backgroundColor: 'var(--color-accent)',
                            color: 'var(--color-accent-fg)',
                        }}
                    >
                        {busy ? 'Memproses...' : 'Proses hasil scan'}
                    </button>
                    <p className="text-center text-[12px]" style={{ color: 'var(--text-muted)' }}>
                        Tombol unduh akan muncul setelah pemrosesan selesai
                    </p>
                </div>
            </aside>
        </div>
    );
}
