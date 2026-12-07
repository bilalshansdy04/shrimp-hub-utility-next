import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { zipBlobs } from './download';
import { yieldToBrowser, type ProgressCallback } from './progress';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
).toString();

export function pdfBytesToBlob(bytes: Uint8Array): Blob {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return new Blob([copy.buffer], { type: 'application/pdf' });
}

function parsePageRanges(spec: string, totalPages: number): number[] {
    const trimmed = spec.trim();
    if (!trimmed) {
        return Array.from({ length: totalPages }, (_, i) => i);
    }

    const result: number[] = [];
    for (const part of trimmed.split(',')) {
        const token = part.trim();
        if (!token) continue;
        if (token.includes('-')) {
            const [rawStart, rawEnd] = token.split('-').map((s) => Number.parseInt(s.trim(), 10));
            if (Number.isFinite(rawStart) && Number.isFinite(rawEnd)) {
                const start = Math.max(1, Math.min(rawStart, totalPages));
                const end = Math.max(1, Math.min(rawEnd, totalPages));
                const step = start <= end ? 1 : -1;
                for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
                    result.push(p - 1);
                }
            }
        } else {
            const page = Number.parseInt(token, 10);
            if (Number.isFinite(page) && page >= 1 && page <= totalPages) {
                result.push(page - 1);
            }
        }
    }

    if (result.length === 0) {
        throw new Error(`Rentang halaman "${spec}" tidak valid (total halaman: ${totalPages}).`);
    }
    return result;
}

async function renderPdfPageToCanvas(
    pdfDoc: pdfjsLib.PDFDocumentProxy,
    pageNumberOneBased: number,
    scale: number,
): Promise<HTMLCanvasElement> {
    const page = await pdfDoc.getPage(pageNumberOneBased);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Canvas 2D tidak tersedia.');
    }
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    return canvas;
}

async function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((res) => resolve(res), mime, quality));
    if (!blob) {
        throw new Error('Gagal merender halaman ke gambar.');
    }
    return blob;
}

export async function getPdfPageCount(file: File): Promise<number> {
    const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
    return doc.getPageCount();
}

export async function mergePdfs(files: File[], onProgress?: ProgressCallback): Promise<Uint8Array> {
    if (files.length < 2) {
        throw new Error('Pilih minimal 2 file PDF untuk digabungkan.');
    }
    onProgress?.(10, 'Menyiapkan dokumen gabungan...');
    await yieldToBrowser();

    const merged = await PDFDocument.create();
    for (let i = 0; i < files.length; i++) {
        onProgress?.(
            Math.round(15 + ((i + 1) / files.length) * 75),
            `Menggabungkan dokumen ${i + 1} dari ${files.length}...`,
        );
        await yieldToBrowser();

        const src = await PDFDocument.load(await files[i].arrayBuffer());
        const copied = await merged.copyPages(src, src.getPageIndices());
        for (const page of copied) {
            merged.addPage(page);
        }
    }

    onProgress?.(94, 'Menyimpan file PDF...');
    await yieldToBrowser();
    return merged.save();
}

export async function splitPdf(
    file: File,
    rangeSpec: string,
    onProgress?: ProgressCallback,
): Promise<{ name: string; blob: Blob }> {
    onProgress?.(12, 'Membaca struktur halaman PDF...');
    await yieldToBrowser();

    const src = await PDFDocument.load(await file.arrayBuffer());
    const total = src.getPageCount();
    const baseName = file.name.replace(/\.pdf$/i, '');

    if (rangeSpec.trim().toLowerCase() === 'all' || !rangeSpec.trim()) {
        const entries: Array<{ name: string; data: Uint8Array }> = [];
        for (let i = 0; i < total; i++) {
            onProgress?.(
                Math.round(15 + ((i + 1) / total) * 75),
                `Memisahkan halaman ${i + 1} dari ${total}...`,
            );
            await yieldToBrowser();

            const single = await PDFDocument.create();
            const [page] = await single.copyPages(src, [i]);
            single.addPage(page);
            entries.push({
                name: `${baseName}-halaman-${i + 1}.pdf`,
                data: await single.save(),
            });
        }
        onProgress?.(94, 'Mengemas arsip ZIP...');
        await yieldToBrowser();
        return { name: `${baseName}-split.zip`, blob: zipBlobs(entries) };
    }

    const indices = parsePageRanges(rangeSpec, total);
    onProgress?.(55, `Mengekstrak ${indices.length} halaman pilihan...`);
    await yieldToBrowser();

    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, indices);
    for (const page of copied) {
        out.addPage(page);
    }
    onProgress?.(92, 'Menyimpan file PDF...');
    await yieldToBrowser();
    return { name: `${baseName}-ekstrak.pdf`, blob: pdfBytesToBlob(await out.save()) };
}

