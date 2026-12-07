'use client';

import { CheckCircle2, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatBytes } from '../../engines/download';

interface ProcessProgressPanelProps {
    progress: number | null;
    stage: string;
}

export function ProcessProgressPanel({ progress, stage }: ProcessProgressPanelProps) {
    return (
        <div
            className="rounded-[12px] border p-4"
            style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-page)',
            }}
        >
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>
                    <Loader2
                        className="h-4 w-4 shrink-0 animate-spin"
                        style={{ color: 'var(--color-accent)' }}
                        strokeWidth={1.5}
                        aria-hidden="true"
                    />
                    <span>{stage}</span>
                </div>
                <span className="font-mono text-[12px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {progress !== null ? `${Math.round(progress)}%` : 'Memuat...'}
                </span>
            </div>

            <progress
                className="shrimp-progress mt-3"
                max={100}
                value={progress ?? undefined}
                aria-label={stage}
            />
        </div>
    );
}

interface ProcessResultCardProps {
    title: string;
    subtitle?: string;
    beforeBytes?: number;
    afterBytes?: number;
    actions: ReactNode;
    children?: ReactNode;
}

export function ProcessResultCard({
    title,
    subtitle,
    beforeBytes,
    afterBytes,
    actions,
    children,
}: ProcessResultCardProps) {
    return (
        <div
            role="status"
            aria-live="polite"
            className="space-y-3 rounded-[12px] border p-4"
            style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-page)',
            }}
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                    <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0"
                        style={{ color: 'var(--color-positive)' }}
                        strokeWidth={1.5}
                        aria-hidden="true"
                    />
                    <div>
                        <div className="text-[14px] font-medium" style={{ color: 'var(--text-primary)' }}>
                            {title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px]" style={{ color: 'var(--text-muted)' }}>
                            {subtitle && <span>{subtitle}</span>}
                            {afterBytes !== undefined && (
                                <span className="font-mono tabular-nums" style={{ color: 'var(--color-positive)' }}>
                                    {beforeBytes !== undefined
                                        ? `${formatBytes(beforeBytes)} → ${formatBytes(afterBytes)}`
                                        : formatBytes(afterBytes)}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">{actions}</div>
            </div>

            {children}
        </div>
    );
}
