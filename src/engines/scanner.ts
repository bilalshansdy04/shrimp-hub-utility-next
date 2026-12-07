import { PDFDocument } from 'pdf-lib';
import { zipBlobs } from './download';
import { yieldToBrowser, type ProgressCallback } from './progress';

export interface Point2D {
    x: number;
    y: number;
}

export type ScanCorners = [Point2D, Point2D, Point2D, Point2D];

export type ScanFilter = 'original' | 'magic' | 'grayscale' | 'bw';
export type ScanOutputFormat = 'pdf' | 'jpg';
export type ScanPageSize = 'a4' | 'fit';

export interface ScanPageInput {
    sourceCanvas: HTMLCanvasElement;
    corners: ScanCorners;
    filter: ScanFilter;
}

export interface ScanExportResult {
    blob: Blob;
    filename: string;
    previewUrls: string[];
    pageCount: number;
}

export const DEFAULT_CORNERS: ScanCorners = [
    { x: 0.08, y: 0.08 },
    { x: 0.92, y: 0.08 },
    { x: 0.92, y: 0.92 },
    { x: 0.08, y: 0.92 },
];

export const FULL_FRAME_CORNERS: ScanCorners = [
    { x: 0.02, y: 0.02 },
    { x: 0.98, y: 0.02 },
    { x: 0.98, y: 0.98 },
    { x: 0.02, y: 0.98 },
];

export async function loadScannerSourceCanvas(file: File, maxSide = 2400): Promise<HTMLCanvasElement> {
    const objectUrl = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error(`Gagal memuat foto "${file.name}". Pastikan format JPG, PNG, atau WebP.`));
            el.src = objectUrl;
        });

        const srcW = Math.max(1, img.naturalWidth || img.width);
        const srcH = Math.max(1, img.naturalHeight || img.height);
        const longest = Math.max(srcW, srcH);
        const scale = longest > maxSide ? maxSide / longest : 1;

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(srcW * scale));
        canvas.height = Math.max(1, Math.round(srcH * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Canvas 2D tidak tersedia pada browser ini.');
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas;
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export async function createThumbnailUrl(canvas: HTMLCanvasElement, maxSide = 280): Promise<string> {
    const longest = Math.max(canvas.width, canvas.height);
    const scale = longest > maxSide ? maxSide / longest : 1;
    const thumb = document.createElement('canvas');
    thumb.width = Math.max(1, Math.round(canvas.width * scale));
    thumb.height = Math.max(1, Math.round(canvas.height * scale));
    const ctx = thumb.getContext('2d');
    if (!ctx) {
        throw new Error('Canvas 2D tidak tersedia.');
    }
    ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
    const blob = await new Promise<Blob | null>((resolve) => thumb.toBlob(resolve, 'image/jpeg', 0.82));
    thumb.width = 0;
    thumb.height = 0;
    if (!blob) {
        throw new Error('Gagal membuat thumbnail halaman.');
    }
    return URL.createObjectURL(blob);
}

export function rotateCanvasClockwise(source: HTMLCanvasElement): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = source.height;
    canvas.height = source.width;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Canvas 2D tidak tersedia.');
    }
    ctx.translate(canvas.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(source, 0, 0);
    return canvas;
}

export function rotateCornersClockwise(corners: ScanCorners): ScanCorners {
    const mapPt = (p: Point2D): Point2D => ({
        x: clamp(1 - p.y, 0.005, 0.995),
        y: clamp(p.x, 0.005, 0.995),
    });
    return [mapPt(corners[3]), mapPt(corners[0]), mapPt(corners[1]), mapPt(corners[2])];
}

export function orderCornersClockwise(pts: [Point2D, Point2D, Point2D, Point2D]): ScanCorners {
    const cx = (pts[0].x + pts[1].x + pts[2].x + pts[3].x) / 4;
    const cy = (pts[0].y + pts[1].y + pts[2].y + pts[3].y) / 4;

    const sorted = [...pts].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));

    let tlIndex = 0;
    let bestSum = Infinity;
    for (let i = 0; i < 4; i++) {
        const s = sorted[i].x + sorted[i].y;
        if (s < bestSum) {
            bestSum = s;
            tlIndex = i;
        }
    }

    return [
        sorted[tlIndex],
        sorted[(tlIndex + 1) % 4],
        sorted[(tlIndex + 2) % 4],
        sorted[(tlIndex + 3) % 4],
    ];
}