export async function organizePdf(
    file: File,
    pageIndicesZeroBased: number[],
    onProgress?: ProgressCallback,
): Promise<Uint8Array> {
    onProgress?.(15, 'Membaca halaman PDF...');
    await yieldToBrowser();

    const src = await PDFDocument.load(await file.arrayBuffer());
    const total = src.getPageCount();
    const valid = pageIndicesZeroBased.filter((idx) => idx >= 0 && idx < total);
    if (valid.length === 0) {
        throw new Error('Urutan halaman kosong atau di luar jumlah halaman dokumen.');
    }

    onProgress?.(60, `Menyusun ulang ${valid.length} halaman...`);
    await yieldToBrowser();

    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, valid);
    for (const page of copied) {
        out.addPage(page);
    }
    onProgress?.(92, 'Menyimpan file PDF...');
    await yieldToBrowser();
    return out.save();
}

export async function rotatePdf(
    file: File,
    angleDegrees: 90 | 180 | 270,
    onProgress?: ProgressCallback,
): Promise<Uint8Array> {
    onProgress?.(20, 'Membaca dokumen PDF...');
    await yieldToBrowser();

    const doc = await PDFDocument.load(await file.arrayBuffer());
    const pages = doc.getPages();
    for (let i = 0; i < pages.length; i++) {
        const current = pages[i].getRotation().angle;
        pages[i].setRotation(degrees((current + angleDegrees) % 360));
    }

    onProgress?.(85, `Memutar ${pages.length} halaman sebesar ${angleDegrees}°...`);
    await yieldToBrowser();
    return doc.save();
}

export async function imagesToPdf(
    files: File[],
    marginPt: number,
    onProgress?: ProgressCallback,
): Promise<Uint8Array> {
    if (files.length === 0) {
        throw new Error('Pilih minimal satu file gambar.');
    }
    onProgress?.(10, 'Menyiapkan dokumen PDF...');
    await yieldToBrowser();

    const doc = await PDFDocument.create();

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress?.(
            Math.round(15 + ((i + 1) / files.length) * 75),
            `Menyusun gambar ${i + 1} dari ${files.length} ke PDF...`,
        );
        await yieldToBrowser();

        const lower = file.name.toLowerCase();
        const isJpeg = file.type === 'image/jpeg' || lower.endsWith('.jpg') || lower.endsWith('.jpeg');
        const isPng = file.type === 'image/png' || lower.endsWith('.png');

        let embedded;
        if (isJpeg) {
            embedded = await doc.embedJpg(await file.arrayBuffer());
        } else if (isPng) {
            embedded = await doc.embedPng(await file.arrayBuffer());
        } else {
            const bitmap = await createImageBitmap(file);
            try {
                const canvas = document.createElement('canvas');
                canvas.width = bitmap.width;
                canvas.height = bitmap.height;
                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error('Canvas 2D tidak tersedia.');
                ctx.drawImage(bitmap, 0, 0);
                const pngBlob = await canvasToBlob(canvas, 'image/png');
                embedded = await doc.embedPng(await pngBlob.arrayBuffer());
            } finally {
                bitmap.close();
            }
        }

        const page = doc.addPage([embedded.width + marginPt * 2, embedded.height + marginPt * 2]);
        page.drawImage(embedded, {
            x: marginPt,
            y: marginPt,
            width: embedded.width,
            height: embedded.height,
        });
    }

    onProgress?.(94, 'Menyimpan file PDF...');
    await yieldToBrowser();
    return doc.save();
}

