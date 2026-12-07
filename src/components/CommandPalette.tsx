'use client';

import Link from 'next/link';
import { Search } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { TOOL_GROUPS } from '../data/tools';

interface CommandPaletteProps {
    dialogRef: RefObject<HTMLDialogElement | null>;
}

export default function CommandPalette({ dialogRef }: CommandPaletteProps) {
    const [searchQuery, setSearchQuery] = useState('');

    const allTools = TOOL_GROUPS.flatMap((group) =>
        group.tools.map((tool) => ({ ...tool, groupLabel: group.label })),
    );

    const filteredTools = searchQuery.trim()
        ? allTools.filter(
              (item) =>
                  item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  item.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  item.groupLabel.toLowerCase().includes(searchQuery.toLowerCase()),
          )
        : allTools.slice(0, 10);

    return (
        <dialog
            ref={dialogRef}
            onClick={(e) => {
                if (e.target === dialogRef.current) {
                    dialogRef.current?.close();
                }
            }}
            className="mx-auto mt-24 w-[min(92vw,540px)] rounded-[14px] border p-0 backdrop:bg-black/30"
            style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-hairline)',
                boxShadow: 'var(--shadow-float)',
            }}
        >
            <div className="flex items-center gap-2 border-b px-4 py-3" style={{ borderColor: 'var(--border-hairline)' }}>
                <Search className="h-4 w-4" style={{ color: 'var(--text-muted)' }} strokeWidth={1.5} aria-hidden="true" />
                <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari alat PDF, transkrip, atau konversi"
                    className="w-full bg-transparent text-[14px] outline-none"
                    style={{ color: 'var(--text-primary)' }}
                    autoFocus
                />
                <button
                    type="button"
                    onClick={() => dialogRef.current?.close()}
                    className="rounded-[4px] px-1.5 py-0.5 font-mono text-[11px]"
                    style={{ backgroundColor: 'var(--bg-raised)', color: 'var(--text-muted)' }}
                >
                    Esc
                </button>
            </div>

            <ul className="max-h-[340px] overflow-auto p-2">
                {filteredTools.length === 0 ? (
                    <li className="px-3 py-6 text-center text-[13px]" style={{ color: 'var(--text-muted)' }}>
                        Alat tidak ditemukan
                    </li>
                ) : (
                    filteredTools.map((tool) => (
                        <li key={tool.slug}>
                            <Link
                                href={`/tools/${tool.slug}`}
                                onClick={() => dialogRef.current?.close()}
                                className="flex items-center justify-between rounded-[8px] px-3 py-2 text-[14px] hover:bg-[var(--bg-raised)]"
                            >
                                <div>
                                    <div className="font-medium" style={{ color: 'var(--text-primary)' }}>
                                        {tool.name}
                                    </div>
                                    <div className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                                        {tool.summary}
                                    </div>
                                </div>
                                <span
                                    className="rounded-[4px] px-2 py-0.5 font-mono text-[11px]"
                                    style={{ backgroundColor: 'var(--bg-raised)', color: 'var(--text-muted)' }}
                                >
                                    {tool.groupLabel}
                                </span>
                            </Link>
                        </li>
                    ))
                )}
            </ul>
        </dialog>
    );
}