function quadShoelaceArea(pts: Point2D[]): number {
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
        const j = (i + 1) % pts.length;
        area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
    }
    return Math.abs(area) * 0.5;
}

export function isValidConvexQuad(corners: ScanCorners, minArea = 0.05, minEdge = 0.08): boolean {
    for (const p of corners) {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
        if (p.x < 0.005 || p.x > 0.995 || p.y < 0.005 || p.y > 0.995) return false;
    }

    for (let i = 0; i < 4; i++) {
        const p0 = corners[i];
        const p1 = corners[(i + 1) % 4];
        const p2 = corners[(i + 2) % 4];

        const e1x = p1.x - p0.x;
        const e1y = p1.y - p0.y;
        const e2x = p2.x - p1.x;
        const e2y = p2.y - p1.y;

        const len1 = Math.hypot(e1x, e1y);
        const len2 = Math.hypot(e2x, e2y);
        if (len1 < minEdge || len2 < minEdge) return false;

        // Strict clockwise convexity in screen coordinates (+y down)
        const cross = e1x * e2y - e1y * e2x;
        if (cross <= 1e-5) return false;

        // Interior angle cosine between incoming (-e1) and outgoing (e2) edge
        const cosAngle = (-e1x * e2x + -e1y * e2y) / (len1 * len2);
        if (Math.abs(cosAngle) > 0.92) return false;
    }

    return quadShoelaceArea(corners) >= minArea;
}

function clamp(val: number, min: number, max: number): number {
    return val < min ? min : val > max ? max : val;
}

function gaussianBlur3x3(src: Uint8Array, w: number, h: number): Uint8Array<ArrayBuffer> {
    const dst = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
        const ym = y > 0 ? y - 1 : 0;
        const yp = y < h - 1 ? y + 1 : h - 1;
        for (let x = 0; x < w; x++) {
            const xm = x > 0 ? x - 1 : 0;
            const xp = x < w - 1 ? x + 1 : w - 1;
            const sum =
                src[ym * w + xm] +
                src[ym * w + x] * 2 +
                src[ym * w + xp] +
                src[y * w + xm] * 2 +
                src[y * w + x] * 4 +
                src[y * w + xp] * 2 +
                src[yp * w + xm] +
                src[yp * w + x] * 2 +
                src[yp * w + xp];
            dst[y * w + x] = (sum + 8) >> 4;
        }
    }
    return dst;
}

function computeOtsuThreshold(values: Uint8Array): number {
    const hist = new Int32Array(256);
    for (let i = 0; i < values.length; i++) {
        hist[values[i]]++;
    }

    const total = values.length;
    let sum = 0;
    for (let t = 0; t < 256; t++) {
        sum += t * hist[t];
    }

    let sumB = 0;
    let wB = 0;
    let maxVar = -1;
    let bestT = 128;

    for (let t = 0; t < 256; t++) {
        wB += hist[t];
        if (wB === 0) continue;
        const wF = total - wB;
        if (wF === 0) break;

        sumB += t * hist[t];
        const mB = sumB / wB;
        const mF = (sum - sumB) / wF;
        const betweenVar = wB * wF * (mB - mF) * (mB - mF);
        if (betweenVar > maxVar) {
            maxVar = betweenVar;
            bestT = t;
        }
    }

    return bestT;
}

function convexHullMonotoneChain(points: Point2D[]): Point2D[] {
    if (points.length <= 3) return points;
    const sorted = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
    const cross = (o: Point2D, a: Point2D, b: Point2D) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

    const lower: Point2D[] = [];
    for (const p of sorted) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
            lower.pop();
        }
        lower.push(p);
    }

    const upper: Point2D[] = [];
    for (let i = sorted.length - 1; i >= 0; i--) {
        const p = sorted[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
            upper.pop();
        }
        upper.push(p);
    }

    lower.pop();
    upper.pop();
    return lower.concat(upper);
}