export async function pdfToImages(
    file: File,
    format: 'jpeg' | 'png',
    scale: number,
    onProgress?: ProgressCallback,
): Promise<{ blob: Blob; filename: string; pageCount: number }> {
    onProgress?.(10, 'Memuat dokumen PDF...');
    await yieldToBrowser();

    const pdfDoc = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const total = pdfDoc.numPages;
    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const ext = format === 'jpeg' ? 'jpg' : 'png';
    const baseName = file.name.replace(/\.pdf$/i, '');

    if (total === 1) {
        onProgress?.(55, 'Merender halaman ke gambar...');
        await yieldToBrowser();
        const canvas = await renderPdfPageToCanvas(pdfDoc, 1, scale);
        const blob = await canvasToBlob(canvas, mime, 0.92);
        return { blob, filename: `${baseName}-halaman-1.${ext}`, pageCount: 1 };
    }

    const entries: Array<{ name: string; data: Uint8Array }> = [];
    for (let i = 1; i <= total; i++) {
        onProgress?.(
            Math.round(12 + (i / total) * 78),
            `Merender halaman ${i} dari ${total}...`,
        );
        await yieldToBrowser();
        const canvas = await renderPdfPageToCanvas(pdfDoc, i, scale);
        const blob = await canvasToBlob(canvas, mime, 0.92);
        entries.push({
            name: `${baseName}-halaman-${i}.${ext}`,
            data: new Uint8Array(await blob.arrayBuffer()),
        });
    }

    onProgress?.(94, 'Mengemas gambar ke arsip ZIP...');
    await yieldToBrowser();
    return {
        blob: zipBlobs(entries),
        filename: `${baseName}-gambar.zip`,
        pageCount: total,
    };
}

export async function compressPdf(
    file: File,
    quality: number,
    scale: number,
    onProgress?: ProgressCallback,
): Promise<Uint8Array> {
    onProgress?.(10, 'Membaca halaman PDF...');
    await yieldToBrowser();

    const pdfDoc = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const out = await PDFDocument.create();
    const total = pdfDoc.numPages;

    for (let i = 1; i <= total; i++) {
        onProgress?.(
            Math.round(12 + (i / total) * 78),
            `Mengoptimalkan halaman ${i} dari ${total}...`,
        );
        await yieldToBrowser();

        const canvas = await renderPdfPageToCanvas(pdfDoc, i, scale);
        const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
        const jpg = await out.embedJpg(await jpgBlob.arrayBuffer());
        const page = out.addPage([canvas.width / scale, canvas.height / scale]);
        page.drawImage(jpg, {
            x: 0,
            y: 0,
            width: page.getWidth(),
            height: page.getHeight(),
        });
    }

    onProgress?.(94, 'Menyimpan PDF terkompresi...');
    await yieldToBrowser();
    return out.save({ useObjectStreams: true });
}

export async function watermarkPdf(
    file: File,
    text: string,
    opacity: number,
    fontSize: number,
    onProgress?: ProgressCallback,
): Promise<Uint8Array> {
    onProgress?.(20, 'Membaca dokumen PDF...');
    await yieldToBrowser();

    const cleanText = text.trim() || 'SHRIMPHUB';
    const doc = await PDFDocument.load(await file.arrayBuffer());
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const pages = doc.getPages();

    for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(cleanText, fontSize);
        page.drawText(cleanText, {
            x: Math.max(24, (width - textWidth) / 2),
            y: height / 2,
            size: fontSize,
            font,
            color: rgb(0.35, 0.35, 0.35),
            opacity,
            rotate: degrees(35),
        });
    }

    onProgress?.(85, `Menambahkan tanda air pada ${pages.length} halaman...`);
    await yieldToBrowser();
    return doc.save();
}

