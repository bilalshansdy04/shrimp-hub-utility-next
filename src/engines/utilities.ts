import { diffLines, type Change } from 'diff';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import QRCode from 'qrcode';

function encodeWavFromAudioBuffer(buffer: AudioBuffer, startSample: number, endSample: number): Blob {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const frameCount = Math.max(1, endSample - startSample);
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const dataByteLength = frameCount * blockAlign;
    const arrayBuffer = new ArrayBuffer(44 + dataByteLength);
    const view = new DataView(arrayBuffer);

    const writeString = (offset: number, str: string) => {
        for (let i = 0; i < str.length; i++) {
            view.setUint8(offset + i, str.charCodeAt(i));
        }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataByteLength, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, dataByteLength, true);

    let offset = 44;
    for (let i = 0; i < frameCount; i++) {
        for (let ch = 0; ch < numChannels; ch++) {
            const sample = buffer.getChannelData(ch)[startSample + i] ?? 0;
            const clamped = Math.max(-1, Math.min(1, sample));
            view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
            offset += 2;
        }
    }

    return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function trimAudioToWav(file: File, startSec: number, endSec: number): Promise<Blob> {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
        throw new Error('Web Audio API tidak tersedia di browser ini.');
    }

    const ctx = new AudioCtx();
    try {
        const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
        const clampedStart = Math.max(0, Math.min(startSec, buffer.duration));
        const clampedEnd = Math.max(clampedStart + 0.1, Math.min(endSec, buffer.duration));
        const startSample = Math.floor(clampedStart * buffer.sampleRate);
        const endSample = Math.min(buffer.length, Math.floor(clampedEnd * buffer.sampleRate));
        return encodeWavFromAudioBuffer(buffer, startSample, endSample);
    } finally {
        await ctx.close();
    }
}

export async function generateQrAssets(text: string, size: number): Promise<{ svg: string; pngDataUrl: string }> {
    const cleanText = text.trim() || 'https://shrimphub.local';
    const svg = await QRCode.toString(cleanText, {
        type: 'svg',
        width: size,
        margin: 2,
        color: { dark: '#171717', light: '#ffffff' },
    });
    const pngDataUrl = await QRCode.toDataURL(cleanText, {
        width: size,
        margin: 2,
        color: { dark: '#171717', light: '#ffffff' },
    });
    return { svg, pngDataUrl };
}

export function formatJsonText(
    input: string,
    minify: boolean,
): { ok: true; output: string } | { ok: false; error: string } {
    try {
        const parsed = JSON.parse(input);
        return {
            ok: true,
            output: minify ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2),
        };
    } catch (err) {
        return {
            ok: false,
            error: err instanceof Error ? err.message : 'Format JSON tidak valid.',
        };
    }
}

export function renderSafeMarkdown(input: string): string {
    const rawHtml = marked.parse(input, { async: false });
    return DOMPurify.sanitize(typeof rawHtml === 'string' ? rawHtml : '');
}

export function computeLineDiff(left: string, right: string): Change[] {
    return diffLines(left, right);
}