function maxAreaInscribedQuad(hull: Point2D[]): [Point2D, Point2D, Point2D, Point2D] | null {
    const n = hull.length;
    if (n < 4) return null;

    let i0 = 0;
    let i1 = 0;
    let i2 = 0;
    let i3 = 0;

    for (let i = 1; i < n; i++) {
        const p = hull[i];
        if (p.x + p.y < hull[i0].x + hull[i0].y) i0 = i;
        if (p.x - p.y > hull[i1].x - hull[i1].y) i1 = i;
        if (p.x + p.y > hull[i2].x + hull[i2].y) i2 = i;
        if (p.y - p.x > hull[i3].y - hull[i3].x) i3 = i;
    }

    const indices = [i0, i1, i2, i3];
    const unique = new Set(indices);
    if (unique.size < 4) {
        indices[0] = 0;
        indices[1] = Math.floor(n / 4);
        indices[2] = Math.floor(n / 2);
        indices[3] = Math.floor((3 * n) / 4);
    }

    const quadAreaAt = (idx: number[]) =>
        quadShoelaceArea([hull[idx[0]], hull[idx[1]], hull[idx[2]], hull[idx[3]]]);

    let bestArea = quadAreaAt(indices);

    for (let pass = 0; pass < 4; pass++) {
        let improved = false;
        for (let k = 0; k < 4; k++) {
            for (const dir of [-1, 1]) {
                while (true) {
                    const candidate = (indices[k] + dir + n) % n;
                    if (indices.includes(candidate)) break;
                    const trial = [...indices];
                    trial[k] = candidate;
                    const area = quadAreaAt(trial);
                    if (area > bestArea) {
                        indices[k] = candidate;
                        bestArea = area;
                        improved = true;
                    } else {
                        break;
                    }
                }
            }
        }
        if (!improved) break;
    }

    return [hull[indices[0]], hull[indices[1]], hull[indices[2]], hull[indices[3]]];
}

function evaluateMaskCandidate(
    mask: Uint8Array,
    w: number,
    h: number,
    queue: Int32Array,
    visited: Uint8Array,
): { corners: ScanCorners; rectangularity: number } | null {
    visited.fill(0);
    const total = w * h;
    let bestCount = 0;
    let bestBoundary: Point2D[] = [];

    for (let idx = 0; idx < total; idx++) {
        if (mask[idx] === 0 || visited[idx] === 1) continue;

        let head = 0;
        let tail = 0;
        queue[tail++] = idx;
        visited[idx] = 1;
        const boundary: Point2D[] = [];

        while (head < tail) {
            const cur = queue[head++];
            const x = cur % w;
            const y = (cur - x) / w;

            let isBoundary = x === 0 || x === w - 1 || y === 0 || y === h - 1;

            if (x > 0) {
                const nb = cur - 1;
                if (mask[nb] === 0) isBoundary = true;
                else if (visited[nb] === 0) {
                    visited[nb] = 1;
                    queue[tail++] = nb;
                }
            }
            if (x < w - 1) {
                const nb = cur + 1;
                if (mask[nb] === 0) isBoundary = true;
                else if (visited[nb] === 0) {
                    visited[nb] = 1;
                    queue[tail++] = nb;
                }
            }
            if (y > 0) {
                const nb = cur - w;
                if (mask[nb] === 0) isBoundary = true;
                else if (visited[nb] === 0) {
                    visited[nb] = 1;
                    queue[tail++] = nb;
                }
            }
            if (y < h - 1) {
                const nb = cur + w;
                if (mask[nb] === 0) isBoundary = true;
                else if (visited[nb] === 0) {
                    visited[nb] = 1;
                    queue[tail++] = nb;
                }
            }

            if (isBoundary) {
                boundary.push({ x, y });
            }
        }

        if (tail > bestCount) {
            bestCount = tail;
            bestBoundary = boundary;
        }
    }

    const areaRatio = bestCount / total;
    if (areaRatio < 0.08 || areaRatio > 0.93 || bestBoundary.length < 4) {
        return null;
    }

    const hull = convexHullMonotoneChain(bestBoundary);
    const rawQuad = maxAreaInscribedQuad(hull);
    if (!rawQuad) return null;

    const denomW = Math.max(1, w - 1);
    const denomH = Math.max(1, h - 1);
    const normPts = rawQuad.map((p) => ({
        x: clamp(p.x / denomW, 0.02, 0.98),
        y: clamp(p.y / denomH, 0.02, 0.98),
    })) as [Point2D, Point2D, Point2D, Point2D];

    const ordered = orderCornersClockwise(normPts);
    if (!isValidConvexQuad(ordered, 0.08, 0.15)) {
        return null;
    }

    const quadArea = quadShoelaceArea(ordered);
    const rectangularity = quadArea / areaRatio;
    return { corners: ordered, rectangularity };
}

