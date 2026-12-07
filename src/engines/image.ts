import { zipBlobs } from './download';
import { yieldToBrowser, type ProgressCallback } from './progress';

export interface ImageProcessOptions {
    format: 'image/webp' | 'image/jpeg' | 'image/png';
    quality: number;
    maxWidth?: number;
}

export interface ImageProcessResult {
    blob: Blob;
    filename: string;
    totalBefore: number;
    totalAfter: number;
    previewUrl: string;
}

function extensionForMime(mime: ImageProcessOptions['format']): string {
    if (mime === 'image/webp') return 'webp';
    if (mime === 'image/jpeg') return 'jpg';
    return 'png';
}

function replaceExtension(name: string, ext: string): string {
    const base = name.replace(/\.[^/.]+$/, '');
    return `${base}.${ext}`;
}

async function renderToBlob(file: File, opts: ImageProcessOptions): Promise<Blob> {
    const bitmap = await createImageBitmap(file);
    try {
        const scale =
            opts.maxWidth && opts.maxWidth > 0 && bitmap.width > opts.maxWidth
                ? opts.maxWidth / bitmap.width
                : 1;
        const width = Math.max(1, Math.round(bitmap.width * scale));
        const height = Math.max(1, Math.round(bitmap.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D tidak tersedia.');

        if (opts.format === 'image/jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(bitmap, 0, 0, width, height);

        const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((result) => resolve(result), opts.format, opts.quality),
        );
        if (!blob) throw new Error('Gagal mengonversi gambar.');
        return blob;
    } finally {
        bitmap.close();
    }
}

export async function processImages(
    files: File[],
    opts: ImageProcessOptions,
    onProgress?: ProgressCallback,
): Promise<ImageProcessResult> {
    if (files.length === 0) {
        throw new Error('Pilih minimal satu file gambar.');
    }

    const ext = extensionForMime(opts.format);
    const totalBefore = files.reduce((sum, f) => sum + f.size, 0);

    if (files.length === 1) {
        onProgress?.(35, `Memproses ${files[0].name}...`);
        await yieldToBrowser();
        const outBlob = await renderToBlob(files[0], opts);
        return {
            blob: outBlob,
            filename: replaceExtension(files[0].name, ext),
            totalBefore,
            totalAfter: outBlob.size,
            previewUrl: URL.createObjectURL(outBlob),
        };
    }

    const entries: Array<{ name: string; data: Uint8Array }> = [];
    let firstBlob: Blob | null = null;
    let totalAfter = 0;

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress?.(
            Math.round(12 + ((i + 1) / files.length) * 76),
            `Memproses gambar ${i + 1} dari ${files.length}...`,
        );
        await yieldToBrowser();

        const outBlob = await renderToBlob(file, opts);
        if (!firstBlob) firstBlob = outBlob;
        totalAfter += outBlob.size;
        entries.push({
            name: replaceExtension(file.name, ext),
            data: new Uint8Array(await outBlob.arrayBuffer()),
        });
    }

    onProgress?.(93, 'Mengemas gambar ke arsip ZIP...');
    await yieldToBrowser();
    const zip = zipBlobs(entries);
    return {
        blob: zip,
        filename: 'shrimphub-images.zip',
        totalBefore,
        totalAfter,
        previewUrl: URL.createObjectURL(firstBlob ?? zip),
    };
}

export async function removeBackgroundClientSide(
    file: File,
    tolerance: number,
    onProgress?: ProgressCallback,
): Promise<{ blob: Blob; previewUrl: string }> {
    onProgress?.(20, 'Membaca piksel gambar...');
    await yieldToBrowser();

    const bitmap = await createImageBitmap(file);
    try {
        const width = bitmap.width;
        const height = bitmap.height;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Canvas 2D tidak tersedia.');
        ctx.drawImage(bitmap, 0, 0);

        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;

        onProgress?.(55, 'Memisahkan warna latar belakang...');
        await yieldToBrowser();

        const corners = [0, width - 1, (height - 1) * width, height * width - 1];
        let bgR = 0;
        let bgG = 0;
        let bgB = 0;
        for (const idx of corners) {
            bgR += data[idx * 4];
            bgG += data[idx * 4 + 1];
            bgB += data[idx * 4 + 2];
        }
        bgR = Math.round(bgR / corners.length);
        bgG = Math.round(bgG / corners.length);
        bgB = Math.round(bgB / corners.length);

        const visited = new Uint8Array(width * height);
        const queue = new Int32Array(width * height);
        let head = 0;
        let tail = 0;

        const maxDistSq = tolerance * tolerance * 3;
        const colorDistSq = (pixelIdx: number) => {
            const p = pixelIdx * 4;
            const dr = data[p] - bgR;
            const dg = data[p + 1] - bgG;
            const db = data[p + 2] - bgB;
            return dr * dr + dg * dg + db * db;
        };

        const enqueueIfMatch = (x: number, y: number) => {
            if (x < 0 || x >= width || y < 0 || y >= height) return;
            const idx = y * width + x;
            if (visited[idx]) return;
            if (colorDistSq(idx) <= maxDistSq) {
                visited[idx] = 1;
                queue[tail++] = idx;
            }
        };

        for (let x = 0; x < width; x++) {
            enqueueIfMatch(x, 0);
            enqueueIfMatch(x, height - 1);
        }
        for (let y = 1; y < height - 1; y++) {
            enqueueIfMatch(0, y);
            enqueueIfMatch(width - 1, y);
        }

        while (head < tail) {
            const idx = queue[head++];
            const p = idx * 4;
            const distRatio = Math.sqrt(colorDistSq(idx)) / Math.sqrt(Math.max(1, maxDistSq));
            data[p + 3] = distRatio > 0.78 ? Math.round((distRatio - 0.78) * 4.5 * 255) : 0;

            const x = idx % width;
            const y = Math.floor(idx / width);
            enqueueIfMatch(x + 1, y);
            enqueueIfMatch(x - 1, y);
            enqueueIfMatch(x, y + 1);
            enqueueIfMatch(x, y - 1);
        }

        ctx.putImageData(imageData, 0, 0);
        onProgress?.(88, 'Menyimpan PNG transparan...');
        await yieldToBrowser();

        const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((result) => resolve(result), 'image/png'),
        );
        if (!blob) throw new Error('Gagal menghasilkan PNG transparan.');
        return {
            blob,
            previewUrl: URL.createObjectURL(blob),
        };
    } finally {
        bitmap.close();
    }
}
