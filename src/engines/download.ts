import { zipSync } from 'fflate';

export function downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function zipBlobs(entries: Array<{ name: string; data: Uint8Array }>): Blob {
    const map: Record<string, Uint8Array> = {};
    for (const entry of entries) {
        map[entry.name] = entry.data;
    }
    const zipped = zipSync(map, { level: 6 });
    const bytes = new Uint8Array(zipped.byteLength);
    bytes.set(zipped);
    return new Blob([bytes.buffer], { type: 'application/zip' });
}