export function detectDocumentCorners(sourceCanvas: HTMLCanvasElement): ScanCorners {
    const maxWorkSide = 220;
    const longest = Math.max(sourceCanvas.width, sourceCanvas.height);
    const scale = longest > maxWorkSide ? maxWorkSide / longest : 1;
    const w = Math.max(16, Math.round(sourceCanvas.width * scale));
    const h = Math.max(16, Math.round(sourceCanvas.height * scale));

    const work = document.createElement('canvas');
    work.width = w;
    work.height = h;
    const ctx = work.getContext('2d');
    if (!ctx) return DEFAULT_CORNERS;

    ctx.drawImage(sourceCanvas, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    work.width = 0;
    work.height = 0;

    const total = w * h;
    let r = new Uint8Array(total);
    let g = new Uint8Array(total);
    let b = new Uint8Array(total);
    let lum = new Uint8Array(total);

    for (let i = 0; i < total; i++) {
        const p = i * 4;
        r[i] = data[p];
        g[i] = data[p + 1];
        b[i] = data[p + 2];
        lum[i] = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
    }

    for (let pass = 0; pass < 2; pass++) {
        r = gaussianBlur3x3(r, w, h);
        g = gaussianBlur3x3(g, w, h);
        b = gaussianBlur3x3(b, w, h);
        lum = gaussianBlur3x3(lum, w, h);
    }

    const ringX = Math.max(1, Math.round(w * 0.03));
    const ringY = Math.max(1, Math.round(h * 0.03));
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let borderCount = 0;

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (x < ringX || x >= w - ringX || y < ringY || y >= h - ringY) {
                const idx = y * w + x;
                sumR += r[idx];
                sumG += g[idx];
                sumB += b[idx];
                borderCount++;
            }
        }
    }

    const bgR = sumR / Math.max(1, borderCount);
    const bgG = sumG / Math.max(1, borderCount);
    const bgB = sumB / Math.max(1, borderCount);

    const queue = new Int32Array(total);
    const visited = new Uint8Array(total);
    let bestCandidate: { corners: ScanCorners; rectangularity: number } | null = null;

    // Strategy A: Border-color contrast mask
    const dist = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
        dist[i] = Math.min(255, Math.round(Math.hypot(r[i] - bgR, g[i] - bgG, b[i] - bgB)));
    }
    const tDist = computeOtsuThreshold(dist);
    if (tDist >= 16) {
        const maskA = new Uint8Array(total);
        for (let i = 0; i < total; i++) {
            maskA[i] = dist[i] >= tDist ? 1 : 0;
        }
        const candA = evaluateMaskCandidate(maskA, w, h, queue, visited);
        if (candA) {
            bestCandidate = candA;
        }
    }

    // Strategy B: Bright paper luminance Otsu mask
    const tLum = computeOtsuThreshold(lum);
    if (tLum >= 90) {
        let borderBright = 0;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (x < ringX || x >= w - ringX || y < ringY || y >= h - ringY) {
                    if (lum[y * w + x] >= tLum) borderBright++;
                }
            }
        }
        if (borderBright / Math.max(1, borderCount) < 0.5) {
            const maskB = new Uint8Array(total);
            for (let i = 0; i < total; i++) {
                maskB[i] = lum[i] >= tLum ? 1 : 0;
            }
            const candB = evaluateMaskCandidate(maskB, w, h, queue, visited);
            if (candB && (!bestCandidate || candB.rectangularity > bestCandidate.rectangularity)) {
                bestCandidate = candB;
            }
        }
    }

    return bestCandidate ? bestCandidate.corners : DEFAULT_CORNERS;
}

