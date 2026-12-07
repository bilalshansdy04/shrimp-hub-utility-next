export interface TranscriptLine {
    start: string;
    end: string;
    text: string;
}

export interface MediaDownloadItem {
    label: string;
    kind: 'video' | 'audio' | 'image';
    download_url: string;
    filename: string;
}

export interface SocialExtractResponse {
    platform: 'youtube' | 'tiktok' | 'instagram';
    title: string;
    author: string | null;
    thumbnail_url: string | null;
    downloads: MediaDownloadItem[];
    transcript: TranscriptLine[];
    notice?: string | null;
}

export async function extractSocialLink(url: string): Promise<SocialExtractResponse> {
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
        throw new Error('Masukkan tautan YouTube, TikTok, atau Instagram terlebih dahulu.');
    }

    let response: Response;
    try {
        response = await fetch('/api/social-links', {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url: trimmedUrl }),
        });
    } catch {
        throw new Error('Tidak dapat terhubung ke server ShrimpHub. Periksa koneksi atau coba lagi.');
    }

    if (!response.ok) {
        let message = `Gagal memproses tautan (HTTP ${response.status}).`;
        try {
            const payload = (await response.json()) as {
                message?: string;
                errors?: Record<string, string[]>;
            };
            message = payload.errors?.url?.[0] ?? payload.message ?? message;
        } catch {
            // Keep default HTTP status message if response body is not JSON.
        }
        throw new Error(message);
    }

    return (await response.json()) as SocialExtractResponse;
}

export function exportTranscript(lines: TranscriptLine[], format: 'txt' | 'srt' | 'vtt'): Blob {
    if (format === 'txt') {
        const body = lines.map((line) => `[${line.start}] ${line.text}`).join('\n');
        return new Blob([body], { type: 'text/plain;charset=utf-8' });
    }

    if (format === 'srt') {
        const body = lines
            .map((line, index) => `${index + 1}\n${line.start},000 --> ${line.end},000\n${line.text}\n`)
            .join('\n');
        return new Blob([body], { type: 'application/x-subrip;charset=utf-8' });
    }

    const body =
        'WEBVTT\n\n' +
        lines.map((line) => `${line.start}.000 --> ${line.end}.000\n${line.text}\n`).join('\n');
    return new Blob([body], { type: 'text/vtt;charset=utf-8' });
}