export async function signPdf(
    file: File,
    signaturePngDataUrl: string,
    pageNumberOneBased: number,
    onProgress?: ProgressCallback,
): Promise<Uint8Array> {
    onProgress?.(25, 'Membaca dokumen & tanda tangan...');
    await yieldToBrowser();

    const doc = await PDFDocument.load(await file.arrayBuffer());
    const total = doc.getPageCount();
    const idx = Math.max(0, Math.min(pageNumberOneBased - 1, total - 1));
    const page = doc.getPage(idx);

    const pngBytes = await (await fetch(signaturePngDataUrl)).arrayBuffer();
    const sigImage = await doc.embedPng(pngBytes);
    const targetWidth = Math.min(180, page.getWidth() * 0.35);
    const targetHeight = (sigImage.height / sigImage.width) * targetWidth;

    onProgress?.(75, `Menempelkan tanda tangan di halaman ${idx + 1}...`);
    await yieldToBrowser();

    page.drawImage(sigImage, {
        x: page.getWidth() - targetWidth - 40,
        y: 48,
        width: targetWidth,
        height: targetHeight,
    });

    return doc.save();
}

export async function redactPdf(
    file: File,
    pageNumberOneBased: number,
    normRect: { x: number; y: number; w: number; h: number },
    onProgress?: ProgressCallback,
): Promise<Uint8Array> {
    onProgress?.(20, 'Merender halaman yang akan disensor...');
    await yieldToBrowser();

    const rawBytes = await file.arrayBuffer();
    const pdfJsDoc = await pdfjsLib.getDocument({ data: rawBytes.slice(0) }).promise;
    const targetPageNum = Math.max(1, Math.min(pageNumberOneBased, pdfJsDoc.numPages));
    const canvas = await renderPdfPageToCanvas(pdfJsDoc, targetPageNum, 2);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia.');

    onProgress?.(60, 'Menyamarkan area sensitif secara permanen...');
    await yieldToBrowser();

    ctx.fillStyle = '#000000';
    ctx.fillRect(
        normRect.x * canvas.width,
        normRect.y * canvas.height,
        normRect.w * canvas.width,
        normRect.h * canvas.height,
    );

    const redactedPng = await canvasToBlob(canvas, 'image/png');
    const doc = await PDFDocument.load(rawBytes);
    const embedded = await doc.embedPng(await redactedPng.arrayBuffer());
    const origPage = doc.getPage(targetPageNum - 1);
    const { width, height } = origPage.getSize();

    doc.removePage(targetPageNum - 1);
    const replacement = doc.insertPage(targetPageNum - 1, [width, height]);
    replacement.drawImage(embedded, { x: 0, y: 0, width, height });

    onProgress?.(90, 'Menyimpan file PDF...');
    await yieldToBrowser();
    return doc.save();
}

export async function ocrPdf(
    file: File,
    lang: 'ind' | 'eng',
    onProgress?: ProgressCallback,
): Promise<string> {
    onProgress?.(null, 'Memuat modul OCR...');
    await yieldToBrowser();

    const pdfDoc = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker(lang);

    try {
        const chunks: string[] = [];
        const total = pdfDoc.numPages;

        for (let i = 1; i <= total; i++) {
            onProgress?.(
                Math.round(((i - 1) / total) * 85) + 10,
                `Membaca teks halaman ${i} dari ${total}...`,
            );
            await yieldToBrowser();
            const canvas = await renderPdfPageToCanvas(pdfDoc, i, 2);
            const result = await worker.recognize(canvas);
            chunks.push(`--- Halaman ${i} ---\n${result.data.text.trim()}`);
            onProgress?.(
                Math.round((i / total) * 90) + 5,
                `Selesai membaca halaman ${i} dari ${total}`,
            );
        }

        return chunks.join('\n\n');
    } finally {
        await worker.terminate();
    }
}