function solveLinear8x8(matrix: number[][], rhs: number[]): number[] {
    const n = 8;
    const a = matrix.map((row, r) => [...row, rhs[r]]);

    for (let col = 0; col < n; col++) {
        let pivot = col;
        let maxVal = Math.abs(a[col][col]);
        for (let r = col + 1; r < n; r++) {
            const v = Math.abs(a[r][col]);
            if (v > maxVal) {
                maxVal = v;
                pivot = r;
            }
        }
        if (maxVal < 1e-12) {
            throw new Error('Sudut dokumen terlalu sempit atau kolinear.');
        }
        if (pivot !== col) {
            const tmp = a[col];
            a[col] = a[pivot];
            a[pivot] = tmp;
        }

        const diag = a[col][col];
        for (let c = col; c <= n; c++) {
            a[col][c] /= diag;
        }

        for (let r = 0; r < n; r++) {
            if (r === col) continue;
            const factor = a[r][col];
            if (Math.abs(factor) < 1e-15) continue;
            for (let c = col; c <= n; c++) {
                a[r][c] -= factor * a[col][c];
            }
        }
    }

    return a.map((row) => row[n]);
}

function computeInverseHomography(
    dstW: number,
    dstH: number,
    srcPts: [Point2D, Point2D, Point2D, Point2D],
): [number, number, number, number, number, number, number, number] {
    const dstPts: [Point2D, Point2D, Point2D, Point2D] = [
        { x: 0, y: 0 },
        { x: Math.max(1, dstW - 1), y: 0 },
        { x: Math.max(1, dstW - 1), y: Math.max(1, dstH - 1) },
        { x: 0, y: Math.max(1, dstH - 1) },
    ];

    const m: number[][] = [];
    const rhs: number[] = [];

    for (let i = 0; i < 4; i++) {
        const u = dstPts[i].x;
        const v = dstPts[i].y;
        const x = srcPts[i].x;
        const y = srcPts[i].y;

        m.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
        rhs.push(x);
        m.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
        rhs.push(y);
    }

    const h = solveLinear8x8(m, rhs);
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7]];
}

function estimateIlluminationField(data: Uint8ClampedArray, w: number, h: number): Float32Array {
    const tileSize = 24;
    const gw = Math.max(1, Math.ceil(w / tileSize));
    const gh = Math.max(1, Math.ceil(h / tileSize));
    const grid = new Float32Array(gw * gh);

    for (let gy = 0; gy < gh; gy++) {
        const y0 = gy * tileSize;
        const y1 = Math.min(h, y0 + tileSize);
        for (let gx = 0; gx < gw; gx++) {
            const x0 = gx * tileSize;
            const x1 = Math.min(w, x0 + tileSize);
            let maxLum = 95;
            for (let y = y0; y < y1; y += 2) {
                for (let x = x0; x < x1; x += 2) {
                    const p = (y * w + x) * 4;
                    const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
                    if (lum > maxLum) maxLum = lum;
                }
            }
            grid[gy * gw + gx] = maxLum;
        }
    }

    // 3x3 smoothing pass across coarse grid
    const smooth = new Float32Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
            let sum = 0;
            let cnt = 0;
            for (let dy = -1; dy <= 1; dy++) {
                const yy = clamp(gy + dy, 0, gh - 1);
                for (let dx = -1; dx <= 1; dx++) {
                    const xx = clamp(gx + dx, 0, gw - 1);
                    sum += grid[yy * gw + xx];
                    cnt++;
                }
            }
            smooth[gy * gw + gx] = Math.max(95, sum / cnt);
        }
    }

    const field = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
        const fy = clamp(y / tileSize - 0.5, 0, Math.max(0, gh - 1));
        const y0 = Math.floor(fy);
        const y1 = Math.min(gh - 1, y0 + 1);
        const wy = fy - y0;

        for (let x = 0; x < w; x++) {
            const fx = clamp(x / tileSize - 0.5, 0, Math.max(0, gw - 1));
            const x0 = Math.floor(fx);
            const x1 = Math.min(gw - 1, x0 + 1);
            const wx = fx - x0;

            const top = smooth[y0 * gw + x0] * (1 - wx) + smooth[y0 * gw + x1] * wx;
            const bot = smooth[y1 * gw + x0] * (1 - wx) + smooth[y1 * gw + x1] * wx;
            field[y * w + x] = Math.max(95, top * (1 - wy) + bot * wy);
        }
    }

    return field;
}

