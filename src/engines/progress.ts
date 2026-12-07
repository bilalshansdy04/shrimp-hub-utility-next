export type ProgressCallback = (percent: number | null, stage?: string) => void;

export function yieldToBrowser(): Promise<void> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, 0);
    });
}

function waitMs(ms: number): Promise<void> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, ms);
    });
}

export async function finishSmoothly(
    startedAt: number,
    onProgress: ProgressCallback,
    finalStage = 'Menyiapkan file hasil...',
): Promise<void> {
    const elapsed = Date.now() - startedAt;
    const minDurationMs = 360;

    if (elapsed < minDurationMs) {
        const remaining = minDurationMs - elapsed;
        onProgress(82, finalStage);
        await waitMs(Math.max(90, Math.round(remaining * 0.55)));
        onProgress(100, 'Selesai diproses');
        await waitMs(Math.max(90, Math.round(remaining * 0.45)));
    } else {
        onProgress(100, 'Selesai diproses');
        await waitMs(100);
    }
}