function applyDocumentFilter(data: Uint8ClampedArray, w: number, h: number, filter: ScanFilter): void {
    if (filter === 'original') return;

    const total = w * h;

    if (filter === 'magic' || filter === 'grayscale') {
        const bgField = estimateIlluminationField(data, w, h);
        for (let i = 0; i < total; i++) {
            const p = i * 4;
            const bg = bgField[i];
            const scale = 248 / bg;

            if (filter === 'grayscale') {
                const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
                let norm = Math.min(255, lum * scale);
                norm = norm > 230 ? 255 : clamp((norm - 128) * 1.18 + 132, 0, 255);
                const val = Math.round(norm);
                data[p] = val;
                data[p + 1] = val;
                data[p + 2] = val;
            } else {
                const curve = (val: number): number => {
                    const n = Math.min(255, val * scale);
                    if (n > 232) return 255;
                    if (n < 55) return clamp(n * 0.85, 0, 255);
                    return clamp((n - 128) * 1.18 + 134, 0, 255);
                };
                data[p] = Math.round(curve(data[p]));
                data[p + 1] = Math.round(curve(data[p + 1]));
                data[p + 2] = Math.round(curve(data[p + 2]));
            }
        }
        return;
    }

    // Adaptive B&W using integral image local mean thresholding
    const stride = w + 1;
    const integral = new Float64Array((w + 1) * (h + 1));
    const lum = new Float32Array(total);

    for (let y = 0; y < h; y++) {
        let rowSum = 0;
        const rowOffset = (y + 1) * stride;
        const prevOffset = y * stride;
        for (let x = 0; x < w; x++) {
            const i = y * w + x;
            const p = i * 4;
            const l = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
            lum[i] = l;
            rowSum += l;
            integral[rowOffset + x + 1] = integral[prevOffset + x + 1] + rowSum;
        }
    }

    const r = Math.max(8, Math.round(Math.min(w, h) / 36));
    for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - r);
        const y1 = Math.min(h - 1, y + r);
        for (let x = 0; x < w; x++) {
            const x0 = Math.max(0, x - r);
            const x1 = Math.min(w - 1, x + r);
            const area = (x1 - x0 + 1) * (y1 - y0 + 1);
            const sum =
                integral[(y1 + 1) * stride + (x1 + 1)] -
                integral[y0 * stride + (x1 + 1)] -
                integral[(y1 + 1) * stride + x0] +
                integral[y0 * stride + x0];

            const localMean = sum / area;
            const thresh = localMean * 0.88;
            const i = y * w + x;
            const t = clamp((lum[i] - (thresh - 7)) / 14, 0, 1);
            const out = Math.round(12 + t * (255 - 12));

            const p = i * 4;
            data[p] = out;
            data[p + 1] = out;
            data[p + 2] = out;
        }
    }
}

export function warpAndFilterDocument(
    sourceCanvas: HTMLCanvasElement,
    corners: ScanCorners,
    filter: ScanFilter,
    maxOutputSide = 2200,
): HTMLCanvasElement {
    const srcW = sourceCanvas.width;
    const srcH = sourceCanvas.height;
    const srcCtx = sourceCanvas.getContext('2d');
    if (!srcCtx) {
        throw new Error('Canvas 2D tidak tersedia.');
    }

    const srcPts: [Point2D, Point2D, Point2D, Point2D] = [
        { x: corners[0].x * (srcW - 1), y: corners[0].y * (srcH - 1) },
        { x: corners[1].x * (srcW - 1), y: corners[1].y * (srcH - 1) },
        { x: corners[2].x * (srcW - 1), y: corners[2].y * (srcH - 1) },
        { x: corners[3].x * (srcW - 1), y: corners[3].y * (srcH - 1) },
    ];

    const topW = Math.hypot(srcPts[1].x - srcPts[0].x, srcPts[1].y - srcPts[0].y);
    const botW = Math.hypot(srcPts[2].x - srcPts[3].x, srcPts[2].y - srcPts[3].y);
    const leftH = Math.hypot(srcPts[3].x - srcPts[0].x, srcPts[3].y - srcPts[0].y);
    const rightH = Math.hypot(srcPts[2].x - srcPts[1].x, srcPts[2].y - srcPts[1].y);

    const rawW = Math.max(64, Math.round(Math.max(topW, botW)));
    const rawH = Math.max(64, Math.round(Math.max(leftH, rightH)));
    const longest = Math.max(rawW, rawH);
    const scale = longest > maxOutputSide ? maxOutputSide / longest : 1;

    const dstW = Math.max(64, Math.round(rawW * scale));
    const dstH = Math.max(64, Math.round(rawH * scale));

    const [h0, h1, h2, h3, h4, h5, h6, h7] = computeInverseHomography(dstW, dstH, srcPts);

    const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data;
    const dstCanvas = document.createElement('canvas');
    dstCanvas.width = dstW;
    dstCanvas.height = dstH;
    const dstCtx = dstCanvas.getContext('2d');
    if (!dstCtx) {
        throw new Error('Canvas 2D tidak tersedia.');
    }

    const dstImage = dstCtx.createImageData(dstW, dstH);
    const dstData = dstImage.data;
    const maxSrcX = srcW - 1;
    const maxSrcY = srcH - 1;

    for (let v = 0; v < dstH; v++) {
        let numX = h1 * v + h2;
        let numY = h4 * v + h5;
        let den = h7 * v + 1;

        for (let u = 0; u < dstW; u++) {
            const invDen = Math.abs(den) > 1e-8 ? 1 / den : 1;
            const sx = clamp(numX * invDen, 0, maxSrcX);
            const sy = clamp(numY * invDen, 0, maxSrcY);

            const x0 = Math.floor(sx);
            const y0 = Math.floor(sy);
            const x1 = x0 < maxSrcX ? x0 + 1 : x0;
            const y1 = y0 < maxSrcY ? y0 + 1 : y0;
            const fx = sx - x0;
            const fy = sy - y0;
            const invFx = 1 - fx;
            const invFy = 1 - fy;

            const i00 = (y0 * srcW + x0) * 4;
            const i10 = (y0 * srcW + x1) * 4;
            const i01 = (y1 * srcW + x0) * 4;
            const i11 = (y1 * srcW + x1) * 4;

            const w00 = invFx * invFy;
            const w10 = fx * invFy;
            const w01 = invFx * fy;
            const w11 = fx * fy;

            const outIdx = (v * dstW + u) * 4;
            dstData[outIdx] = Math.round(
                srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11,
            );
            dstData[outIdx + 1] = Math.round(
                srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11,
            );
            dstData[outIdx + 2] = Math.round(
                srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11,
            );
            dstData[outIdx + 3] = 255;

            numX += h0;
            numY += h3;
            den += h6;
        }
    }

    applyDocumentFilter(dstData, dstW, dstH, filter);
    dstCtx.putImageData(dstImage, 0, 0);
    return dstCanvas;
}

export async function exportScannedDocument(
    pages: ScanPageInput[],
    options: { format: ScanOutputFormat; pageSize: ScanPageSize },
    onProgress: ProgressCallback,
): Promise<ScanExportResult> {
    if (pages.length === 0) {
        throw new Error('Tambahkan minimal 1 foto dokumen sebelum memproses.');
    }

    const jpegBlobs: Blob[] = [];
    const previewUrls: string[] = [];

    try {
        for (let i = 0; i < pages.length; i++) {
            const pct = Math.round(((i + 0.3) / pages.length) * 65) + 10;
            onProgress(pct, `Meluruskan & menyempurnakan halaman ${i + 1}/${pages.length}...`);
            await yieldToBrowser();

            const page = pages[i];
            const rendered = warpAndFilterDocument(page.sourceCanvas, page.corners, page.filter, 2200);
            const jpegBlob = await new Promise<Blob | null>((resolve) =>
                rendered.toBlob((b) => resolve(b), 'image/jpeg', 0.91),
            );
            rendered.width = 0;
            rendered.height = 0;

            if (!jpegBlob) {
                throw new Error(`Gagal merender halaman ${i + 1}.`);
            }
            jpegBlobs.push(jpegBlob);
            previewUrls.push(URL.createObjectURL(jpegBlob));
        }

        if (options.format === 'jpg') {
            if (jpegBlobs.length === 1) {
                return {
                    blob: jpegBlobs[0],
                    filename: 'shrimphub-scan-1.jpg',
                    previewUrls,
                    pageCount: 1,
                };
            }

            onProgress(85, 'Mengemas gambar ke arsip ZIP...');
            await yieldToBrowser();
            const entries: Array<{ name: string; data: Uint8Array }> = [];
            for (let i = 0; i < jpegBlobs.length; i++) {
                const buf = new Uint8Array(await jpegBlobs[i].arrayBuffer());
                entries.push({ name: `shrimphub-scan-${i + 1}.jpg`, data: buf });
            }
            return {
                blob: zipBlobs(entries),
                filename: 'shrimphub-scan.zip',
                previewUrls,
                pageCount: jpegBlobs.length,
            };
        }

        onProgress(82, 'Menyusun dokumen PDF...');
        await yieldToBrowser();

        const pdf = await PDFDocument.create();
        for (const blob of jpegBlobs) {
            const bytes = await blob.arrayBuffer();
            const embedded = await pdf.embedJpg(bytes);

            if (options.pageSize === 'fit') {
                const pageW = embedded.width * 0.75;
                const pageH = embedded.height * 0.75;
                const page = pdf.addPage([pageW, pageH]);
                page.drawImage(embedded, { x: 0, y: 0, width: pageW, height: pageH });
            } else {
                const landscape = embedded.width > embedded.height;
                const pageW = landscape ? 841.89 : 595.28;
                const pageH = landscape ? 595.28 : 841.89;
                const margin = 16;
                const maxW = pageW - margin * 2;
                const maxH = pageH - margin * 2;
                const scale = Math.min(maxW / embedded.width, maxH / embedded.height);
                const drawW = embedded.width * scale;
                const drawH = embedded.height * scale;

                const page = pdf.addPage([pageW, pageH]);
                page.drawImage(embedded, {
                    x: (pageW - drawW) / 2,
                    y: (pageH - drawH) / 2,
                    width: drawW,
                    height: drawH,
                });
            }
        }

        const pdfBytes = await pdf.save();
        const copy = new Uint8Array(pdfBytes.byteLength);
        copy.set(pdfBytes);

        return {
            blob: new Blob([copy.buffer], { type: 'application/pdf' }),
            filename: 'shrimphub-scan.pdf',
            previewUrls,
            pageCount: jpegBlobs.length,
        };
    } catch (err) {
        for (const u of previewUrls) URL.revokeObjectURL(u);
        throw err;
    }
}
